-- EGN 1041C Skill Tree: practice reports, grading queue and mastery tests (December 2026).
-- Run in Supabase > SQL Editor AFTER schema.sql (and after migrate-24-modules.sql if you are updating).
-- Safe to run more than once.
--
-- What it adds:
--   * A TA role ("ta"): can see students and grade practice reports, but cannot change settings or levels by hand.
--   * Practice reports: students upload a PDF (5 MB max) to a private storage bucket; staff approve or return it
--     with feedback chosen from a per-module comment bank. Approval awards Level 2.
--   * Mastery tests: 10 harder questions from a separate bank, one at a time, no going back. Opens once the
--     module's practice report has been reviewed. Pass = 9 of 10. Unlimited retakes, but each attempt starts a
--     cooldown of 10 minutes per wrong answer. Passing awards Level 3 once the practice is approved.
--   * Grade scale Learn 1 + Practice 2 + Master 1 (points stored as totals per level: 1, 3, 4), reported to Canvas
--     as two grades: Learn + Master, and Practice.

begin;

-- ---------- Roles ----------
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('student', 'ta', 'instructor'));

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role in ('instructor', 'ta'));
$$;
grant execute on function public.is_staff() to authenticated;

-- Staff (instructor and TA) can read every profile and every student's progress.
drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles for select using (id = auth.uid() or public.is_staff());
drop policy if exists progress_read on public.progress;
create policy progress_read on public.progress for select using (user_id = auth.uid() or public.is_staff());

-- Progress may also change inside the grading functions below (they set a flag for the length of one call).
create or replace function public.student_progress_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or public.is_instructor() or current_setting('skilltree.rpc', true) = 'on' then return new; end if;
  if new.user_id <> auth.uid() then raise exception 'not allowed'; end if;
  if new.level > 1 then raise exception 'students can only earn Level 1 in the app'; end if;
  if tg_op = 'UPDATE' and old.level > new.level then return old; end if;
  new.updated_by := auth.uid();
  new.updated_at := now();
  return new;
end; $$;

-- ---------- Grade scale ----------
-- Two Canvas grades: Learn + Master points out of grade_totals.lm, Practice points out of grade_totals.practice
-- (24 modules: 48 each by default; lower a total during the semester if fewer modules should count).
alter table public.settings add column if not exists grade_totals jsonb not null default '{"lm":48,"practice":48}';
-- points[n] = total points a module is worth at Level n. Learn 1 + Practice 2 + Master 1 = 1, 3, 4.
update public.settings set points = '{"1":1,"2":3,"3":4}'::jsonb where points = '{"1":1,"2":2,"3":3}'::jsonb;
alter table public.settings alter column points set default '{"1":1,"2":3,"3":4}'::jsonb;

