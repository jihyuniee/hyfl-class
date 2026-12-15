begin;

create table school_record_private.year_end_postcards (
  id uuid primary key,
  class_id text not null,
  author_email text not null references school_record_private.members(email),
  topic text not null check (topic in ('기억나는 순간', '감사한 일', '3학년의 결심', '친구들에게 남기는 말')),
  note text not null check (char_length(note) <= 240 and note ~ '[^[:space:]]'),
  created_at timestamptz not null default now()
);

alter table school_record_private.year_end_postcards enable row level security;

create index year_end_postcards_class_created
  on school_record_private.year_end_postcards (class_id, created_at desc, id);

create function public.year_end_postcards()
returns jsonb language sql stable security definer set search_path = '' as $$
  select case when member.email is null then null else
    coalesce((
      select jsonb_agg(jsonb_build_object('id', card.id, 'topic', card.topic, 'note', card.note)
        order by card.created_at desc, card.id)
      from (
        select postcard.id, postcard.topic, postcard.note, postcard.created_at
        from school_record_private.year_end_postcards postcard
        where postcard.class_id = member.class_id
        order by postcard.created_at desc, postcard.id
        limit 200
      ) card
    ), '[]'::jsonb)
  end
  from school_record_private.current_member() member;
$$;

create function public.year_end_add_postcard(p_id uuid, p_topic text, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  member school_record_private.members := school_record_private.current_member();
begin
  if member.email is null then
    raise exception 'year_end_forbidden' using errcode = '42501';
  end if;
  insert into school_record_private.year_end_postcards (id, class_id, author_email, topic, note)
  values (p_id, member.class_id, member.email, p_topic, btrim(p_note))
  on conflict (id) do nothing;
  if not exists (
    select 1 from school_record_private.year_end_postcards card
    where card.id = p_id and card.author_email = member.email
      and card.class_id = member.class_id and card.topic = p_topic and card.note = btrim(p_note)
  ) then
    raise exception 'year_end_postcard_conflict' using errcode = '23505';
  end if;
end;
$$;

revoke all on function public.year_end_postcards() from public, anon, authenticated;
revoke all on function public.year_end_add_postcard(uuid, text, text) from public, anon, authenticated;
grant execute on function public.year_end_postcards() to authenticated;
grant execute on function public.year_end_add_postcard(uuid, text, text) to authenticated;

commit;
