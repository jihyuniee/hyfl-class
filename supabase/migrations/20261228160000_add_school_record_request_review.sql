alter table school_record_private.activity_references add column if not exists teacher_reviewed_revision integer;

create or replace function public.school_record_class_activity_supplements()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'student_number', student.student_number,
    'activity', reference.activity,
    'supplement', reference.supplement,
    'revision', reference.supplement_revision,
    'reviewed', coalesce(reference.teacher_reviewed_revision = reference.supplement_revision, false)
  ) order by student.student_number, reference.activity), '[]'::jsonb)
  from school_record_private.current_member() teacher
  join school_record_private.members student on student.class_id = teacher.class_id
    and student.role = 'student' and not student.is_test
  join school_record_private.activity_references reference on reference.student_email = student.email
  where teacher.role = 'teacher' and reference.student_visible and reference.supplement <> '';
$$;

create or replace function public.school_record_set_request_reviewed(
  p_student_number text, p_activity text, p_revision integer, p_reviewed boolean
) returns boolean language plpgsql security definer set search_path = '' as $$
declare
  teacher school_record_private.members := school_record_private.current_member();
begin
  if teacher.email is null or teacher.role <> 'teacher' or teacher.is_test
    or teacher.class_id is distinct from '2026 2학년 2반' then
    raise exception 'school_record_forbidden' using errcode = '42501';
  end if;
  if p_activity is null or p_activity not in ('고전기반현대사회연구', '역사네컷', '담임 작성본 · 자율·자치활동', '담임 작성본 · 진로활동')
    or p_revision is null or p_reviewed is null then
    raise exception 'school_record_invalid' using errcode = '22023';
  end if;
  update school_record_private.activity_references reference
  set teacher_reviewed_revision = case when p_reviewed then p_revision end
  from school_record_private.members student
  where student.email = reference.student_email and student.class_id = teacher.class_id
    and student.role = 'student' and not student.is_test and student.student_number = p_student_number
    and reference.activity = p_activity and reference.student_visible
    and reference.supplement <> '' and reference.supplement_revision = p_revision;
  if not found then
    raise exception 'school_record_conflict' using errcode = '40001';
  end if;
  return p_reviewed;
end;
$$;
revoke all on function public.school_record_set_request_reviewed(text,text,integer,boolean) from public, anon;
grant execute on function public.school_record_set_request_reviewed(text,text,integer,boolean) to authenticated;