-- ---------- Practice reports ----------
create table if not exists public.practice_submissions (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  skill_id text not null,
  attempt int not null default 1,
  file_path text not null,                -- path in the private storage bucket "practice": <user id>/<module>/<file>.pdf
  file_name text not null default '',
  file_size int not null default 0,
  ai_note text not null default '',       -- the student's AI-use statement (or "none")
  status text not null default 'pending' check (status in ('pending', 'approved', 'returned')),
  comments jsonb not null default '[]',   -- feedback texts the grader picked (copied, so later bank edits don't change them)
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles(id)
);
create index if not exists practice_submissions_queue on public.practice_submissions (status, submitted_at);
create index if not exists practice_submissions_user on public.practice_submissions (user_id, skill_id);

-- Comment bank: one list per module ('*' = shown on every module). A typed comment is saved here and becomes a
-- button for the next student.
create table if not exists public.feedback_comments (
  id bigint generated always as identity primary key,
  skill_id text not null,
  body text not null,
  approve boolean not null default false,  -- true for "Great Work!"-style approval comments
  uses int not null default 0,
  hidden boolean not null default false,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  unique (skill_id, body)
);
insert into public.feedback_comments (skill_id, body, approve) values ('*', 'Great Work!', true)
  on conflict (skill_id, body) do nothing;

-- Student: record an uploaded PDF. Replaces the file of a report that is still waiting for review.
create or replace function public.submit_practice(p_skill text, p_path text, p_name text, p_size int, p_ai_note text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); cur public.practice_submissions; n int;
begin
  if uid is null then raise exception 'Please sign in first.'; end if;
  if split_part(p_path, '/', 1) <> uid::text then raise exception 'Upload path does not match your account.'; end if;
  if p_size > 5 * 1024 * 1024 then raise exception 'The PDF is larger than 5 MB. Please compress it and try again.'; end if;
  if not exists (select 1 from public.progress where user_id = uid and skill_id = p_skill and level >= 1) then
    raise exception 'Pass the knowledge check (Level 1) before submitting the practice.';
  end if;
  if exists (select 1 from public.practice_submissions where user_id = uid and skill_id = p_skill and status = 'approved') then
    raise exception 'Your practice for this module is already approved.';
  end if;
  select * into cur from public.practice_submissions where user_id = uid and skill_id = p_skill and status = 'pending';
  if found then
    update public.practice_submissions set file_path = p_path, file_name = coalesce(p_name, ''), file_size = coalesce(p_size, 0),
      ai_note = coalesce(p_ai_note, ''), submitted_at = now() where id = cur.id;
    return jsonb_build_object('id', cur.id, 'replaced', true);
  end if;
  select count(*) + 1 into n from public.practice_submissions where user_id = uid and skill_id = p_skill;
  insert into public.practice_submissions (user_id, skill_id, attempt, file_path, file_name, file_size, ai_note)
    values (uid, p_skill, n, p_path, coalesce(p_name, ''), coalesce(p_size, 0), coalesce(p_ai_note, ''))
    returning id into n;
  return jsonb_build_object('id', n, 'replaced', false);
end; $$;

-- Staff: approve (Level 2) or return a pending report with feedback.
create or replace function public.review_practice(p_id bigint, p_approve boolean, p_comments jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare s public.practice_submissions; lvl int;
begin
  if not public.is_staff() then raise exception 'Only instructors and TAs can review practice reports.'; end if;
  select * into s from public.practice_submissions where id = p_id for update;
  if not found then raise exception 'Submission not found.'; end if;
  if s.status <> 'pending' then raise exception 'This report was already reviewed.'; end if;
  if not p_approve and jsonb_array_length(coalesce(p_comments, '[]'::jsonb)) = 0 then
    raise exception 'Pick or type at least one comment so the student knows what to fix.';
  end if;
  update public.practice_submissions set status = case when p_approve then 'approved' else 'returned' end,
    comments = coalesce(p_comments, '[]'::jsonb), reviewed_at = now(), reviewed_by = auth.uid() where id = p_id;
  update public.feedback_comments set uses = uses + 1
    where skill_id in (s.skill_id, '*') and body in (select jsonb_array_elements_text(coalesce(p_comments, '[]'::jsonb)));
  if p_approve then
    lvl := case when exists (select 1 from public.mastery_sessions where user_id = s.user_id and skill_id = s.skill_id and passed)
                then 3 else 2 end;
    perform set_config('skilltree.rpc', 'on', true);
    insert into public.progress (user_id, skill_id, level, note, updated_by, updated_at)
      values (s.user_id, s.skill_id, lvl, 'Practice approved', auth.uid(), now())
      on conflict (user_id, skill_id) do update set level = greatest(public.progress.level, excluded.level),
        note = excluded.note, updated_by = excluded.updated_by, updated_at = now();
    perform set_config('skilltree.rpc', 'off', true);
  end if;
end; $$;

-- ---------- Mastery tests ----------
create table if not exists public.mastery_questions (
  skill_id text not null,
  q_num int not null,
  lesson text not null default '',
  question text not null,
  options jsonb not null,
  answer int not null,
  explanation text not null default '',
  primary key (skill_id, q_num)
);

create table if not exists public.mastery_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  skill_id text not null,
  q_nums int[] not null,
  orders jsonb not null,                   -- orders[i][j] = original option number shown in position j of question i
  answers int[] not null default '{}',     -- one entry per answered question, in order
  right_n int not null default 0,
  created_at timestamptz not null default now(),
  finished_at timestamptz,
  passed boolean,
  cooldown_until timestamptz
);
create index if not exists mastery_sessions_user_skill on public.mastery_sessions (user_id, skill_id);

-- The question at position i of a session, options in the order this student sees them (no answer).
create or replace function public.mastery_question(s public.mastery_sessions, i int) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare q public.mastery_questions; shown jsonb;
begin
  select * into q from public.mastery_questions where skill_id = s.skill_id and q_num = s.q_nums[i + 1];
  if not found then return jsonb_build_object('q', '(This question was removed from the bank. Pick any option.)', 'o', '["Continue"]'::jsonb); end if;
  select jsonb_agg(q.options -> (o.v::int) order by o.pos) into shown
    from jsonb_array_elements_text(s.orders -> i) with ordinality as o(v, pos);
  return jsonb_build_object('q', q.question, 'o', shown);
end; $$;
revoke all on function public.mastery_question(public.mastery_sessions, int) from public, anon, authenticated;

-- Start (or resume) a mastery test. Returns { session, i, n, question } or { wait_until } during a cooldown.
create or replace function public.start_mastery(p_skill text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); s public.mastery_sessions; picked int[]; ords jsonb := '[]'::jsonb; r record; ord jsonb;
        wait timestamptz;
begin
  if uid is null then raise exception 'Please sign in first.'; end if;
  if not exists (select 1 from public.practice_submissions where user_id = uid and skill_id = p_skill and status in ('approved', 'returned')) then
    raise exception 'The mastery test opens after your practice report has been reviewed.';
  end if;
  -- An unfinished test is resumed at the same question, so starting over can't skip a hard question.
  select * into s from public.mastery_sessions where user_id = uid and skill_id = p_skill and finished_at is null
    order by created_at desc limit 1;
  if found then
    return jsonb_build_object('session', s.id, 'i', coalesce(array_length(s.answers, 1), 0), 'n', array_length(s.q_nums, 1),
      'question', public.mastery_question(s, coalesce(array_length(s.answers, 1), 0)), 'resumed', true);
  end if;
  select max(cooldown_until) into wait from public.mastery_sessions where user_id = uid and skill_id = p_skill;
  if wait > now() then return jsonb_build_object('wait_until', wait); end if;
  select array_agg(q_num order by random()) into picked from (
    select q_num from (
      select q_num, row_number() over (partition by lesson order by random()) as rn, random() as tb
      from public.mastery_questions where skill_id = p_skill) x
    order by rn, tb limit 10) t;
  if picked is null or array_length(picked, 1) < 10 then
    raise exception 'The mastery test for this module is not ready yet. Please tell your instructor.';
  end if;
  for r in select q.options from unnest(picked) with ordinality as u(n, pos)
           join public.mastery_questions q on q.skill_id = p_skill and q.q_num = u.n order by u.pos loop
    select jsonb_agg(k order by random()) into ord from generate_series(0, jsonb_array_length(r.options) - 1) k;
    ords := ords || jsonb_build_array(ord);
  end loop;
  insert into public.mastery_sessions (user_id, skill_id, q_nums, orders) values (uid, p_skill, picked, ords) returning * into s;
  return jsonb_build_object('session', s.id, 'i', 0, 'n', array_length(picked, 1), 'question', public.mastery_question(s, 0));
end; $$;

-- Answer the current question. Returns the next question, or the result after the last one:
-- { done, right, total, passed, cooldown_until, missed: [lesson ids], level }
create or replace function public.answer_mastery(p_session uuid, p_choice int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); s public.mastery_sessions; i int; n int; q public.mastery_questions; key_pos int;
        ok boolean; missed text[] := '{}'; lvl int; wrong int;
begin
  if uid is null then raise exception 'Please sign in first.'; end if;
  select * into s from public.mastery_sessions where id = p_session and user_id = uid for update;
  if not found then raise exception 'This test was not found. Please start again.'; end if;
  if s.finished_at is not null then raise exception 'This test is already finished.'; end if;
  i := coalesce(array_length(s.answers, 1), 0); n := array_length(s.q_nums, 1);
  select * into q from public.mastery_questions where skill_id = s.skill_id and q_num = s.q_nums[i + 1];
  if found then
    select (o.pos - 1)::int into key_pos from jsonb_array_elements_text(s.orders -> i) with ordinality as o(v, pos) where o.v::int = q.answer;
    ok := p_choice is not null and p_choice = key_pos;
  else
    ok := true;  -- question removed from the bank after the test started: don't penalize
  end if;
  update public.mastery_sessions set answers = answers || p_choice, right_n = right_n + case when ok then 1 else 0 end
    where id = s.id returning * into s;
  if i + 1 < n then
    return jsonb_build_object('session', s.id, 'i', i + 1, 'n', n, 'question', public.mastery_question(s, i + 1));
  end if;
  -- Finished: grade, start the cooldown, and award Level 3 when the practice is approved too.
  wrong := n - s.right_n;
  update public.mastery_sessions set finished_at = now(), passed = (s.right_n * 10 >= n * 9),
    cooldown_until = now() + make_interval(mins => 10 * wrong) where id = s.id returning * into s;
  insert into public.attempts (user_id, skill_id, score) values (uid, s.skill_id || ':mastery', s.right_n::numeric / n);
  select coalesce(array_agg(distinct mq.lesson), '{}') into missed
    from generate_series(1, n) k
    join public.mastery_questions mq on mq.skill_id = s.skill_id and mq.q_num = s.q_nums[k]
    where s.answers[k] is distinct from (select (o.pos - 1)::int from jsonb_array_elements_text(s.orders -> (k - 1)) with ordinality as o(v, pos) where o.v::int = mq.answer);
  select level into lvl from public.progress where user_id = uid and skill_id = s.skill_id;
  if s.passed and exists (select 1 from public.practice_submissions where user_id = uid and skill_id = s.skill_id and status = 'approved') then
    perform set_config('skilltree.rpc', 'on', true);
    insert into public.progress (user_id, skill_id, level, note, updated_at) values (uid, s.skill_id, 3, 'Mastery test passed', now())
      on conflict (user_id, skill_id) do update set level = 3, note = excluded.note, updated_at = now();
    perform set_config('skilltree.rpc', 'off', true);
    lvl := 3;
  end if;
  return jsonb_build_object('done', true, 'right', s.right_n, 'total', n, 'passed', s.passed,
    'cooldown_until', s.cooldown_until, 'missed', to_jsonb(missed), 'level', coalesce(lvl, 0));
end; $$;

revoke all on function public.submit_practice(text, text, text, int, text) from public, anon;
revoke all on function public.review_practice(bigint, boolean, jsonb) from public, anon;
revoke all on function public.start_mastery(text) from public, anon;
revoke all on function public.answer_mastery(uuid, int) from public, anon;
grant execute on function public.submit_practice(text, text, text, int, text) to authenticated;
grant execute on function public.review_practice(bigint, boolean, jsonb) to authenticated;
grant execute on function public.start_mastery(text) to authenticated;
grant execute on function public.answer_mastery(uuid, int) to authenticated;

-- ---------- Row-level security ----------
alter table public.practice_submissions enable row level security;
alter table public.feedback_comments enable row level security;
alter table public.mastery_questions enable row level security;
alter table public.mastery_sessions enable row level security;

-- Students read their own reports and feedback; staff read all. Changes go through the functions above.
drop policy if exists practice_read on public.practice_submissions;
create policy practice_read on public.practice_submissions for select using (user_id = auth.uid() or public.is_staff());
drop policy if exists practice_instructor on public.practice_submissions;
create policy practice_instructor on public.practice_submissions for delete using (public.is_instructor());

drop policy if exists feedback_staff on public.feedback_comments;
create policy feedback_staff on public.feedback_comments for all using (public.is_staff()) with check (public.is_staff());

drop policy if exists mastery_questions_instructor on public.mastery_questions;
create policy mastery_questions_instructor on public.mastery_questions for all using (public.is_instructor()) with check (public.is_instructor());

drop policy if exists mastery_sessions_read on public.mastery_sessions;
create policy mastery_sessions_read on public.mastery_sessions for select using (user_id = auth.uid() or public.is_staff());

grant select, delete on public.practice_submissions to authenticated;
grant select, insert, update, delete on public.feedback_comments, public.mastery_questions to authenticated;
grant select on public.mastery_sessions to authenticated;

-- ---------- PDF storage ----------
-- Private bucket, PDFs only, 5 MB each. Students upload into their own folder; staff can read every file.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('practice', 'practice', false, 5242880, array['application/pdf'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists practice_upload on storage.objects;
create policy practice_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'practice' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists practice_files_read on storage.objects;
create policy practice_files_read on storage.objects for select to authenticated
  using (bucket_id = 'practice' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_staff()));
drop policy if exists practice_files_delete on storage.objects;
create policy practice_files_delete on storage.objects for delete to authenticated
  using (bucket_id = 'practice' and public.is_instructor());

commit;

-- ---------- Next ----------
-- 1. Load the mastery question bank: run mastery-bank.sql from the private project files.
-- 2. Make a TA:   update public.profiles set role = 'ta', enrolled = true where email = 'ta@university.edu';
