-- ============================================================================
--  6단계 — 이미 올린 결과물에 '실연 꾸러미(zip)' 덧붙이기
--  ---------------------------------------------------------------------------
--  Supabase → SQL Editor 에 이 파일을 통째로 붙여 넣고 Run 을 누르세요.
--  여러 번 실행해도 안전합니다. (schema.sql 맨 아래에도 같은 내용이 들어 있습니다.)
--
--  이 파일이 하는 일
--   1) 결과물마다 꾸러미 파일 하나(zip)를 덧붙일 칸을 만듭니다. 링크로 올린 결과물도 됩니다.
--   2) 덧붙이기와 바꾸기는 올린 본인만 합니다. 올릴 때 적은 이름과 삭제 암호가 맞아야 하고,
--      다섯 번 틀리면 10분 동안 막힙니다(지우기와 같은 규칙).
--   3) 꾸러미를 받을 수 있는 사람은 그 결과물을 볼 수 있는 사람과 같습니다.
--      수업 공개 → 수업 코드(개인 코드)를 넣은 사람, 모두 공개 → 누구나, 그리고 관리자.
--   4) 결과물 파일 저장소의 한 파일 상한을 20MB 에서 50MB 로 올립니다(무료 요금제 상한).
--      결과물 파일과 꾸러미 모두 50MB 까지 받습니다(사이트 config.js 의 maxFileMB, packMaxMB).
-- ============================================================================


-- ── 1. 꾸러미 칸 ────────────────────────────────────────────────────────────
alter table public.submissions add column if not exists pack_path text;
alter table public.submissions add column if not exists pack_name text;
alter table public.submissions add column if not exists pack_size bigint;
alter table public.submissions add column if not exists pack_at   timestamptz;


-- ── 2. 올린 본인 확인 (이름 + 삭제 암호) ─────────────────────────────────────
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


-- ── 3. 파일 읽기 규칙: 모두 공개 결과물의 꾸러미도 누구나 받게 ──────────────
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


-- ── 4. 한 파일 상한 50MB ────────────────────────────────────────────────────
update storage.buckets set file_size_limit = 52428800 where id = 'submissions';


-- ── 5. 확인 ─────────────────────────────────────────────────────────────────
-- 실행 결과 아래에 표가 하나 나오면 성공입니다.
select
  (select count(*) from information_schema.columns
    where table_schema = 'public' and table_name = 'submissions' and column_name = 'pack_path') = 1 as "꾸러미 칸",
  to_regprocedure('public.attach_own_pack(uuid, text, text, text, text, bigint)') is not null as "덧붙이기 함수",
  (select file_size_limit from storage.buckets where id = 'submissions') = 52428800 as "50MB";
