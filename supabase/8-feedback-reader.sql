-- ============================================================================
--  8단계 — Claude가 '이해가 안 돼요' 의견을 읽기만 하는 열쇠
--  ---------------------------------------------------------------------------
--  Supabase → SQL Editor 에 이 파일을 통째로 붙여 넣고 Run 을 누르세요.
--  맨 아래 결과 칸에 'fbr_' 로 시작하는 열쇠가 한 번 나옵니다. 이 열쇠는
--  Claude 세션이 띄우는 '보안 입력 칸'에만 붙여 넣으세요(대화창, 메일, 문서에 적지 마세요).
--
--  이 열쇠로 할 수 있는 일: 의견의 페이지·절·질문·이해한 내용·상태·시각을 읽기.
--  할 수 없는 일: 학생 이름 읽기, 의견 고치기·지우기, 다른 표 읽기.
--  다시 실행하면 새 열쇠가 나오고 예전 열쇠는 더 이상 쓸 수 없습니다(잃어버렸을 때).
--  그만 쓰려면:  delete from public.feedback_reader_keys;
-- ============================================================================

create table if not exists public.feedback_reader_keys (
  id         uuid primary key default gen_random_uuid(),
  key_hash   text not null,
  created_at timestamptz not null default now()
);
alter table public.feedback_reader_keys enable row level security;   -- 규칙 없음 = 아무도 직접 못 봄

-- 새 열쇠 만들기 (SQL Editor 에서만. 사이트 방문자는 부를 수 없음)
create or replace function public.new_feedback_reader_key()
returns text
language plpgsql security definer set search_path = public, extensions
as $$
declare
  v_key text := 'fbr_' || encode(gen_random_bytes(24), 'hex');
begin
  if session_user = 'authenticator' then
    raise exception 'SQL Editor 에서만 만들 수 있습니다.';
  end if;
  delete from public.feedback_reader_keys;
  insert into public.feedback_reader_keys (key_hash) values (crypt(v_key, gen_salt('bf')));
  return v_key;
end;
$$;
revoke execute on function public.new_feedback_reader_key() from public, anon, authenticated;

-- 열쇠(요청 머리 x-feedback-key)가 맞으면 의견을 이름 없이 돌려줍니다.
create or replace function public.read_feedback_for_reader(p_status text default null)
returns table (
  id uuid, created_at timestamptz, page text, section text, section_title text,
  question text, understood text, status text
)
language plpgsql stable security definer set search_path = public, extensions
as $$
declare
  v_key text := nullif(current_setting('request.headers', true), '')::json ->> 'x-feedback-key';
begin
  if v_key is null or not exists (
       select 1 from public.feedback_reader_keys k where k.key_hash = crypt(v_key, k.key_hash)) then
    raise exception '열쇠가 맞지 않습니다.';
  end if;
  return query
    select f.id, f.created_at, f.page, f.section, f.section_title, f.question, f.understood, f.status
      from public.page_feedback f
     where p_status is null or f.status = p_status
     order by f.created_at;
end;
$$;
grant execute on function public.read_feedback_for_reader(text) to anon, authenticated;

-- 새 열쇠 (이 칸의 글자를 복사해 보안 입력 칸에 붙여 넣습니다)
select public.new_feedback_reader_key() as "Claude 읽기 열쇠 (보안 입력 칸에만 붙여 넣기)";
