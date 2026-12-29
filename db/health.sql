-- Install atomically. The owner is provisioned separately, never from client input.
create schema orb_health;
revoke all on schema orb_health from public, anon, authenticated;
create table orb_health.owner (
  singleton boolean primary key default true check(singleton),
  user_id uuid unique not null
);
alter table orb_health.owner enable row level security;
revoke all on orb_health.owner from public, anon, authenticated;

-- The only elevated operation is this fixed, read-only set of aggregates.
create function orb_health.read_metrics() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  result jsonb;
  counts jsonb := '{}';
  t text;
  n bigint;
begin
  if not exists (
    select from orb_health.owner o
    join public.admin_users a on a.user_id=o.user_id
    join auth.sessions s on s.user_id=o.user_id
    join auth.users u on u.id=o.user_id
    where o.user_id=auth.uid() and a.role='super_admin' and a.enabled
      and u.deleted_at is null and (u.banned_until is null or u.banned_until < now())
      and s.id::text=auth.jwt()->>'session_id'
      and (s.not_after is null or s.not_after > now())
  ) then raise insufficient_privilege using message='Owner session required'; end if;
  foreach t in array array['study_materials','announcements','short_links','admin_users',
    'admin_audit_logs','admin_deleted_records','admin_uploads','admin_duplicate_ignores',
    'admin_preferences','admin_pdf_assets','admin_access_requests','admin_access_notices',
    'user_workspace_items','user_short_link_keys','calendar_state','calendar_days','website_visits']
  loop
    if to_regclass('public.'||t) is not null then
      execute format('select count(*) from public.%I',t) into n;
      counts := counts || jsonb_build_object(t,n);
    end if;
  end loop;
  select jsonb_build_object(
    'rows',counts,
    'bytes',pg_database_size(current_database()),
    'connections',(select count(*) from pg_stat_activity where datname=current_database()),
    'storage',(select coalesce(sum((metadata->>'size')::bigint),0) from storage.objects),
    'objects',(select count(*) from storage.objects),
    'publications',(select count(*) from public.announcements where published and archived_at is null),
    'total',count(*),'published',count(*) filter(where published),
    'drafts',count(*) filter(where published is not true),
    'missing',count(*) filter(where published and nullif(trim(pdf_url),'') is null),
    'hosts', (select jsonb_object_agg(host,qty) from (
      select case lower(split_part(pdf_url,'/',3))
        when 'www.8apdf.me' then 'static' when '8apdf.me' then 'static'
        when 'edusecure.org' then 'edu' when 'www.image2url.com' then 'image'
        when 'xudhjwojgxblbsebkzso.supabase.co' then 'supabase' else 'other' end host,
        count(*) qty from public.study_materials where published and archived_at is null group by 1
    ) h),
    'recent',(select jsonb_agg(m) from (select left(title,110) title,inserted_at at_time
      from public.study_materials where published and archived_at is null order by inserted_at desc nulls last limit 6) m),
    'latest',(select left(title,130) from public.announcements where published and archived_at is null order by inserted_at desc nulls last limit 1),
    'revision',(select max(updated_at) from public.study_materials where published and archived_at is null)
  ) into result from public.study_materials where archived_at is null;
  return result;
end $$;
revoke all on function orb_health.read_metrics() from public,anon,authenticated;
grant usage on schema orb_health to authenticated;
grant execute on function orb_health.read_metrics() to authenticated;
create function public.orb_health_metrics() returns jsonb
language sql stable security invoker set search_path='' as $$
  select orb_health.read_metrics();
$$;
revoke all on function public.orb_health_metrics() from public,anon,authenticated;
grant execute on function public.orb_health_metrics() to authenticated;
