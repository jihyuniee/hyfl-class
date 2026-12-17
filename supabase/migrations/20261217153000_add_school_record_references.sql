begin;

create table school_record_private.activity_references (
  student_email text not null references school_record_private.members(email) on delete cascade,
  activity text not null check (btrim(activity) <> ''),
  body text not null check (btrim(body) <> ''),
  primary key (student_email, activity)
);

alter table school_record_private.activity_references enable row level security;
revoke all on table school_record_private.activity_references from public, anon, authenticated;

create function public.school_record_activity_references()
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(
    jsonb_build_object('activity', reference.activity, 'body', reference.body)
    order by reference.activity
  ), '[]'::jsonb)
  from school_record_private.current_member() member
  join school_record_private.activity_references reference on reference.student_email = member.email
  where member.role = 'student' and not member.is_test;
$$;

revoke all on function public.school_record_activity_references() from public, anon, authenticated;
grant execute on function public.school_record_activity_references() to authenticated;

commit;
