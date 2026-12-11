begin;

create schema if not exists school_record_private;
revoke all on schema school_record_private from public, anon, authenticated;

create table school_record_private.members (
  email text primary key check (email = lower(email) and email ~ '^[^@[:space:]]+@hyfl[.]hs[.]kr$'),
  display_name text not null check (btrim(display_name) <> ''),
  student_number text check (student_number ~ '^[0-9]{5}$'),
  class_id text not null check (btrim(class_id) <> ''),
  role text not null check (role in ('student', 'teacher')),
  check ((role = 'student') = (student_number is not null)),
  unique (class_id, student_number)
);

create index school_record_members_class on school_record_private.members (class_id, role);

create table school_record_private.responses (
  student_email text primary key references school_record_private.members(email),
  answers jsonb not null,
  revision integer not null check (revision > 0),
  updated_at timestamptz not null default now(),
  submitted_at timestamptz
);

alter table school_record_private.members enable row level security;
alter table school_record_private.responses enable row level security;

create function school_record_private.current_member()
returns school_record_private.members
language sql stable security definer
set search_path = ''
as $$
  select member.*
  from school_record_private.members member
  join auth.identities identity on identity.user_id = auth.uid()
    and identity.provider = 'google'
    and lower(identity.identity_data ->> 'email') = member.email
    and identity.identity_data ->> 'email_verified' = 'true'
  where lower(auth.jwt() ->> 'email') = member.email
    and coalesce(auth.jwt() -> 'amr', '[]'::jsonb) @> '[{"method":"oauth"}]'::jsonb
  limit 1;
$$;

create function public.school_record_workspace()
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
      'student_number', member.student_number, 'class_id', member.class_id, 'response', result);
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'name', student.display_name,
    'student_number', student.student_number,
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

create function public.school_record_save(p_answers jsonb, p_revision integer, p_submit boolean)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  member school_record_private.members := school_record_private.current_member();
  saved school_record_private.responses;
begin
  if member.email is null or member.role <> 'student' then
    raise exception 'school_record_forbidden' using errcode = '42501';
  end if;

  if p_answers is null or p_revision is null or p_revision < 0 or p_submit is null
    or jsonb_typeof(p_answers) <> 'object' or octet_length(p_answers::text) > 110000 then
    raise exception 'school_record_invalid' using errcode = '22023';
  end if;

  if exists (
    select 1 from jsonb_each(p_answers) as field(key, value)
    where case
      when key in ('autonomousActivities', 'careerActivities') then
        case when jsonb_typeof(value) = 'array' then
          jsonb_array_length(value) > case when key = 'autonomousActivities' then 18 else 9 end
          or exists (select 1 from jsonb_array_elements(value) item
            where jsonb_typeof(item) <> 'number' or item::text !~ '^([0-9]|1[0-7])$'
              or (key = 'careerActivities' and item::text !~ '^[0-8]$'))
        else true end
      when key in ('priority', 'autonomous', 'career', 'role', 'effort', 'reflection', 'contribution',
        'learning', 'selfPraise', 'gratitude', 'roleModel') then
        jsonb_typeof(value) <> 'string' or char_length(value #>> '{}') > 2000
      else true end
  ) then
    raise exception 'school_record_invalid' using errcode = '22023';
  end if;

  if p_submit and (
    char_length(coalesce(p_answers ->> 'autonomous', '')) > 500
    or char_length(coalesce(p_answers ->> 'career', '')) > 500
    or char_length(concat(p_answers ->> 'role', p_answers ->> 'effort',
      p_answers ->> 'reflection', p_answers ->> 'contribution', p_answers ->> 'learning')) > 300
    or not exists (
      select 1 from jsonb_each(p_answers) as field(key, value)
      where case jsonb_typeof(value)
        when 'string' then (value #>> '{}') ~ '[^[:space:]]'
        when 'array' then jsonb_array_length(value) > 0
        else false end
    )
  ) then
    raise exception 'school_record_submission_invalid' using errcode = '22023';
  end if;

  if p_revision = 0 then
    insert into school_record_private.responses
      (student_email, answers, revision, submitted_at)
    values (member.email, p_answers, 1, case when p_submit then now() end)
    on conflict (student_email) do nothing
    returning * into saved;
  else
    update school_record_private.responses response
    set answers = p_answers, revision = response.revision + 1, updated_at = now(),
      submitted_at = case when p_submit then now() end
    where response.student_email = member.email and response.revision = p_revision
      and response.submitted_at is null
    returning * into saved;
  end if;

  if saved.revision is null then
    -- A lost submission response can be retried without overwriting the submitted record.
    select response.* into saved
    from school_record_private.responses response
    where p_submit and response.student_email = member.email and response.submitted_at is not null
      and response.revision = p_revision + 1 and response.answers = p_answers;
    if saved.revision is null then
      raise exception 'school_record_conflict' using errcode = '40001';
    end if;
  end if;

  return to_jsonb(saved) - 'student_email';
end;
$$;

revoke all on function school_record_private.current_member() from public, anon, authenticated;
revoke all on function public.school_record_workspace() from public, anon, authenticated;
revoke all on function public.school_record_save(jsonb, integer, boolean) from public, anon, authenticated;
grant execute on function public.school_record_workspace() to authenticated;
grant execute on function public.school_record_save(jsonb, integer, boolean) to authenticated;

commit;
