begin;
alter table school_record_private.year_end_postcards
  drop constraint year_end_postcards_topic_check,
  add check (topic in ('기억나는 순간','감사한 일','힘들었던 순간','3학년의 결심','친구들에게 남기는 말')),
  drop constraint year_end_postcards_reflection_slot_check,
  add check (reflection_slot between 0 and 12),
  add column withdrawn_at timestamptz;

update school_record_private.year_end_postcards
set topic = '힘들었던 순간'
where reflection_slot between 6 and 8 and topic = '친구들에게 남기는 말';

do $$
declare definition text;
begin
  definition := pg_get_functiondef('public.year_end_postcards()'::regprocedure);
  if position('where postcard.class_id = member.class_id' in definition) = 0 then
    raise exception 'Unexpected postcard listing';
  end if;
  execute replace(definition, 'where postcard.class_id = member.class_id',
    'where postcard.class_id = member.class_id and postcard.withdrawn_at is null');
end;
$$;

create function public.year_end_reflection_editor()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  member school_record_private.members := school_record_private.current_member();
  profile jsonb := public.year_end_reflection();
begin
  if profile is null then return null; end if;
  return profile || jsonb_build_object('shared', coalesce((
    select jsonb_agg(card.reflection_slot order by card.reflection_slot)
    from school_record_private.year_end_postcards card
    where card.author_email = member.email and card.reflection_slot >= 3 and card.withdrawn_at is null
  ), '[]'::jsonb));
end;
$$;

create function public.year_end_update_reflection(p_answers jsonb, p_shared integer[])
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  member school_record_private.members := school_record_private.current_member();
begin
  if public.year_end_reflection() is null then
    raise exception 'year_end_forbidden' using errcode = '42501';
  end if;
  if p_answers is null or jsonb_typeof(p_answers) <> 'array' then
    raise exception 'year_end_invalid' using errcode = '22023';
  end if;
  if jsonb_array_length(p_answers) <> 10 or exists (
    select 1 from jsonb_array_elements(p_answers) as answer(value)
    where jsonb_typeof(value) <> 'string' or (value #>> '{}') !~ '[^[:space:]]' or char_length(value #>> '{}') > 200
  ) or p_shared is null or cardinality(p_shared) > 10 or exists (
    select 1 from unnest(p_shared) as slot(index) where index is null or index not between 3 and 12
  ) then raise exception 'year_end_invalid' using errcode = '22023'; end if;

  insert into school_record_private.year_end_reflections as reflection (student_email, answers)
  values (member.email, '["","",""]'::jsonb || p_answers)
  on conflict (student_email) do update set answers =
    jsonb_build_array(reflection.answers -> 0, reflection.answers -> 1, reflection.answers -> 2) || p_answers;

  update school_record_private.year_end_postcards
  set withdrawn_at = now()
  where author_email = member.email and reflection_slot between 3 and 12
    and withdrawn_at is null and not (reflection_slot = any(p_shared));

  insert into school_record_private.year_end_postcards (id, class_id, author_email, topic, note, reflection_slot)
  select gen_random_uuid(), member.class_id, member.email,
    case when slot.index < 6 then '감사한 일' when slot.index < 9 then '힘들었던 순간'
         when slot.index < 12 then '3학년의 결심' else '친구들에게 남기는 말' end,
    p_answers ->> (slot.index - 3), slot.index
  from (select distinct index from unnest(p_shared) as selected(index)) slot
  on conflict (author_email, reflection_slot) where reflection_slot is not null
  do update set topic = excluded.topic, note = excluded.note, withdrawn_at = null;

  return public.year_end_reflection_editor();
end;
$$;

revoke all on function public.year_end_reflection_editor() from public, anon, authenticated;
revoke all on function public.year_end_update_reflection(jsonb, integer[]) from public, anon, authenticated;
grant execute on function public.year_end_reflection_editor() to authenticated;
grant execute on function public.year_end_update_reflection(jsonb, integer[]) to authenticated;
commit;
