-- ============================================================================
--  박주현 교수 웹사이트 — Supabase 데이터베이스 설계
--  ---------------------------------------------------------------------------
--  Supabase 대시보드 → SQL Editor 에 이 파일 전체를 붙여 넣고 한 번 실행하세요.
--  여러 번 실행해도 문제가 없도록 만들어 두었습니다.
--
--  실행 전에 먼저 해 두어야 할 것
--   1) Authentication → Sign In / Providers → "Anonymous sign-ins" 켜기
--      (수업 코드를 푼 사람을 구분하기 위해 필요합니다. 계정 가입과는 다릅니다.)
--   2) 아래 8번 항목에서 실제 과목과 수업 코드를 넣기
-- ============================================================================


-- ── 1. 확장 ────────────────────────────────────────────────────────────────
-- pgcrypto 는 대개 이미 깔려 있습니다. 없을 때만 설치합니다.
create extension if not exists pgcrypto with schema extensions;


-- ── 2. 표 만들기 ────────────────────────────────────────────────────────────

-- 과목. 수업 코드는 원문이 아니라 해시로만 저장합니다.
create table if not exists public.courses (
  id          text primary key,
  title       text not null,
  term        text,
  code_hash   text not null,
  is_open     boolean not null default true,
  created_at  timestamptz not null default now()
);

-- 관리자(교수). Authentication 에서 만든 계정의 id 를 여기에 넣어야 권한이 생깁니다.
create table if not exists public.admins (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  email      text,
  created_at timestamptz not null default now()
);

-- 수업 코드를 푼 방문자 기록 (브라우저별 익명 계정 단위)
create table if not exists public.course_access (
  user_id    uuid not null references auth.users(id) on delete cascade,
  course_id  text not null references public.courses(id) on delete cascade,
  granted_at timestamptz not null default now(),
  primary key (user_id, course_id)
);

-- 학생 제출물
create table if not exists public.submissions (
  id          uuid primary key default gen_random_uuid(),
  course_id   text not null references public.courses(id) on delete cascade,
  title       text not null check (length(title) between 1 and 200),
  author_name text not null check (length(author_name) between 1 and 60),
  student_no  text check (student_no is null or length(student_no) <= 30),
  description text check (description is null or length(description) <= 1000),
  link_url    text check (link_url is null or link_url ~* '^https?://'),
  file_path   text,
  file_name   text,
  file_size   bigint,
  visibility  text not null default 'class'
              check (visibility in ('class', 'public', 'private')),
  owner_id    uuid default auth.uid() references auth.users(id) on delete set null,
  created_at  timestamptz not null default now(),
  -- 파일이든 링크든 둘 중 하나는 반드시 있어야 합니다.
  constraint has_content check (file_path is not null or link_url is not null)
);

create index if not exists submissions_course_idx  on public.submissions (course_id, created_at desc);
create index if not exists submissions_public_idx  on public.submissions (visibility, created_at desc);

-- 학생이 스스로 지운 결과물에는 지운 시각을 남깁니다.
-- 방문자에게는 사라지지만 관리 화면에서는 보이고, 되살릴 수 있습니다.
alter table public.submissions add column if not exists deleted_at timestamptz;

-- 올릴 때 받는 본인 확인용 비밀번호. 원문이 아니라 해시만 담습니다.
-- 이 표에는 접근 규칙을 하나도 두지 않았습니다. 그래서 브라우저에서는
-- 어떤 방법으로도 들여다볼 수 없고, 아래 security definer 함수만 이 표를 다룹니다.
create table if not exists public.submission_keys (
  submission_id uuid primary key references public.submissions(id) on delete cascade,
  pw_hash       text not null,
  fails         smallint not null default 0,      -- 연달아 틀린 횟수
  locked_until  timestamptz                       -- 너무 자주 틀리면 잠시 막습니다
);


-- ── 3. 도우미 함수 ──────────────────────────────────────────────────────────

-- 지금 접속한 사람이 관리자인가?
create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.admins a where a.user_id = auth.uid());
$$;

-- 지금 접속한 사람이 이 과목의 코드를 풀었는가?
create or replace function public.has_access(p_course_id text)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.course_access ca
    where ca.user_id = auth.uid() and ca.course_id = p_course_id
  );
$$;

-- 수업 코드 확인 → 맞으면 열람 권한을 기록합니다.
create or replace function public.unlock_course(p_course_id text, p_code text)
returns boolean
language plpgsql security definer set search_path = public, extensions
as $$
declare
  v_ok boolean;
begin
  if auth.uid() is null then
    raise exception '접속 세션이 없습니다. 페이지를 새로 고친 뒤 다시 시도해 주세요.';
  end if;

  select (c.code_hash = crypt(p_code, c.code_hash))
    into v_ok
    from public.courses c
   where c.id = p_course_id and c.is_open;

  if coalesce(v_ok, false) then
    insert into public.course_access (user_id, course_id)
    values (auth.uid(), p_course_id)
    on conflict do nothing;
    return true;
  end if;

  return false;
end;
$$;

-- 수업 코드 바꾸기 (관리자 전용). SQL Editor 에서 직접 실행할 때도 씁니다.
create or replace function public.set_course_code(p_course_id text, p_code text)
returns void
language plpgsql security definer set search_path = public, extensions
as $$
begin
  if length(coalesce(p_code, '')) < 4 then
    raise exception '수업 코드는 4자 이상으로 정해 주세요.';
  end if;
  update public.courses
     set code_hash = crypt(p_code, gen_salt('bf'))
   where id = p_course_id;
  if not found then
    raise exception '그런 과목이 없습니다: %', p_course_id;
  end if;
end;
$$;

-- 결과물 올리기. 제출물과 비밀번호를 한꺼번에 넣습니다.
create or replace function public.create_submission(
  p_course_id   text,
  p_title       text,
  p_author      text,
  p_student_no  text,
  p_description text,
  p_link_url    text,
  p_file_path   text,
  p_file_name   text,
  p_file_size   bigint,
  p_visibility  text,
  p_password    text
)
returns public.submissions
language plpgsql security definer set search_path = public, extensions
as $$
declare
  v_row public.submissions;
