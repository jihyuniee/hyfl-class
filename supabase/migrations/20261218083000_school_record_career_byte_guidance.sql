do $migration$
declare
  definition text := pg_get_functiondef('public.school_record_save(jsonb,integer,boolean)'::regprocedure);
  career_check constant text := $check$or char_length(coalesce(p_answers ->> 'career', '')) > 500$check$;
begin
  if strpos(definition, career_check) > 0 then
    execute replace(definition, '    ' || career_check || chr(10), '');
  end if;
  if strpos(pg_get_functiondef('public.school_record_save(jsonb,integer,boolean)'::regprocedure), career_check) > 0 then
    raise exception 'The career submission check was not removed';
  end if;
end;
$migration$;
