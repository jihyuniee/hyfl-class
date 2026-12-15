begin;
do $migration$
declare
  definition text := pg_get_functiondef('public.year_end_update_reflection(jsonb, integer[])'::regprocedure);
  nonblank_check text := $check$ or (value #>> '{}') !~ '[^[:space:]]'$check$;
  insert_marker text := 'insert into school_record_private.year_end_reflections as reflection';
begin
  if position(nonblank_check in definition) = 0 or position(insert_marker in definition) = 0 then
    raise exception 'Unexpected reflection validation';
  end if;
  definition := replace(definition, nonblank_check, '');
  definition := replace(definition, insert_marker, $guard$
  if not exists (select 1 from jsonb_array_elements_text(p_answers) as answer(value)
      where value ~ '[^[:space:]]') or exists (
    select 1 from unnest(p_shared) as slot(index)
    where (p_answers ->> (slot.index - 3)) !~ '[^[:space:]]'
  ) then
    raise exception 'year_end_invalid' using errcode = '22023';
  end if;
  $guard$ || insert_marker);
  execute definition;
end;
$migration$;
commit;
