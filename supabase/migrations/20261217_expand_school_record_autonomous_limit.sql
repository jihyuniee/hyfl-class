do $migration$
declare
  definition text := pg_get_functiondef('public.school_record_save(jsonb,integer,boolean)'::regprocedure);
  old_limit constant text := $old$char_length(coalesce(p_answers ->> 'autonomous', '')) > 500$old$;
  new_limit constant text := $new$char_length(coalesce(p_answers ->> 'autonomous', '')) > 2000$new$;
begin
  if strpos(definition, old_limit) > 0 then
    execute replace(definition, old_limit, new_limit);
  elsif strpos(definition, new_limit) = 0 then
    raise exception 'Unexpected school_record_save definition';
  end if;
end;
$migration$;
