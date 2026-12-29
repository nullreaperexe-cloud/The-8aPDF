-- Published catalogue only. All reads use the caller's existing grants and RLS.
create function public.orb_published_metrics() returns jsonb
language sql stable security invoker set search_path = '' as $$
  with materials as (
    select title, inserted_at, updated_at, pdf_url from public.study_materials
    where published and archived_at is null
  ), notices as (
    select title, inserted_at from public.announcements where published and archived_at is null
  )
  select jsonb_build_object(
    'published', count(*),
    'missing', count(*) filter (where nullif(trim(pdf_url),'') is null),
    'revision', max(updated_at),
    'publications', (select count(*) from notices),
    'latest', (select left(title,130) from notices order by inserted_at desc nulls last limit 1),
    'recent', (select jsonb_agg(m) from (
      select left(title,110) title, inserted_at at_time from materials
      order by inserted_at desc nulls last limit 6
    ) m),
    'hosts', (select jsonb_object_agg(host,qty) from (
      select case lower(split_part(pdf_url,'/',3))
        when 'www.8apdf.me' then 'static' when '8apdf.me' then 'static'
        when 'edusecure.org' then 'edu' when 'www.image2url.com' then 'image'
        when 'xudhjwojgxblbsebkzso.supabase.co' then 'supabase' else 'other' end host,
        count(*) qty from materials group by 1
    ) h)
  ) from materials;
$$;
revoke all on function public.orb_published_metrics() from public, anon, authenticated;
grant execute on function public.orb_published_metrics() to anon;
