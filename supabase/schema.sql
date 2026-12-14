-- EGN 1041C Skill Tree: database schema for Supabase (PostgreSQL).
-- Run once in Supabase > SQL Editor > New query > paste > Run. Then run practice-mastery.sql (practice reports,
-- grading queue, mastery tests, TA role).

-- ---------- Tables ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  role text not null default 'student' check (role in ('student','instructor')),
  canvas_login text,            -- SIS Login ID or email as it appears in the Canvas gradebook export
  section text,
  enrolled boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.progress (
  user_id uuid not null references public.profiles(id) on delete cascade,
  skill_id text not null,
  level int not null default 0 check (level between 0 and 3),
  note text,
  updated_by uuid references public.profiles(id),
  updated_at timestamptz not null default now(),
  primary key (user_id, skill_id)
);

create table if not exists public.attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  skill_id text not null,
  score numeric not null,
  created_at timestamptz not null default now()
);

create table if not exists public.settings (
  id int primary key default 1 check (id = 1),
  join_code text not null default 'CHANGE-ME',
  points jsonb not null default '{"1":1,"2":2,"3":3}',
  through_week int not null default 15
);
insert into public.settings (id) values (1) on conflict do nothing;

-- Question bank for the Level 1 checks: 20 or more questions per module, WITH the correct answers.
-- Students can never read this table. Fill it with question-bank.sql (kept private, NOT in the
-- GitHub repository). skill_id is the module (X1, C4, P2...); lesson is the lesson inside it (E1, D5, M6...).
-- q_num and answer count from 0; options is a JSON list of option texts.
create table if not exists public.check_questions (
  skill_id text not null,
  q_num int not null,
  lesson text not null default '',
  question text not null,
  options jsonb not null,
  answer int not null,
  explanation text not null default '',
  primary key (skill_id, q_num)
);
alter table public.check_questions add column if not exists lesson text not null default '';

-- One row per check attempt: which 10 questions were drawn and the order their options were shown in.
-- Written only by start_check / grade_check below.
create table if not exists public.check_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  skill_id text not null,
  q_nums int[] not null,
  orders jsonb not null,          -- orders[i][j] = original option number shown in position j of question i
  created_at timestamptz not null default now(),
  submitted_at timestamptz
);
create index if not exists check_sessions_user_skill on public.check_sessions (user_id, skill_id);

-- ---------- Helpers ----------
create or replace function public.is_instructor() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'instructor');
$$;

-- Create a profile automatically when someone signs up.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, canvas_login)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', ''), new.email)
  on conflict (id) do nothing;
  return new;
end; $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Students join the course with the class code (checked on the server, never exposed to students).
create or replace function public.join_course(code text) returns boolean
language plpgsql security definer set search_path = public as $$
declare ok boolean;
begin
  select (join_code = code) into ok from public.settings where id = 1;
  if ok then update public.profiles set enrolled = true where id = auth.uid(); end if;
  return coalesce(ok, false);
end; $$;

-- Level 1 checks. start_check draws 10 random questions from the module's bank, spread evenly across
-- its lessons (round-robin: one random question from each lesson, then a second from each, and so on),
-- shuffles their order and options, and returns them WITHOUT answers.
-- grade_check grades that attempt on the server: 80% (8 of 10)
-- or better passes and awards Level 1. These are the only ways a student's progress can change.
create or replace function public.start_check(p_skill text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); picked int[]; ords jsonb := '[]'::jsonb; qs jsonb := '[]'::jsonb;
        sid uuid; r record; ord jsonb; shown jsonb;
begin
  if uid is null then raise exception 'Please sign in first.'; end if;
  select array_agg(q_num order by random()) into picked from (
    select q_num from (
      select q_num, row_number() over (partition by lesson order by random()) as rn, random() as tb
      from public.check_questions where skill_id = p_skill) x
    order by rn, tb limit 10) t;
  if picked is null then raise exception 'This check has no questions yet. Please tell your instructor.'; end if;
  for r in select q.question, q.options from unnest(picked) with ordinality as u(n, pos)
           join public.check_questions q on q.skill_id = p_skill and q.q_num = u.n order by u.pos loop
    select jsonb_agg(k order by random()) into ord from generate_series(0, jsonb_array_length(r.options) - 1) k;
    select jsonb_agg(r.options -> (o.v::int) order by o.pos) into shown from jsonb_array_elements_text(ord) with ordinality as o(v, pos);
    ords := ords || jsonb_build_array(ord);
    qs := qs || jsonb_build_array(jsonb_build_object('q', r.question, 'o', shown));
  end loop;
  -- Unfinished earlier attempts at this skill are no longer needed.
  delete from public.check_sessions where user_id = uid and skill_id = p_skill and submitted_at is null;
  insert into public.check_sessions (user_id, skill_id, q_nums, orders) values (uid, p_skill, picked, ords)
    returning id into sid;
  return jsonb_build_object('session', sid, 'questions', qs);
