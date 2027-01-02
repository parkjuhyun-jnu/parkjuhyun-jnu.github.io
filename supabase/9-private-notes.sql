-- ============================================================================
--  9단계 — 관리자만 보는 개인 메모
--  ---------------------------------------------------------------------------
--  2027. 1. 2.에 적용했습니다. 여러 번 실행해도 안전합니다.
--
--  이 파일이 하는 일
--   1) private.html 에 띄울 메모를 저장하는 표를 만듭니다.
--   2) 읽기, 쓰기, 지우기는 관리자로 로그인한 계정만 할 수 있습니다.
--
--  이 저장소는 공개입니다. 메모의 내용은 여기(SQL 파일)나 html 에 적지 말고 표에만 넣습니다.
-- ============================================================================

create table if not exists public.private_notes (
  slug       text primary key check (slug ~ '^[a-z0-9-]{1,40}$'),
  title      text not null check (length(title) between 1 and 200),
  body       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.private_notes enable row level security;

-- 로그인하지 않은 방문자에게는 표 권한 자체를 주지 않습니다.
revoke all on public.private_notes from anon;
grant select, insert, update, delete on public.private_notes to authenticated;

-- 수업 코드를 넣은 학생도 authenticated(익명 로그인)이므로 is_admin() 으로 거릅니다.
drop policy if exists "개인 메모는 관리자만" on public.private_notes;
create policy "개인 메모는 관리자만" on public.private_notes
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
