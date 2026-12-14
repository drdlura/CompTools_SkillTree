-- EGN 1041C Skill Tree: one-time update from the 50-skill tree to the 24-module tree (December 2026).
-- Run in Supabase > SQL Editor, BEFORE the new question-bank.sql. Safe to run more than once.
--
-- What it does:
--   1. Adds a lesson column to the question bank and installs the new start_check, which spreads each
--      10-question check evenly across a module's lessons.
--   2. Copies every existing progress row to progress_backup_50 (so the old levels are never lost).
--   3. Gives each student a level on each new module: the LOWEST level they had across the old skills that
--      merged into it (a skill they never started counts as 0). Existing module levels are never lowered.
--   4. Removes the old skill ids from progress (they are still in progress_backup_50).
-- To go back to the 50-skill tree, see "Reverting" in SETUP.md.

begin;

-- 1. Question bank: lesson column + balanced draw
alter table public.check_questions add column if not exists lesson text not null default '';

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
  delete from public.check_sessions where user_id = uid and skill_id = p_skill and submitted_at is null;
  insert into public.check_sessions (user_id, skill_id, q_nums, orders) values (uid, p_skill, picked, ords)
    returning id into sid;
  return jsonb_build_object('session', sid, 'questions', qs);
end; $$;
revoke all on function public.start_check(text) from public, anon;
grant execute on function public.start_check(text) to authenticated;

-- 2. Back up progress as it is now (only the first run creates and fills the backup)
create table if not exists public.progress_backup_50 as table public.progress;
alter table public.progress_backup_50 enable row level security;
drop policy if exists progress_backup_50_instructor on public.progress_backup_50;
create policy progress_backup_50_instructor on public.progress_backup_50 for all
  using (public.is_instructor()) with check (public.is_instructor());

-- 3. Map old skills to the new modules
create temporary table module_map (module text, old_skill text) on commit drop;
insert into module_map values
  ('X1','E1'),('X1','E2'),('X1','E3'), ('X2','E4'),('X2','E5'), ('X3','E6'),('X3','E11'), ('X4','E7'),
  ('X5','E9'),('X5','E10'), ('X6','E12'),('X6','E13'),
  ('C1','D1'),('C1','D3'),('C1','D19'), ('C2','D18'),('C2','D2'), ('C3','D4'), ('C4','D5'),('C4','E8'),
  ('C5','D6'),('C5','D7'), ('C6','D17'), ('C7','D8'),('C7','D9'), ('C8','D13'),
  ('C9','D10'),('C9','D11'),('C9','D12'), ('C10','D14'),('C10','D15'), ('CAP','CAP'),('CAP','D16'),
  ('P1','M1'),('P1','M2'),('P1','M3'),('P1','M4'),('P1','M5'), ('P2','M6'),('P2','M7'), ('P3','M8'),
  ('P4','M10'),('P4','M11'), ('P5','M12'),('P5','M13'), ('P6','M16'),('P6','M17'), ('P7','M14'),('P7','M15');

insert into public.progress (user_id, skill_id, level, note, updated_at)
select u.user_id, m.module, min(coalesce(b.level, 0)), 'Carried over from the 50-skill tree', now()
from (select distinct user_id from public.progress_backup_50) u
cross join (select distinct module from module_map) mm
join module_map m on m.module = mm.module
left join public.progress_backup_50 b on b.user_id = u.user_id and b.skill_id = m.old_skill
group by u.user_id, m.module
having min(coalesce(b.level, 0)) > 0
on conflict (user_id, skill_id) do update set level = greatest(public.progress.level, excluded.level);

-- 4. Remove the old skill ids (the CAP id is reused by the new capstone module, so it stays)
delete from public.progress p
where p.skill_id in (select old_skill from module_map where old_skill <> 'CAP')
   or p.skill_id = 'M9';

commit;
