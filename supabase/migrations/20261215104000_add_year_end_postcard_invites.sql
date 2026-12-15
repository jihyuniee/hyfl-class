begin;

create table school_record_private.year_end_postcard_invites (
  token_digest bytea primary key,
  class_id text not null,
  expires_at timestamptz not null
);
alter table school_record_private.year_end_postcard_invites enable row level security;

alter table school_record_private.year_end_postcards
  alter column author_email drop not null,
  add column guest_visible boolean not null default false,
  add check (author_email is not null or guest_visible);

create function public.year_end_guest_wall(
  p_token text, p_id uuid default null, p_topic text default null, p_note text default null
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  target_class text;
begin
  if p_token is null or p_token !~ '^[A-Za-z0-9_-]{32}$' then return null; end if;

  select invite.class_id into target_class
  from school_record_private.year_end_postcard_invites invite
  where invite.token_digest = sha256(convert_to(p_token, 'UTF8')) and invite.expires_at > now();
  if target_class is null then return null; end if;

  if p_id is not null then
    insert into school_record_private.year_end_postcards (id, class_id, topic, note, guest_visible)
    values (p_id, target_class, p_topic, btrim(p_note), true)
    on conflict (id) do nothing;
    if not exists (
      select 1 from school_record_private.year_end_postcards card
      where card.id = p_id and card.class_id = target_class and card.guest_visible
        and card.topic = p_topic and card.note = btrim(p_note)
    ) then
      raise exception 'year_end_postcard_conflict' using errcode = '23505';
    end if;
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object('id', card.id, 'topic', card.topic, 'note', card.note)
      order by card.created_at desc, card.id)
    from (
      select postcard.id, postcard.topic, postcard.note, postcard.created_at
      from school_record_private.year_end_postcards postcard
      where postcard.class_id = target_class and postcard.guest_visible
      order by postcard.created_at desc, postcard.id limit 200
    ) card
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.year_end_guest_wall(text, uuid, text, text) from public, anon, authenticated;
grant execute on function public.year_end_guest_wall(text, uuid, text, text) to anon, authenticated;

commit;
