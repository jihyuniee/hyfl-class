begin;

alter table school_record_private.activity_references
  add column student_visible boolean not null default true,
  add column supplement text not null default '' check (char_length(supplement) <= 2000),
  add column supplement_revision integer not null default 0 check (supplement_revision >= 0);

update school_record_private.activity_references
set student_visible = false
where activity in ('입학설명회 봉사활동', '한영키퍼 봉사활동', '한영키퍼 자율활동');

create or replace function public.school_record_activity_references()
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'activity', reference.activity,
    'body', reference.body,
    'supplement', reference.supplement,
    'revision', reference.supplement_revision
  ) order by reference.activity), '[]'::jsonb)
  from school_record_private.current_member() member
  join school_record_private.activity_references reference on reference.student_email = member.email
  where member.role = 'student' and not member.is_test and reference.student_visible;
$$;

create function public.school_record_save_activity_supplement(
  p_activity text, p_supplement text, p_revision integer
)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  member school_record_private.members := school_record_private.current_member();
  saved school_record_private.activity_references;
  normalized text := pg_catalog.btrim(p_supplement);
begin
  if member.email is null or member.role <> 'student' or member.is_test then
    raise exception 'school_record_forbidden' using errcode = '42501';
  end if;
  if p_activity is null or normalized is null or p_revision is null
    or p_revision < 0 or char_length(normalized) > 2000 then
    raise exception 'school_record_invalid' using errcode = '22023';
  end if;

  update school_record_private.activity_references reference
  set supplement = normalized, supplement_revision = reference.supplement_revision + 1
  where reference.student_email = member.email and reference.activity = p_activity
    and reference.student_visible and reference.supplement_revision = p_revision
  returning * into saved;

  if saved.student_email is null then
    select * into saved
    from school_record_private.activity_references reference
    where reference.student_email = member.email and reference.activity = p_activity
      and reference.student_visible;
    if saved.student_email is null then
      raise exception 'school_record_forbidden' using errcode = '42501';
    end if;
    if saved.supplement is distinct from normalized then
      raise exception 'school_record_conflict' using errcode = '40001';
    end if;
  end if;

  return jsonb_build_object('supplement', saved.supplement, 'revision', saved.supplement_revision);
end;
$$;

create function public.school_record_class_activity_supplements()
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'student_number', student.student_number,
    'activity', reference.activity,
    'supplement', reference.supplement
  ) order by student.student_number, reference.activity), '[]'::jsonb)
  from school_record_private.current_member() teacher
  join school_record_private.members student on student.class_id = teacher.class_id
    and student.role = 'student' and not student.is_test
  join school_record_private.activity_references reference on reference.student_email = student.email
  where teacher.role = 'teacher' and reference.student_visible and reference.supplement <> '';
$$;

revoke all on function public.school_record_save_activity_supplement(text, text, integer) from public, anon, authenticated;
revoke all on function public.school_record_class_activity_supplements() from public, anon, authenticated;
grant execute on function public.school_record_save_activity_supplement(text, text, integer) to authenticated;
grant execute on function public.school_record_class_activity_supplements() to authenticated;

commit;