begin
  if not public.has_access(p_course_id) then
    raise exception '수업 코드를 먼저 확인해 주세요.';
  end if;
  if length(coalesce(btrim(p_author), '')) = 0 then
    raise exception '이름을 입력해 주세요.';
  end if;
  if length(coalesce(btrim(p_password), '')) < 4 then
    raise exception '비밀번호는 4자 이상으로 정해 주세요.';
  end if;

  insert into public.submissions (
    course_id, title, author_name, student_no, description,
    link_url, file_path, file_name, file_size, visibility, owner_id
  ) values (
    p_course_id,
    btrim(p_title),
    btrim(p_author),
    nullif(btrim(coalesce(p_student_no,  '')), ''),
    nullif(btrim(coalesce(p_description, '')), ''),
    nullif(btrim(coalesce(p_link_url,    '')), ''),
    nullif(btrim(coalesce(p_file_path,   '')), ''),
    nullif(btrim(coalesce(p_file_name,   '')), ''),
    p_file_size,
    case when p_visibility = 'public' then 'public' else 'class' end,
    auth.uid()
  )
  returning * into v_row;

  insert into public.submission_keys (submission_id, pw_hash)
  values (v_row.id, crypt(btrim(p_password), gen_salt('bf')));

  return v_row;
end;
$$;

-- 올린 본인이 지우기. 이름과 비밀번호가 둘 다 맞아야 합니다.
-- 실제로 지우지 않고 '지운 시각'만 남기므로, 교수는 관리 화면에서 되살릴 수 있습니다.
create or replace function public.delete_own_submission(
  p_id uuid, p_name text, p_password text
)
returns boolean
language plpgsql security definer set search_path = public, extensions
as $$
declare
  v_sub public.submissions;
  v_key public.submission_keys;
  v_ok  boolean;
begin
  select * into v_sub from public.submissions where id = p_id and deleted_at is null;
  if not found then
    raise exception '이미 지워졌거나 찾을 수 없는 결과물입니다.';
  end if;

  select * into v_key from public.submission_keys where submission_id = p_id;
  if not found then
    raise exception '이 결과물에는 비밀번호가 없습니다. 담당 교수에게 말씀해 주세요.';
  end if;

  if v_key.locked_until is not null and v_key.locked_until > now() then
    raise exception '여러 번 틀렸습니다. 10분쯤 뒤에 다시 시도해 주세요.';
  end if;

  -- 이름은 띄어쓰기와 대소문자를 무시하고 견줍니다.
  v_ok := replace(lower(btrim(coalesce(p_name, ''))), ' ', '')
          = replace(lower(btrim(v_sub.author_name)), ' ', '')
      and v_key.pw_hash = crypt(coalesce(p_password, ''), v_key.pw_hash);

  if not v_ok then
    update public.submission_keys
       set fails = fails + 1,
           locked_until = case when fails + 1 >= 5
                               then now() + interval '10 minutes' end
     where submission_id = p_id;
    return false;
  end if;

  update public.submissions set deleted_at = now() where id = p_id;
  update public.submission_keys set fails = 0, locked_until = null
   where submission_id = p_id;
  return true;
end;
$$;

-- 올린 본인이 공개 범위 바꾸기(수업 공개 ↔ 모두 공개). 이름과 삭제 암호가 둘 다 맞아야 합니다.
create or replace function public.set_own_visibility(
  p_id uuid, p_name text, p_password text, p_visibility text
)
returns boolean
language plpgsql security definer set search_path = public, extensions
as $$
declare
  v_sub public.submissions;
  v_key public.submission_keys;
  v_ok  boolean;
begin
  if p_visibility not in ('class', 'public') then
    raise exception '공개 범위는 수업 공개 또는 모두 공개만 고를 수 있습니다.';
  end if;

  select * into v_sub from public.submissions where id = p_id and deleted_at is null;
  if not found then
    raise exception '이미 지워졌거나 찾을 수 없는 결과물입니다.';
  end if;
  if v_sub.visibility = 'private' then
    raise exception '담당 교수가 비공개로 돌린 결과물입니다. 담당 교수에게 말씀해 주세요.';
  end if;

  select * into v_key from public.submission_keys where submission_id = p_id;
  if not found then
    raise exception '이 결과물에는 삭제 암호가 없습니다. 담당 교수에게 말씀해 주세요.';
  end if;

  if v_key.locked_until is not null and v_key.locked_until > now() then
    raise exception '여러 번 틀렸습니다. 10분쯤 뒤에 다시 시도해 주세요.';
  end if;

  v_ok := replace(lower(btrim(coalesce(p_name, ''))), ' ', '')
          = replace(lower(btrim(v_sub.author_name)), ' ', '')
      and v_key.pw_hash = crypt(coalesce(p_password, ''), v_key.pw_hash);

  if not v_ok then
    update public.submission_keys
       set fails = fails + 1,
           locked_until = case when fails + 1 >= 5
                               then now() + interval '10 minutes' end
     where submission_id = p_id;
    return false;
  end if;

  update public.submissions set visibility = p_visibility where id = p_id;
  update public.submission_keys set fails = 0, locked_until = null
   where submission_id = p_id;
  return true;
end;
$$;


grant execute on function public.is_admin()                        to anon, authenticated;
grant execute on function public.has_access(text)                  to anon, authenticated;
grant execute on function public.unlock_course(text, text)         to anon, authenticated;
grant execute on function public.delete_own_submission(uuid, text, text) to anon, authenticated;
grant execute on function public.set_own_visibility(uuid, text, text, text) to anon, authenticated;
grant execute on function public.create_submission(
  text, text, text, text, text, text, text, text, bigint, text, text) to anon, authenticated;


-- ── 4. 접근 규칙 켜기 ───────────────────────────────────────────────────────
alter table public.courses       enable row level security;
alter table public.admins        enable row level security;
alter table public.course_access enable row level security;
alter table public.submissions   enable row level security;
alter table public.submission_keys enable row level security;   -- 규칙을 두지 않음 = 아무도 직접 못 봄


