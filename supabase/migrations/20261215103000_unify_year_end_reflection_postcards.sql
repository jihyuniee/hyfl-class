begin;

alter table school_record_private.year_end_postcards
  add column reflection_slot smallint check (reflection_slot between 0 and 11);

create unique index year_end_postcards_reflection_slot
  on school_record_private.year_end_postcards (author_email, reflection_slot)
  where reflection_slot is not null;

create function public.year_end_save_and_share(p_answers jsonb, p_shared integer[])
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  member school_record_private.members := school_record_private.current_member();
  saved jsonb;
begin
  if member.email is null or member.role <> 'student' then
    raise exception 'year_end_forbidden' using errcode = '42501';
  end if;
  if p_shared is null or cardinality(p_shared) > 12 or exists (
    select 1 from unnest(p_shared) as slot(index) where index is null or index not between 0 and 11
  ) then
    raise exception 'year_end_invalid_share' using errcode = '22023';
  end if;

  saved := public.year_end_submit_reflection(p_answers);

  insert into school_record_private.year_end_postcards (id, class_id, author_email, topic, note, reflection_slot)
  select gen_random_uuid(), member.class_id, member.email,
    case when slot.index < 3 then '기억나는 순간'
         when slot.index < 6 then '감사한 일'
         when slot.index < 9 then '친구들에게 남기는 말'
         else '3학년의 결심' end,
    saved ->> slot.index, slot.index
  from (select distinct index from unnest(p_shared) as selected(index)) slot
  on conflict (author_email, reflection_slot) where reflection_slot is not null do nothing;

  return saved;
end;
$$;

revoke all on function public.year_end_save_and_share(jsonb, integer[]) from public, anon, authenticated;
grant execute on function public.year_end_save_and_share(jsonb, integer[]) to authenticated;

commit;