end; $$;

create or replace function public.grade_check(p_session uuid, p_answers int[]) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); s public.check_sessions; total int; right_n int := 0; passed boolean;
        res jsonb := '[]'::jsonb; q public.check_questions; ord jsonb; chosen int; key_pos int; ok boolean;
begin
  if uid is null then raise exception 'Please sign in first.'; end if;
  select * into s from public.check_sessions where id = p_session and user_id = uid;
  if not found then raise exception 'This check has expired. Please start a new one.'; end if;
  if s.submitted_at is not null then raise exception 'These answers were already graded. Start a new check to try again.'; end if;
  total := array_length(s.q_nums, 1);
  for i in 1..total loop
    ord := s.orders -> (i - 1);
    select * into q from public.check_questions where skill_id = s.skill_id and q_num = s.q_nums[i];
    if not found then  -- question removed from the bank after the attempt started: don't penalize
      res := res || jsonb_build_array(jsonb_build_object('correct', true, 'answer', null, 'why', ''));
      right_n := right_n + 1; continue;
    end if;
    chosen := p_answers[i];
    select (o.pos - 1)::int into key_pos from jsonb_array_elements_text(ord) with ordinality as o(v, pos) where o.v::int = q.answer;
    ok := chosen is not null and chosen = key_pos;
    if ok then right_n := right_n + 1; end if;
    res := res || jsonb_build_array(jsonb_build_object('correct', ok, 'answer', key_pos, 'why', q.explanation));
  end loop;
  passed := right_n * 10 >= total * 8;
  update public.check_sessions set submitted_at = now() where id = s.id;
  insert into public.attempts (user_id, skill_id, score) values (uid, s.skill_id, right_n::numeric / total);
  if passed and not exists (
    select 1 from public.progress where user_id = uid and skill_id = s.skill_id and level >= 1) then
    insert into public.progress (user_id, skill_id, level) values (uid, s.skill_id, 1)
      on conflict (user_id, skill_id) do update set level = 1;
  end if;
  return jsonb_build_object('results', res, 'right', right_n, 'total', total, 'passed', passed);
end; $$;
revoke all on function public.start_check(text) from public, anon;
revoke all on function public.grade_check(uuid, int[]) from public, anon;
grant execute on function public.start_check(text) to authenticated;
grant execute on function public.grade_check(uuid, int[]) to authenticated;

-- Students may only award themselves Level 1 (by passing the in-app check), never higher,
-- and may not lower a level the instructor set.
create or replace function public.student_progress_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- auth.uid() is empty when you run SQL yourself in the Supabase dashboard: allow that.
  if auth.uid() is null or public.is_instructor() then return new; end if;
  if new.user_id <> auth.uid() then raise exception 'not allowed'; end if;
  if new.level > 1 then raise exception 'students can only earn Level 1 in the app'; end if;
  if tg_op = 'UPDATE' and old.level > new.level then return old; end if;
  new.updated_by := auth.uid();
  new.updated_at := now();
  return new;
end; $$;
drop trigger if exists progress_guard on public.progress;
create trigger progress_guard before insert or update on public.progress
  for each row execute function public.student_progress_guard();

-- Students can edit their own name but not their role or enrollment.
create or replace function public.profile_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or public.is_instructor() then return new; end if;
  new.role := old.role; new.enrolled := old.enrolled; new.email := old.email;
  return new;
end; $$;
drop trigger if exists profile_guard on public.profiles;
create trigger profile_guard before update on public.profiles
  for each row execute function public.profile_guard();

-- ---------- Who may create an account ----------
-- Emails the instructor has added (the admin page adds them automatically when it creates accounts).
create table if not exists public.allowed_emails (
  email text primary key,
  added_at timestamptz not null default now()
);

