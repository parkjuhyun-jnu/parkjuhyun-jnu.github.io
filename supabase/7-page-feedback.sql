-- ============================================================================
--  7단계 — 수업 자료 페이지의 '이해가 안 돼요' 의견 받기
--  ---------------------------------------------------------------------------
--  Supabase → SQL Editor 에 이 파일을 통째로 붙여 넣고 Run 을 누르세요.
--  여러 번 실행해도 안전합니다. (schema.sql 맨 아래에도 같은 내용이 들어 있습니다.)
--
--  이 파일이 하는 일
--   1) 학생이 과제 안내 같은 페이지의 절마다 '이해가 안 돼요'를 눌러 남긴 의견을 저장합니다.
--   2) 의견은 관리자(교수)만 읽고, 상태(새 의견·답함·반영함·보류)를 바꾸고, 지웁니다.
--      학생 화면에는 아무 의견도 보이지 않습니다. 답은 교수가 고른 것만 페이지에 직접 싣습니다.
--   3) 한 브라우저에서 한 시간에 20건까지만 받습니다(장난 글 막기).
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

-- 확인: 실행 결과 아래에 표가 하나 나오면 성공입니다.
select
  to_regclass('public.page_feedback') is not null as "의견 표",
  to_regprocedure('public.submit_page_feedback(text, text, text, text, text, text)') is not null as "의견 보내기 함수";
