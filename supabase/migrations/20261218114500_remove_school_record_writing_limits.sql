do $migration$
declare
  original text := pg_get_functiondef('public.school_record_save(jsonb,integer,boolean)'::regprocedure);
  updated text := original;
begin
  updated := replace(updated, ' or octet_length(p_answers::text) > 110000', '');
  updated := replace(updated, $check$ or char_length(value #>> '{}') > 2000$check$, '');
  updated := regexp_replace(updated, $pattern$if p_submit and \([[:space:]]+char_length.*?or not exists$pattern$, 'if p_submit and (not exists');
  if updated ~ 'char_length\(|octet_length\(' or strpos(updated, 'if p_submit and (not exists') = 0 then
    raise exception 'Unexpected school_record_save length checks';
  end if;
  if updated <> original then
    execute updated;
  end if;
end;
$migration$;
