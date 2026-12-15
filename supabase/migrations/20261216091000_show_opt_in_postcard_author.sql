begin;
alter table school_record_private.year_end_postcards
  add column show_author boolean not null default false;

do $migration$
declare
  definition text := pg_get_functiondef('public.year_end_postcards()'::regprocedure);
  card_fields text := 'select postcard.id, postcard.topic, postcard.note, postcard.created_at';
  response_fields text := '''id'', card.id, ''topic'', card.topic, ''note'', card.note';
begin
  if position(card_fields in definition) = 0 or position(response_fields in definition) = 0 then
    raise exception 'Unexpected postcard layout';
  end if;
  definition := replace(definition, card_fields, card_fields ||
    ', case when postcard.show_author then (select author.display_name from school_record_private.members author where author.email = postcard.author_email) end as author_name');
  definition := replace(definition, response_fields, response_fields || ', ''author_name'', card.author_name');
  execute definition;
end;
$migration$;

create function public.year_end_update_named_reflection(p_answers jsonb, p_shared integer[])
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  member school_record_private.members := school_record_private.current_member();
  saved jsonb;
begin
  saved := public.year_end_update_reflection(p_answers, p_shared);
  update school_record_private.year_end_postcards
  set show_author = true
  where author_email = member.email and class_id = member.class_id
    and reflection_slot = any(p_shared) and withdrawn_at is null;
  return saved;
end;
$$;

revoke all on function public.year_end_update_named_reflection(jsonb, integer[]) from public, anon, authenticated;
grant execute on function public.year_end_update_named_reflection(jsonb, integer[]) to authenticated;
commit;
