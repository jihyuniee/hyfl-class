CREATE OR REPLACE FUNCTION public.school_record_save_activity_supplement(p_activity text, p_supplement text, p_revision integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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

  if member.class_id = '2026 2학년 2반'
    and p_activity in ('고전기반현대사회연구', '역사네컷', '담임 작성본 · 자율·자치활동', '담임 작성본 · 진로활동')
    and clock_timestamp() >= timestamptz '2026-12-29T00:00:00+09:00' then
    raise exception 'school_record_review_closed' using errcode = '22023';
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
$function$;
