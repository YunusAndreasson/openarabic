-- A stale grade cannot succeed by replaying the same transaction. PostgREST
-- may retry 40001 internally before the client ever sees the conflict.
begin;
set local lock_timeout = '3s';

create or replace function public.guard_practice_grade() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.fsrs_reps = coalesce(old.fsrs_reps,0)+1 then return new; end if;
  if new.fsrs_state=0 and new.fsrs_reps=0 and new.fsrs_lapses=0 and
     new.fsrs_learning_steps=0 and new.fsrs_scheduled_days=0 then return new; end if;
  -- An identical retry after a lost response changes no scheduler data.
  if (to_jsonb(new)-'review_revision') = (to_jsonb(old)-'review_revision') then return new; end if;
  raise sqlstate 'PT409' using message='Study word changed before this grade';
end;
$$;
revoke all on function public.guard_practice_grade() from public,anon,authenticated;
commit;