-- ── 5. 접근 규칙 ────────────────────────────────────────────────────────────
-- courses 에는 일부러 읽기 규칙을 두지 않습니다.
-- 과목 정보는 사이트의 data/courses.json 에서 읽고,
-- 수업 코드 해시는 위 함수를 통해서만 확인되므로 브라우저에 절대 노출되지 않습니다.
drop policy if exists "과목은 관리자만" on public.courses;
create policy "과목은 관리자만" on public.courses
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "내 관리자 정보만" on public.admins;
create policy "내 관리자 정보만" on public.admins
  for select using (user_id = auth.uid());

drop policy if exists "내 해제 기록만" on public.course_access;
create policy "내 해제 기록만" on public.course_access
  for select using (user_id = auth.uid());

-- 제출물 읽기: 전체 공개 / 관리자 / 코드를 푼 사람의 수업 공개 / 내가 올린 것
drop policy if exists "제출물 읽기" on public.submissions;
create policy "제출물 읽기" on public.submissions
  for select using (
    public.is_admin()
    or (deleted_at is null and (
          visibility = 'public'
          or (visibility = 'class' and public.has_access(course_id))
          or (owner_id is not null and owner_id = auth.uid())
       ))
  );

-- 제출물 올리기는 정책을 두지 않습니다.
-- 아래 create_submission() 함수로만 들어올 수 있게 해서,
-- 비밀번호 없이 올라오는 제출물이 생기지 않도록 막습니다.
drop policy if exists "제출물 올리기" on public.submissions;

-- 공개 범위 바꾸기: 관리자만
drop policy if exists "제출물 수정" on public.submissions;
create policy "제출물 수정" on public.submissions
  for update using (public.is_admin()) with check (public.is_admin());

-- 삭제: 관리자 또는 올린 본인
drop policy if exists "제출물 삭제" on public.submissions;
create policy "제출물 삭제" on public.submissions
  for delete using (public.is_admin() or owner_id = auth.uid());


