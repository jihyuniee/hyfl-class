do $migration$
declare
  definition text := pg_get_functiondef('public.year_end_postcards()'::regprocedure);
  fields text := 'select postcard.id, postcard.topic, postcard.note, postcard.created_at';
  response text := '''author_name'', card.author_name';
begin
  if position(fields in definition) = 0 or position(response in definition) = 0 then
    raise exception 'Unexpected postcard layout';
  end if;
  definition := replace(definition, fields, fields || ',
    postcard.reflection_slot,
    case when postcard.reflection_slot is not null and postcard.author_email is not null then
      first_value(postcard.id) over (
        partition by postcard.class_id, postcard.author_email, postcard.topic, postcard.show_author
        order by postcard.reflection_slot, postcard.id
      )
    end as group_id');
  definition := replace(definition, response, response ||
    ', ''created_at'', card.created_at, ''group_id'', card.group_id, ''reflection_slot'', card.reflection_slot');
  execute definition;
end;
$migration$;
