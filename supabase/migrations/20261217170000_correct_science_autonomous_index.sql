-- Append the corrected autonomous program at index 18 without renumbering saved selections.
-- Existing career index 3 remains valid for historical student responses.
do $migration$
declare
  definition text := pg_get_functiondef('public.school_record_save(jsonb,integer,boolean)'::regprocedure);
  old_length constant text := $old$case when key = 'autonomousActivities' then 18 else 9 end$old$;
  new_length constant text := $new$case when key = 'autonomousActivities' then 19 else 9 end$new$;
  old_index constant text := $old$^([0-9]|1[0-7])$$old$;
  new_index constant text := $new$^([0-9]|1[0-8])$$new$;
begin
  if strpos(definition, old_length) > 0 and strpos(definition, old_index) > 0 then
    execute replace(replace(definition, old_length, new_length), old_index, new_index);
  elsif strpos(definition, new_length) = 0 or strpos(definition, new_index) = 0 then
    raise exception 'Unexpected school_record_save definition';
  end if;
end;
$migration$;