-- ── 5-b. 사이트 설정 (관리 화면에서 켜고 끄는 값) ───────────────────────────
-- 예) 연구 과제 사업비 금액을 공개할지 여부
create table if not exists public.site_settings (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.site_settings enable row level security;

-- 설정 값은 누구나 읽을 수 있어야 합니다(방문자 화면이 이 값을 보고 그립니다).
drop policy if exists "설정 읽기" on public.site_settings;
create policy "설정 읽기" on public.site_settings
  for select using (true);

-- 바꾸는 것은 관리자만.
drop policy if exists "설정 쓰기" on public.site_settings;
create policy "설정 쓰기" on public.site_settings
  for all using (public.is_admin()) with check (public.is_admin());


-- ── 6. 파일 저장소 ──────────────────────────────────────────────────────────
insert into storage.buckets (id, name, public, file_size_limit)
values ('submissions', 'submissions', false, 20971520)   -- 20MB
on conflict (id) do update set public = false, file_size_limit = 20971520;

-- 파일 읽기: 관리자 / 코드를 푼 사람 / 전체 공개 제출물의 파일
drop policy if exists "제출 파일 읽기" on storage.objects;
create policy "제출 파일 읽기" on storage.objects
  for select using (
    bucket_id = 'submissions' and (
      public.is_admin()
      or public.has_access((storage.foldername(name))[1])
      or exists (
        select 1 from public.submissions s
        where s.file_path = storage.objects.name and s.visibility = 'public'
      )
    )
  );

-- 파일 올리기: 그 과목 코드를 푼 사람만 (폴더 이름이 과목 id 입니다)
drop policy if exists "제출 파일 올리기" on storage.objects;
create policy "제출 파일 올리기" on storage.objects
  for insert with check (
    bucket_id = 'submissions'
    and public.has_access((storage.foldername(name))[1])
  );

-- 파일 삭제: 관리자만
drop policy if exists "제출 파일 삭제" on storage.objects;
create policy "제출 파일 삭제" on storage.objects
  for delete using (bucket_id = 'submissions' and public.is_admin());


-- ── 7. 관리자 등록 ──────────────────────────────────────────────────────────
-- Authentication → Users → "Add user" 로 교수님 계정을 먼저 만든 뒤,
-- 아래 한 줄을 실행하면 그 계정이 관리자가 됩니다. 이메일만 바꿔 주세요.
--
--   insert into public.admins (user_id, email)
--   select id, email from auth.users where email = 'park51566@jnu.ac.kr'
--   on conflict (user_id) do nothing;


-- ── 8. 과목과 수업 코드 등록 ────────────────────────────────────────────────
-- id 는 사이트의 data/courses.json 에 적은 id 와 똑같아야 합니다.
-- 코드는 4자 이상, 수업 시간에만 알려 주세요.
--
--   insert into public.courses (id, title, term, code_hash)
--   values ('ai-reading-2026-2', 'AI독서리터러시', '2026학년도 2학기', 'x')
--   on conflict (id) do update set title = excluded.title, term = excluded.term;
--   select public.set_course_code('ai-reading-2026-2', '여기에실제코드');
--
--   insert into public.courses (id, title, term, code_hash)
--   values ('metadata-2026-2', '메타데이터와아카이빙연구', '2026학년도 2학기', 'x')
--   on conflict (id) do update set title = excluded.title, term = excluded.term;
--   select public.set_course_code('metadata-2026-2', '여기에실제코드');
--
-- 학기가 끝나 제출을 닫고 싶을 때:
--   update public.courses set is_open = false where id = 'ai-reading-2026-2';


-- ============================================================================
--  9. 자료실 수강생 전용 자료와 수업 코드 보안 보강 (2026. 11. 23. 추가)
--  4-class-materials.sql 과 같은 내용입니다. 위 3번의 set_course_code, unlock_course 를
--  이 아래 판으로 바꿔 씁니다(관리자만 코드 변경, 다섯 번 틀리면 10분 잠금).
-- ============================================================================

-- ── 9-1. 수업 코드 바꾸기는 관리자만 ──────────────────────────────────────────
-- 사이트(브라우저)에서 부르면 PostgREST 의 authenticator 로 접속하므로 관리자인지 봅니다.
-- SQL Editor 에서 직접 실행할 때는 postgres 로 접속하므로 지금처럼 그대로 됩니다.
create or replace function public.set_course_code(p_course_id text, p_code text)
returns void
language plpgsql security definer set search_path = public, extensions
as $$
begin
  if session_user = 'authenticator' and not public.is_admin() then
    raise exception '관리자만 코드를 바꿀 수 있습니다.';
  end if;
  if length(coalesce(btrim(p_code), '')) < 4 then
    raise exception '코드는 4자 이상으로 정해 주세요.';
  end if;
  update public.courses
     set code_hash = crypt(btrim(p_code), gen_salt('bf'))
   where id = p_course_id;
  if not found then
    raise exception '그런 과목이나 묶음이 없습니다: %', p_course_id;
  end if;
end;
$$;

revoke execute on function public.set_course_code(text, text) from public, anon;
grant  execute on function public.set_course_code(text, text) to authenticated;


-- ── 9-2. 수업 코드를 여러 번 틀리면 잠시 막기 ─────────────────────────────────
-- 접근 규칙을 두지 않은 표라 브라우저에서는 볼 수 없고, 아래 함수만 다룹니다.
create table if not exists public.unlock_attempts (
  user_id      uuid not null references auth.users(id) on delete cascade,
  course_id    text not null,
  fails        smallint not null default 0,
  locked_until timestamptz,
  primary key (user_id, course_id)
);
alter table public.unlock_attempts enable row level security;

create or replace function public.unlock_course(p_course_id text, p_code text)
returns boolean
language plpgsql security definer set search_path = public, extensions
as $$
declare
  v_ok    boolean;
  v_until timestamptz;
begin
  if auth.uid() is null then
    raise exception '접속 세션이 없습니다. 페이지를 새로 고친 뒤 다시 시도해 주세요.';
  end if;

  select locked_until into v_until
    from public.unlock_attempts
   where user_id = auth.uid() and course_id = p_course_id;
  if v_until is not null and v_until > now() then
    raise exception '코드를 여러 번 틀렸습니다. 10분쯤 뒤에 다시 넣어 주세요.';
  end if;

  select (c.code_hash = crypt(btrim(coalesce(p_code, '')), c.code_hash))
    into v_ok
    from public.courses c
   where c.id = p_course_id and c.is_open;

  if coalesce(v_ok, false) then
    insert into public.course_access (user_id, course_id)
    values (auth.uid(), p_course_id)
    on conflict do nothing;
    delete from public.unlock_attempts
     where user_id = auth.uid() and course_id = p_course_id;
    return true;
  end if;

  insert into public.unlock_attempts as ua (user_id, course_id, fails)
  values (auth.uid(), p_course_id, 1)
  on conflict (user_id, course_id) do update
     set fails = ua.fails + 1,
         locked_until = case when ua.fails + 1 >= 5
                             then now() + interval '10 minutes' end;
  return false;
end;
$$;

grant execute on function public.unlock_course(text, text) to anon, authenticated;


-- ── 9-3. 수강생 전용 자료 표 ──────────────────────────────────────────────────
create table if not exists public.class_materials (
  id         uuid primary key default gen_random_uuid(),
  course_id  text not null references public.courses(id) on delete cascade,
  title      text not null check (length(title) between 1 and 200),
  summary    text check (summary is null or length(summary) <= 1000),
  file_path  text,
  file_name  text,
  file_size  bigint,
  link_url   text check (link_url is null or link_url ~* '^https?://'),
  created_at timestamptz not null default now(),
  constraint material_has_content check (file_path is not null or link_url is not null)
);

create index if not exists class_materials_course_idx
  on public.class_materials (course_id, created_at desc);

alter table public.class_materials enable row level security;

-- 줄 전체(파일 위치와 링크 포함)는 관리자와 코드를 푼 사람만 읽습니다.
drop policy if exists "전용 자료 읽기" on public.class_materials;
create policy "전용 자료 읽기" on public.class_materials
  for select using (public.is_admin() or public.has_access(course_id));

-- 올리기, 고치기, 지우기는 관리자만.
drop policy if exists "전용 자료 관리" on public.class_materials;
create policy "전용 자료 관리" on public.class_materials
  for all using (public.is_admin()) with check (public.is_admin());

-- 자료실 목록용: 누구나 제목과 소개, 묶음 이름을 봅니다(파일 위치와 링크는 빼고).
-- unlocked 는 지금 접속한 사람이 이 묶음을 열 수 있는지입니다.
-- 닫힌 묶음(is_open = false)의 자료는 이미 코드를 푼 사람에게만 보입니다.
create or replace function public.list_class_materials()
returns table (
  id           uuid,
  course_id    text,
  course_title text,
  course_term  text,
  title        text,
  summary      text,
  kind         text,
  file_name    text,
  file_size    bigint,
  created_at   timestamptz,
  unlocked     boolean
)
language sql stable security definer set search_path = public
as $$
  select m.id, m.course_id, c.title, c.term, m.title, m.summary,
         case when m.file_path is not null then 'file' else 'link' end,
         m.file_name, m.file_size, m.created_at,
         (public.is_admin() or public.has_access(m.course_id))
    from public.class_materials m
    join public.courses c on c.id = m.course_id
   where c.is_open or public.is_admin() or public.has_access(m.course_id)
   order by c.title, m.created_at desc;
$$;

grant execute on function public.list_class_materials() to anon, authenticated;


-- ── 9-4. 비공개 파일 보관함 ───────────────────────────────────────────────────
-- 무료 요금제의 파일 한 개 상한이 50MB 라서 그에 맞춥니다.
insert into storage.buckets (id, name, public, file_size_limit)
values ('class-materials', 'class-materials', false, 52428800)
on conflict (id) do update set public = false, file_size_limit = 52428800;

-- 파일 읽기: 관리자 / 그 묶음 코드를 푼 사람 (폴더 이름이 묶음 id 입니다)
drop policy if exists "전용 자료 파일 읽기" on storage.objects;
create policy "전용 자료 파일 읽기" on storage.objects
  for select using (
    bucket_id = 'class-materials' and (
      public.is_admin()
      or public.has_access((storage.foldername(name))[1])
    )
  );

-- 파일 올리기, 고치기, 지우기: 관리자만
drop policy if exists "전용 자료 파일 올리기" on storage.objects;
create policy "전용 자료 파일 올리기" on storage.objects
  for insert with check (bucket_id = 'class-materials' and public.is_admin());

drop policy if exists "전용 자료 파일 고치기" on storage.objects;
create policy "전용 자료 파일 고치기" on storage.objects
  for update using (bucket_id = 'class-materials' and public.is_admin());

drop policy if exists "전용 자료 파일 지우기" on storage.objects;
create policy "전용 자료 파일 지우기" on storage.objects
  for delete using (bucket_id = 'class-materials' and public.is_admin());

-- ============================================================================
--  10. 결과물 동료평가(10점 척도)와 개인 코드 (2026. 11. 30. 추가)
--  5-peer-review.sql 과 같은 내용입니다. 명단을 넣은 과목만 개인 코드로 올리고 평가합니다.
-- ============================================================================

-- ── 10-1. 과목에 평가 설정 ──────────────────────────────────────────────────────
alter table public.courses add column if not exists rating_open boolean not null default false;
alter table public.courses add column if not exists rating_criteria text[] not null
  default array['내용', '창의성', '완성도', '활용가능성'];


-- ── 10-2. 수강생 명단과 개인 코드 ──────────────────────────────────────────────
-- 개인 코드는 관리자만 봅니다(나눠 줄 수 있게 원문으로 둡니다). 학생 화면에는 나오지 않습니다.
create table if not exists public.course_students (
  id         uuid primary key default gen_random_uuid(),
  course_id  text not null references public.courses(id) on delete cascade,
  name       text not null check (length(btrim(name)) between 1 and 60),
  student_no text not null check (length(btrim(student_no)) between 1 and 30),
  code       text not null check (code ~ '^[A-Z2-9]{6}$'),
  created_at timestamptz not null default now(),
  unique (course_id, student_no),
  unique (course_id, code)
);
alter table public.course_students enable row level security;

drop policy if exists "명단은 관리자만" on public.course_students;
create policy "명단은 관리자만" on public.course_students
  for all using (public.is_admin()) with check (public.is_admin());

-- 이 브라우저(익명 계정)가 명단의 누구인지. 아래 함수만 다룹니다.
create table if not exists public.student_links (
  user_id    uuid not null references auth.users(id) on delete cascade,
  course_id  text not null references public.courses(id) on delete cascade,
  student_id uuid not null references public.course_students(id) on delete cascade,
  linked_at  timestamptz not null default now(),
  primary key (user_id, course_id)
);
alter table public.student_links enable row level security;   -- 규칙 없음 = 직접 못 봄

-- 결과물을 올린 사람(명단)
alter table public.submissions
  add column if not exists student_id uuid references public.course_students(id) on delete set null;
create index if not exists submissions_student_idx on public.submissions (student_id);


-- ── 10-3. 평가 점수 ────────────────────────────────────────────────────────────
create table if not exists public.peer_ratings (
  submission_id uuid not null references public.submissions(id) on delete cascade,
  rater_id      uuid not null references public.course_students(id) on delete cascade,
  scores        smallint[] not null,
  comment       text check (comment is null or length(comment) <= 500),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  primary key (submission_id, rater_id)
);
alter table public.peer_ratings enable row level security;

-- 점수는 관리자만 읽고 지웁니다. 넣고 고치는 것은 rate_submission() 으로만.
drop policy if exists "평가 읽기는 관리자만" on public.peer_ratings;
create policy "평가 읽기는 관리자만" on public.peer_ratings
  for select using (public.is_admin());
drop policy if exists "평가 지우기는 관리자만" on public.peer_ratings;
create policy "평가 지우기는 관리자만" on public.peer_ratings
  for delete using (public.is_admin());


-- ── 10-4. 도우미 ───────────────────────────────────────────────────────────────
-- 이름은 띄어쓰기와 대소문자를 무시하고 견줍니다.
create or replace function public.norm_name(p text)
returns text language sql immutable
as $$ select replace(lower(btrim(coalesce(p, ''))), ' ', '') $$;

-- 헷갈리는 글자(0, O, 1, I)를 뺀 6자리 개인 코드
create or replace function public.new_student_code()
returns text language plpgsql volatile set search_path = public, extensions
as $$
declare
  v_abc text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   -- 32자
  v_raw bytea := gen_random_bytes(6);
  v_out text := '';
begin
  for i in 0..5 loop
    v_out := v_out || substr(v_abc, (get_byte(v_raw, i) % 32) + 1, 1);
  end loop;
  return v_out;
end;
$$;
revoke execute on function public.new_student_code() from public, anon, authenticated;

-- 사이트에서 부르면 관리자인지 봅니다. SQL Editor(postgres)에서는 그대로 됩니다.
create or replace function public.assert_admin()
returns void language plpgsql stable security definer set search_path = public
as $$
begin
  if session_user = 'authenticator' and not public.is_admin() then
    raise exception '관리자만 할 수 있습니다.';
  end if;
end;
$$;


-- ── 10-5. 학생이 쓰는 함수 ─────────────────────────────────────────────────────

-- 이 과목에 명단이 있는지, 평가가 열려 있는지, 평가 항목은 무엇인지
create or replace function public.review_info(p_course_id text)
returns json
language sql stable security definer set search_path = public
as $$
  select json_build_object(
    'has_roster',  exists (select 1 from public.course_students s where s.course_id = c.id),
    'rating_open', c.rating_open,
    'criteria',    c.rating_criteria)
    from public.courses c
   where c.id = p_course_id;
$$;

-- 개인 코드 확인 → 맞으면 이 브라우저를 그 학생과 잇고, 수업 공개 결과물도 볼 수 있게 합니다.
-- 맞으면 {id, name, student_no}, 틀리면 null. 다섯 번 틀리면 10분 잠금.
create or replace function public.unlock_student(p_course_id text, p_code text)
returns json
language plpgsql security definer set search_path = public
as $$
declare
  v_key   text := 'student:' || coalesce(p_course_id, '');
  v_until timestamptz;
  v_stu   public.course_students;
begin
  if auth.uid() is null then
    raise exception '접속 세션이 없습니다. 페이지를 새로 고친 뒤 다시 시도해 주세요.';
  end if;

  select locked_until into v_until
    from public.unlock_attempts
   where user_id = auth.uid() and course_id = v_key;
  if v_until is not null and v_until > now() then
    raise exception '코드를 여러 번 틀렸습니다. 10분쯤 뒤에 다시 넣어 주세요.';
  end if;

  select s.* into v_stu
    from public.course_students s
    join public.courses c on c.id = s.course_id
   where s.course_id = p_course_id
     and s.code = upper(regexp_replace(coalesce(p_code, ''), '[\s-]', '', 'g'))
     and (c.is_open or c.rating_open);

  if not found then
    insert into public.unlock_attempts as ua (user_id, course_id, fails)
    values (auth.uid(), v_key, 1)
    on conflict (user_id, course_id) do update
       set fails = ua.fails + 1,
           locked_until = case when ua.fails + 1 >= 5
                               then now() + interval '10 minutes' end;
    return null;
  end if;

  insert into public.course_access (user_id, course_id)
  values (auth.uid(), p_course_id)
  on conflict do nothing;

  insert into public.student_links (user_id, course_id, student_id)
  values (auth.uid(), p_course_id, v_stu.id)
  on conflict (user_id, course_id) do update
     set student_id = excluded.student_id, linked_at = now();

  delete from public.unlock_attempts where user_id = auth.uid() and course_id = v_key;

  return json_build_object('id', v_stu.id, 'name', v_stu.name, 'student_no', v_stu.student_no);
end;
$$;

-- 이 브라우저가 이 과목에서 누구로 확인되어 있는지 (없으면 null)
create or replace function public.my_student(p_course_id text)
returns json
language sql stable security definer set search_path = public
as $$
  select json_build_object('id', s.id, 'name', s.name, 'student_no', s.student_no)
    from public.student_links l
    join public.course_students s on s.id = l.student_id
   where l.user_id = auth.uid() and l.course_id = p_course_id;
$$;

-- 평가하기(고치기). 자기 결과물, 지운·비공개 결과물, 닫힌 평가는 거절합니다.
create or replace function public.rate_submission(
  p_submission_id uuid, p_scores int[], p_comment text
)
returns boolean
language plpgsql security definer set search_path = public
as $$
declare
  v_sub    public.submissions;
  v_course public.courses;
  v_rater  public.course_students;
begin
  if auth.uid() is null then
    raise exception '접속 세션이 없습니다. 페이지를 새로 고친 뒤 다시 시도해 주세요.';
  end if;

  select * into v_sub from public.submissions
   where id = p_submission_id and deleted_at is null and visibility <> 'private';
  if not found then
    raise exception '평가할 수 없는 결과물입니다(지워졌거나 비공개).';
  end if;

  select * into v_course from public.courses where id = v_sub.course_id;
  if not v_course.rating_open then
    raise exception '지금은 평가 기간이 아닙니다.';
  end if;

  select s.* into v_rater
    from public.student_links l
    join public.course_students s on s.id = l.student_id
   where l.user_id = auth.uid() and l.course_id = v_sub.course_id;
  if not found then
    raise exception '개인 코드를 먼저 넣어 주세요.';
  end if;

  -- 본인 결과물 막기: 명단으로 이어진 결과물은 학생 id로, 이 브라우저가 올린 것도 막고,
  -- 명단 전에 올린 예전 결과물은 학번·이름으로 견줍니다.
  if v_sub.student_id = v_rater.id
     or v_sub.owner_id = auth.uid()
     or (v_sub.student_id is null and (
           (v_sub.student_no is not null and btrim(v_sub.student_no) = btrim(v_rater.student_no))
           or public.norm_name(v_sub.author_name) = public.norm_name(v_rater.name)))
  then
    raise exception '자기 결과물은 평가할 수 없습니다.';
  end if;

  if p_scores is null
     or cardinality(p_scores) <> cardinality(v_course.rating_criteria)
     or exists (select 1 from unnest(p_scores) x where x is null or x < 1 or x > 10)
  then
    raise exception '모든 항목에 1점부터 10점까지 점수를 매겨 주세요.';
  end if;

  if length(coalesce(p_comment, '')) > 500 then
    raise exception '의견은 500자 이내로 적어 주세요.';
  end if;

  insert into public.peer_ratings as r (submission_id, rater_id, scores, comment)
  values (p_submission_id, v_rater.id, p_scores::smallint[], nullif(btrim(coalesce(p_comment, '')), ''))
  on conflict (submission_id, rater_id) do update
     set scores = excluded.scores, comment = excluded.comment, updated_at = now();

  return true;
end;
$$;

-- 내가 이 과목에서 매긴 점수들 (다른 사람이 매긴 점수는 볼 수 없습니다)
create or replace function public.my_ratings(p_course_id text)
returns table (submission_id uuid, scores smallint[], comment text, updated_at timestamptz)
language sql stable security definer set search_path = public
as $$
  select r.submission_id, r.scores, r.comment, r.updated_at
    from public.peer_ratings r
    join public.submissions sub on sub.id = r.submission_id
    join public.student_links l on l.student_id = r.rater_id
   where l.user_id = auth.uid() and l.course_id = p_course_id and sub.course_id = p_course_id;
$$;


-- ── 10-6. 결과물을 올릴 때 명단의 학생으로 기록 ────────────────────────────────
-- 명단이 있는 과목은 개인 코드로 확인한 브라우저만 올릴 수 있고,
-- 이름·학번은 학생이 적은 것이 아니라 명단 그대로 남습니다.
create or replace function public.attach_student()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_stu public.course_students;
begin
  if not exists (select 1 from public.course_students where course_id = new.course_id) then
    return new;
  end if;

  select s.* into v_stu
    from public.student_links l
    join public.course_students s on s.id = l.student_id
   where l.user_id = auth.uid() and l.course_id = new.course_id;

  if found then
    new.student_id := v_stu.id;
    new.author_name := v_stu.name;
    new.student_no := v_stu.student_no;
  elsif session_user = 'authenticator' and not public.is_admin() then
    raise exception '개인 코드를 먼저 확인해 주세요. 이 과목은 수업 시간에 받은 개인 코드를 넣어야 올릴 수 있습니다.';
  end if;
  return new;
end;
$$;

drop trigger if exists submissions_attach_student on public.submissions;
create trigger submissions_attach_student
  before insert on public.submissions
  for each row execute function public.attach_student();


-- ── 10-7. 관리자 함수 ──────────────────────────────────────────────────────────

-- 명단 넣기. p_rows 예: [{"name":"김전남","student_no":"2026123456"}, ...]
-- 이미 있는 학번은 이름만 고치고 코드는 그대로 둡니다. 넣거나 고친 사람 수를 돌려줍니다.
create or replace function public.admin_add_students(p_course_id text, p_rows jsonb)
returns integer
language plpgsql security definer set search_path = public
as $$
declare
  v_row   jsonb;
  v_name  text;
  v_no    text;
  v_n     integer := 0;
  v_try   integer;
begin
  perform public.assert_admin();
  if not exists (select 1 from public.courses where id = p_course_id) then
    raise exception '그런 과목이 없습니다: %', p_course_id;
  end if;

  for v_row in select * from jsonb_array_elements(coalesce(p_rows, '[]'::jsonb)) loop
    v_name := btrim(coalesce(v_row->>'name', ''));
    v_no := btrim(coalesce(v_row->>'student_no', ''));
    if v_name = '' or v_no = '' then
      raise exception '이름과 학번이 모두 있어야 합니다: %', v_row::text;
    end if;

    if exists (select 1 from public.course_students where course_id = p_course_id and student_no = v_no) then
      update public.course_students set name = v_name
       where course_id = p_course_id and student_no = v_no;
    else
      v_try := 0;
      loop
        begin
          insert into public.course_students (course_id, name, student_no, code)
          values (p_course_id, v_name, v_no, public.new_student_code());
          exit;
        exception when unique_violation then
          v_try := v_try + 1;          -- 코드가 우연히 겹치면 새로 뽑습니다
          if v_try > 20 then raise; end if;
        end;
      end loop;
    end if;
    v_n := v_n + 1;
  end loop;
  return v_n;
end;
$$;

-- 한 학생의 개인 코드를 새로 뽑습니다(잃어버렸을 때). 이 학생과 이어진 브라우저도 끊습니다.
create or replace function public.admin_reset_student_code(p_student_id uuid)
returns text
language plpgsql security definer set search_path = public
as $$
declare
  v_code text;
begin
  perform public.assert_admin();
  for i in 1..20 loop
    begin
      v_code := public.new_student_code();
      update public.course_students set code = v_code where id = p_student_id;
      if not found then raise exception '그런 학생이 없습니다.'; end if;
      delete from public.student_links where student_id = p_student_id;
      return v_code;
    exception when unique_violation then
      null;                            -- 겹치면 다시
    end;
  end loop;
  raise exception '코드를 만들지 못했습니다. 다시 시도해 주세요.';
end;
$$;


-- ── 10-8. 권한 ─────────────────────────────────────────────────────────────────
grant execute on function public.review_info(text)                 to anon, authenticated;
grant execute on function public.unlock_student(text, text)        to anon, authenticated;
grant execute on function public.my_student(text)                  to anon, authenticated;
grant execute on function public.rate_submission(uuid, int[], text) to anon, authenticated;
grant execute on function public.my_ratings(text)                  to anon, authenticated;

revoke execute on function public.admin_add_students(text, jsonb)     from public, anon;
revoke execute on function public.admin_reset_student_code(uuid)      from public, anon;
revoke execute on function public.assert_admin()                      from public, anon;
grant  execute on function public.admin_add_students(text, jsonb)     to authenticated;
grant  execute on function public.admin_reset_student_code(uuid)      to authenticated;
grant  execute on function public.assert_admin()                      to authenticated;

-- ============================================================================
--  11. 결과물에 실연 꾸러미(zip) 덧붙이기 (2026. 12. 2. 추가)
--  6-submission-pack.sql 과 같은 내용입니다. 위 6번의 파일 읽기 규칙과 20MB 상한을 바꿉니다.
-- ============================================================================

-- ── 11-1. 꾸러미 칸 ────────────────────────────────────────────────────────────
alter table public.submissions add column if not exists pack_path text;
alter table public.submissions add column if not exists pack_name text;
alter table public.submissions add column if not exists pack_size bigint;
alter table public.submissions add column if not exists pack_at   timestamptz;


-- ── 11-2. 올린 본인 확인 (이름 + 삭제 암호) ─────────────────────────────────────
-- 맞으면 true, 틀리면 false(틀린 횟수를 셉니다). 잠겨 있거나 없는 결과물이면 오류.
-- 사이트에서 직접 부르지 않고 아래 두 함수만 씁니다.
create or replace function public.check_own_key(p_id uuid, p_name text, p_password text)
returns boolean
language plpgsql security definer set search_path = public, extensions
as $$
declare
  v_sub public.submissions;
  v_key public.submission_keys;
begin
  select * into v_sub from public.submissions where id = p_id and deleted_at is null;
  if not found then
    raise exception '이미 지워졌거나 찾을 수 없는 결과물입니다.';
  end if;
  if v_sub.visibility = 'private' then
    raise exception '담당 교수가 비공개로 돌린 결과물입니다. 담당 교수에게 말씀해 주세요.';
  end if;

  select * into v_key from public.submission_keys where submission_id = p_id;
  if not found then
    raise exception '이 결과물에는 삭제 암호가 없습니다. 담당 교수에게 말씀해 주세요.';
  end if;
  if v_key.locked_until is not null and v_key.locked_until > now() then
    raise exception '여러 번 틀렸습니다. 10분쯤 뒤에 다시 시도해 주세요.';
  end if;

  if replace(lower(btrim(coalesce(p_name, ''))), ' ', '')
       = replace(lower(btrim(v_sub.author_name)), ' ', '')
     and v_key.pw_hash = crypt(coalesce(p_password, ''), v_key.pw_hash)
  then
    update public.submission_keys set fails = 0, locked_until = null where submission_id = p_id;
    return true;
  end if;

  update public.submission_keys
     set fails = fails + 1,
         locked_until = case when fails + 1 >= 5 then now() + interval '10 minutes' end
   where submission_id = p_id;
  return false;
end;
$$;
revoke execute on function public.check_own_key(uuid, text, text) from public, anon, authenticated;

-- 파일을 올리기 전에 먼저 본인인지 봅니다(틀린 사람의 파일이 저장소에 남지 않게).
create or replace function public.verify_own_submission(p_id uuid, p_name text, p_password text)
returns boolean
language sql security definer set search_path = public
as $$ select public.check_own_key(p_id, p_name, p_password) $$;

-- 올린 꾸러미를 결과물에 붙입니다. 파일은 그 과목 폴더에 있는 zip 이어야 합니다.
create or replace function public.attach_own_pack(
  p_id uuid, p_name text, p_password text,
  p_path text, p_file_name text, p_size bigint
)
returns boolean
language plpgsql security definer set search_path = public, extensions
as $$
declare
  v_sub public.submissions;
begin
  if not public.check_own_key(p_id, p_name, p_password) then
    return false;
  end if;
  select * into v_sub from public.submissions where id = p_id;

  if p_path is null
     or p_path not like v_sub.course_id || '/pack-%'
     or lower(p_path) not like '%.zip'
     or lower(coalesce(p_file_name, '')) not like '%.zip'
  then
    raise exception '꾸러미는 zip 파일 하나로 올려 주세요.';
  end if;
  if not exists (select 1 from storage.objects o
                  where o.bucket_id = 'submissions' and o.name = p_path) then
    raise exception '올린 파일을 찾지 못했습니다. 다시 올려 주세요.';
  end if;
  if exists (select 1 from public.submissions s
              where s.id <> p_id and (s.pack_path = p_path or s.file_path = p_path)) then
    raise exception '다른 결과물에 쓰인 파일입니다.';
  end if;

  update public.submissions
     set pack_path = p_path,
         pack_name = left(btrim(p_file_name), 200),
         pack_size = p_size,
         pack_at   = now()
   where id = p_id;
  return true;
end;
$$;

grant execute on function public.verify_own_submission(uuid, text, text) to anon, authenticated;
grant execute on function public.attach_own_pack(uuid, text, text, text, text, bigint) to anon, authenticated;


-- ── 11-3. 파일 읽기 규칙: 모두 공개 결과물의 꾸러미도 누구나 받게 ──────────────
drop policy if exists "제출 파일 읽기" on storage.objects;
create policy "제출 파일 읽기" on storage.objects
  for select using (
    bucket_id = 'submissions' and (
      public.is_admin()
      or public.has_access((storage.foldername(name))[1])
      or exists (
        select 1 from public.submissions s
        where (s.file_path = storage.objects.name or s.pack_path = storage.objects.name)
          and s.visibility = 'public' and s.deleted_at is null
      )
    )
  );


-- ── 11-4. 한 파일 상한 50MB ────────────────────────────────────────────────────
update storage.buckets set file_size_limit = 52428800 where id = 'submissions';


-- ============================================================================
--  12. 수업 자료 페이지의 '이해가 안 돼요' 의견 (2026. 12. 6. 추가)
--  7-page-feedback.sql 과 같은 내용입니다. 의견은 관리자만 읽습니다.
-- ============================================================================

create table if not exists public.page_feedback (
  id            uuid primary key default gen_random_uuid(),
  page          text not null check (page ~ '^[a-z0-9/_.-]{1,120}$'),        -- 어느 페이지인지 (주소의 일부)
  section       text check (section is null or length(section) <= 80),     -- 절 id
  section_title text check (section_title is null or length(section_title) <= 200),
  question      text not null check (length(btrim(question)) between 2 and 1500),  -- 무엇이 이해가 안 되는지
  understood    text check (understood is null or length(understood) <= 1500),   -- 나는 이렇게 이해했다(선택)
  name          text check (name is null or length(name) <= 40),            -- 이름(선택)
  status        text not null default 'new' check (status in ('new', 'answered', 'reflected', 'hold')),
  memo          text check (memo is null or length(memo) <= 2000),          -- 교수 메모
  owner_id      uuid default auth.uid(),
  created_at    timestamptz not null default now()
);
create index if not exists page_feedback_page_idx on public.page_feedback (page, created_at desc);
alter table public.page_feedback enable row level security;

-- 읽기, 고치기, 지우기는 관리자만. 넣기는 아래 함수로만.
drop policy if exists "의견은 관리자만" on public.page_feedback;
create policy "의견은 관리자만" on public.page_feedback
  for all using (public.is_admin()) with check (public.is_admin());

create or replace function public.submit_page_feedback(
  p_page text, p_section text, p_section_title text,
  p_question text, p_understood text, p_name text
)
returns boolean
language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception '접속 세션이 없습니다. 페이지를 새로 고친 뒤 다시 시도해 주세요.';
  end if;
  if length(btrim(coalesce(p_question, ''))) < 2 then
    raise exception '무엇이 이해가 안 되는지 적어 주세요.';
  end if;
  if (select count(*) from public.page_feedback
       where owner_id = auth.uid() and created_at > now() - interval '1 hour') >= 20 then
    raise exception '한 시간에 20건까지 보낼 수 있습니다. 잠시 뒤에 다시 보내 주세요.';
  end if;

  insert into public.page_feedback (page, section, section_title, question, understood, name, owner_id)
  values (
    left(btrim(p_page), 120),
    nullif(left(btrim(coalesce(p_section, '')), 80), ''),
    nullif(left(btrim(coalesce(p_section_title, '')), 200), ''),
    left(btrim(p_question), 1500),
    nullif(left(btrim(coalesce(p_understood, '')), 1500), ''),
    nullif(left(btrim(coalesce(p_name, '')), 40), ''),
    auth.uid()
  );
  return true;
end;
$$;
grant execute on function public.submit_page_feedback(text, text, text, text, text, text) to anon, authenticated;
