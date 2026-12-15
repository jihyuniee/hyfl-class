begin;
do $migration$
declare
  owner_email text;
  definition text;
  access_condition text;
begin
  select email into strict owner_email from school_record_private.members
    where role = 'teacher' and display_name = '2-2 담임' and class_id = '2026 2학년 2반';
  access_condition := format('(member.role = ''student'' or (member.role = ''teacher'' and member.email = %L))', owner_email);
  definition := pg_get_functiondef('public.year_end_reflection()'::regprocedure);
  if position('member.role = ''student''' in definition) = 0 then
    raise exception 'Unexpected year_end_reflection definition';
  end if;
  execute replace(definition, 'member.role = ''student''', access_condition);

  definition := pg_get_functiondef('public.year_end_submit_reflection(jsonb)'::regprocedure);
  if position('member.role <> ''student''' in definition) = 0 then
    raise exception 'Unexpected year_end_submit_reflection definition';
  end if;
  execute replace(definition, 'member.role <> ''student''', 'not ' || access_condition);

  definition := pg_get_functiondef('public.year_end_save_and_share(jsonb, integer[])'::regprocedure);
  if position('member.role <> ''student''' in definition) = 0 then
    raise exception 'Unexpected year_end_save_and_share definition';
  end if;
  execute replace(definition, 'member.role <> ''student''', 'not ' || access_condition);
end;
$migration$;
commit;
