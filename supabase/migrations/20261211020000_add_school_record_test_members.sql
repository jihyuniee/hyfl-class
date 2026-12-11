begin;

alter table school_record_private.members
  add column if not exists is_test boolean not null default false;

create or replace function public.school_record_workspace()
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  member school_record_private.members := school_record_private.current_member();
  result jsonb;
begin
  if member.email is null then
    return null;
  end if;

  if member.role = 'student' then
    select to_jsonb(response) - 'student_email' into result
    from school_record_private.responses response
    where response.student_email = member.email;
    return jsonb_build_object('role', member.role, 'name', member.display_name,
      'student_number', member.student_number, 'class_id', member.class_id, 'response', result, 'is_test', member.is_test);
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'name', student.display_name,
    'student_number', student.student_number,
    'is_test', student.is_test,
    'status', case
      when response.submitted_at is not null then 'submitted'
      when response.revision is not null then 'draft'
      else 'missing'
    end,
    'updated_at', response.updated_at,
    'submitted_at', response.submitted_at,
    'answers', case when response.submitted_at is not null then response.answers end
  ) order by student.student_number), '[]'::jsonb)
  into result
  from school_record_private.members student
  left join school_record_private.responses response on response.student_email = student.email
  where student.role = 'student' and student.class_id = member.class_id;

  return jsonb_build_object('role', member.role, 'name', member.display_name,
    'class_id', member.class_id, 'students', result);
end;
$$;

commit;