-- "Before User Created" auth hook. Turn it on in Supabase: Authentication > Auth Hooks >
-- Add hook > Before User Created > Postgres > schema public > hook_before_user_created.
-- A new account is allowed only if (a) no instructor exists yet (your own first account),
-- (b) the email is on allowed_emails, or (c) the sign-up form sent the correct class code.
create or replace function public.hook_before_user_created(event jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare em text := lower(trim(event->'user'->>'email'));
        code text := event->'user'->'user_metadata'->>'join_code';
begin
  if not exists (select 1 from public.profiles where role = 'instructor') then return '{}'::jsonb; end if;
  if exists (select 1 from public.allowed_emails where lower(email) = em) then return '{}'::jsonb; end if;
  if code is not null and exists (select 1 from public.settings where id = 1 and join_code = code and join_code <> 'CHANGE-ME') then
    return '{}'::jsonb;
  end if;
  return jsonb_build_object('error', jsonb_build_object('http_code', 403,
    'message', 'Sign-up is only open to students in this class. Check the class code, or ask your instructor to add your email.'));
end; $$;
revoke all on function public.hook_before_user_created(jsonb) from public, anon, authenticated;
grant execute on function public.hook_before_user_created(jsonb) to supabase_auth_admin;

-- ---------- Row-level security ----------
alter table public.profiles enable row level security;
alter table public.progress enable row level security;
alter table public.attempts enable row level security;
alter table public.settings enable row level security;
alter table public.check_questions enable row level security;
alter table public.check_sessions enable row level security;
alter table public.allowed_emails enable row level security;

drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles for select using (id = auth.uid() or public.is_instructor());
drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles for update using (id = auth.uid() or public.is_instructor());

drop policy if exists progress_read on public.progress;
create policy progress_read on public.progress for select using (user_id = auth.uid() or public.is_instructor());
drop policy if exists progress_write on public.progress;
-- Students change progress only through grade_check (above); direct writes are instructor-only.
create policy progress_write on public.progress for insert with check (public.is_instructor());
drop policy if exists progress_update on public.progress;
create policy progress_update on public.progress for update using (public.is_instructor());
drop policy if exists progress_delete on public.progress;
create policy progress_delete on public.progress for delete using (public.is_instructor());

drop policy if exists attempts_read on public.attempts;
create policy attempts_read on public.attempts for select using (user_id = auth.uid() or public.is_instructor());
-- Attempts are recorded only by grade_check.
drop policy if exists attempts_write on public.attempts;

-- Question bank (with answers): instructor-only. Check attempts: instructor can read; students
-- reach both only through start_check and grade_check.
drop policy if exists check_questions_instructor on public.check_questions;
create policy check_questions_instructor on public.check_questions for all using (public.is_instructor()) with check (public.is_instructor());
drop policy if exists check_sessions_instructor on public.check_sessions;
create policy check_sessions_instructor on public.check_sessions for select using (public.is_instructor());

-- Settings (join code, grading points) are instructor-only.
drop policy if exists settings_read on public.settings;
create policy settings_read on public.settings for select using (public.is_instructor());
drop policy if exists settings_update on public.settings;
create policy settings_update on public.settings for update using (public.is_instructor());

drop policy if exists allowed_emails_instructor on public.allowed_emails;
create policy allowed_emails_instructor on public.allowed_emails for all using (public.is_instructor()) with check (public.is_instructor());

-- ---------- Access for signed-in users (row-level security above still limits each row) ----------
grant select, insert, update, delete on public.profiles, public.progress, public.attempts, public.settings, public.check_questions, public.allowed_emails to authenticated;
grant select on public.check_sessions to authenticated;
grant execute on function public.join_course(text) to authenticated;
grant execute on function public.is_instructor() to authenticated;

-- ---------- After you create your own account ----------
-- Make yourself the instructor (replace the email), then run this line:
-- update public.profiles set role = 'instructor', enrolled = true where email = 'you@university.edu';

-- ---------- Old 3-question checks (before December 2026) ----------
-- Earlier versions used a table check_answers and a function submit_check. The site no longer uses
-- them. Once the new site is live you may remove them by running these two lines:
-- drop function if exists public.submit_check(text, int[]);
-- drop table if exists public.check_answers;
