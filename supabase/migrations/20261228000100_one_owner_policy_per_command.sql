-- Every reader-owned table had grown several policies that say the same thing:
-- "the row is yours". Postgres evaluates all of them for every row. This keeps
-- one per command and changes nobody's access: each policy dropped here has the
-- same rule as one that stays, for the same or a wider set of roles.
--
-- Nothing is applied when a policy differs from what was read from production on
-- 2026-12-28: the checks before and after the change roll everything back.
begin;
set local lock_timeout = '3s';

create function pg_temp.is_owner_rule(rule text) returns boolean language sql immutable as $$
  select rule in (
    '(user_id = ( SELECT auth.uid() AS uid))',
    '(( SELECT auth.uid() AS uid) = user_id)'
  )
$$;

do $$
begin
  if exists (
    select from pg_policies
     where schemaname = 'public' and tablename in ('reading_list', 'study_words')
       and (permissive <> 'PERMISSIVE'
            -- An UPDATE or ALL policy without WITH CHECK checks its USING rule.
            -- A policy with no rule at all gives NULL, which must stop this too.
            or pg_temp.is_owner_rule(coalesce(qual, with_check)) is not true
            or pg_temp.is_owner_rule(coalesce(with_check, qual)) is not true)
  ) then
    raise exception 'a policy on reading_list or study_words is not the plain owner rule';
  end if;

  if (select count(*) from pg_policies
       where schemaname = 'public' and tablename = 'voice_grading_attempts'
         and permissive = 'PERMISSIVE' and roles = array['authenticated']::name[]
         and (policyname, cmd, coalesce(qual, ''), coalesce(with_check, '')) in (
           ('voice_grading_attempts_select_own', 'SELECT', '(auth.uid() = user_id)', ''),
           ('voice_grading_attempts_insert_own', 'INSERT', '', '(auth.uid() = user_id)')
         )) <> 2 then
    raise exception 'the policies on voice_grading_attempts are not the ones this rewrites';
  end if;

  -- The upserts on reading_progress need this key once the duplicate is gone.
  if not exists (
    select from pg_constraint
     where conrelid = 'public.reading_progress'::regclass and contype = 'p'
       and pg_get_constraintdef(oid) = 'PRIMARY KEY (user_id, article_id)'
  ) then
    raise exception 'reading_progress has no primary key on (user_id, article_id)';
  end if;
end;
$$;

drop policy "Allow owner access on reading_list" on public.reading_list;
drop policy "Users can delete their reading list items" on public.reading_list;
drop policy "Users can update their reading list items" on public.reading_list;
drop policy "Allow owner access on study_words" on public.study_words;

do $$
begin
  if exists (
    select from (values ('reading_list'), ('study_words')) as t(name)
     cross join (values ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE')) as c(cmd)
     where (select count(*) from pg_policies p
             where p.schemaname = 'public' and p.tablename = t.name and p.cmd = c.cmd
               and p.roles = array['public']::name[]) <> 1
  ) then
    raise exception 'reading_list and study_words must keep one policy per command';
  end if;
end;
$$;

-- The same rule, with auth.uid() read once per statement instead of once per row.
alter policy voice_grading_attempts_select_own on public.voice_grading_attempts
  using ((select auth.uid()) = user_id);
alter policy voice_grading_attempts_insert_own on public.voice_grading_attempts
  with check ((select auth.uid()) = user_id);

-- Two more indexes on exactly the columns of the primary key (user_id, article_id).
-- The upserts name the columns, not a constraint, so the primary key serves them.
alter table public.reading_progress drop constraint reading_progress_user_article_unique;
drop index public.idx_reading_progress_user_article;

commit;
