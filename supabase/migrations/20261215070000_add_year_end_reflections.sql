begin;

create table school_record_private.year_end_reflections (
  student_email text primary key references school_record_private.members(email),
  answers jsonb not null,
  submitted_at timestamptz not null default now()
);

alter table school_record_private.year_end_reflections enable row level security;

create function public.year_end_reflection()
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select jsonb_build_object('name', member.display_name, 'answers', reflection.answers)
  from school_record_private.current_member() member
  left join school_record_private.year_end_reflections reflection on reflection.student_email = member.email
  where member.role = 'student';
$$;

create function public.year_end_submit_reflection(p_answers jsonb)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  member school_record_private.members := school_record_private.current_member();
  saved jsonb;
begin
  if member.email is null or member.role <> 'student' then
    raise exception 'year_end_forbidden' using errcode = '42501';
  end if;

  if p_answers is null or jsonb_typeof(p_answers) <> 'array' then
    raise exception 'year_end_invalid' using errcode = '22023';
  end if;

  if jsonb_array_length(p_answers) <> 12 or exists (
    select 1 from jsonb_array_elements(p_answers) as answer(value)
    where jsonb_typeof(value) <> 'string'
      or (value #>> '{}') !~ '[^[:space:]]'
      or char_length(value #>> '{}') > 200
  ) then
    raise exception 'year_end_invalid' using errcode = '22023';
  end if;

  insert into school_record_private.year_end_reflections (student_email, answers)
  values (member.email, p_answers)
  on conflict (student_email) do nothing;

  select reflection.answers into saved
  from school_record_private.year_end_reflections reflection
  where reflection.student_email = member.email;

  if saved is distinct from p_answers then
    raise exception 'year_end_already_submitted' using errcode = '40001';
  end if;
  return saved;
end;
$$;

revoke all on function public.year_end_reflection() from public, anon, authenticated;
revoke all on function public.year_end_submit_reflection(jsonb) from public, anon, authenticated;
grant execute on function public.year_end_reflection() to authenticated;
grant execute on function public.year_end_submit_reflection(jsonb) to authenticated;

commit;
