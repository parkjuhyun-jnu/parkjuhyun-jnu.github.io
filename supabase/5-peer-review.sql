-- ============================================================================
--  5단계 — 결과물 동료평가(10점 척도)와 개인 코드
--  ---------------------------------------------------------------------------
--  Supabase → SQL Editor 에 이 파일을 통째로 붙여 넣고 Run 을 누르세요.
--  여러 번 실행해도 안전합니다. (schema.sql 맨 아래에도 같은 내용이 들어 있습니다.)
--  4-class-materials.sql 을 먼저 실행해 두어야 합니다(unlock_attempts 표를 씁니다).
--
--  이 파일이 하는 일
--   1) 과목마다 수강생 명단(이름·학번)과 학생별 개인 코드(6자리)를 둡니다.
--      명단이 있는 과목은 결과물을 올릴 때 수업 코드 대신 개인 코드를 넣고,
--      올린 사람이 명단의 누구인지 서버가 기록합니다(이름·학번도 명단 그대로).
--   2) 수강생이 서로의 결과물을 여러 항목(기본: 내용·창의성·완성도·활용가능성)
--      각 1~10점으로 평가합니다. 평가는 개인 코드로 확인한 사람만 하고,
--      자기 결과물은 서버가 거절합니다. 한 사람이 한 결과물에 한 번만(고치기는 가능).
--   3) 점수는 관리자(교수)만 봅니다. 학생은 자기가 매긴 점수만 봅니다.
--   4) 평가는 관리자가 과목별로 열고 닫습니다(처음에는 닫혀 있음).
-- ============================================================================


-- ── 1. 과목에 평가 설정 ──────────────────────────────────────────────────────
alter table public.courses add column if not exists rating_open boolean not null default false;
alter table public.courses add column if not exists rating_criteria text[] not null
  default array['내용', '창의성', '완성도', '활용가능성'];


-- ── 2. 수강생 명단과 개인 코드 ──────────────────────────────────────────────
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


-- ── 3. 평가 점수 ────────────────────────────────────────────────────────────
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


-- ── 4. 도우미 ───────────────────────────────────────────────────────────────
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


-- ── 5. 학생이 쓰는 함수 ─────────────────────────────────────────────────────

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


-- ── 6. 결과물을 올릴 때 명단의 학생으로 기록 ────────────────────────────────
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


-- ── 7. 관리자 함수 ──────────────────────────────────────────────────────────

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


-- ── 8. 권한 ─────────────────────────────────────────────────────────────────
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


-- ── 9. 확인 ─────────────────────────────────────────────────────────────────
-- 실행 결과 아래에 표가 하나 나오면 성공입니다.
select
  (select count(*) from information_schema.columns
    where table_schema = 'public' and table_name = 'courses' and column_name = 'rating_open') = 1 as "과목 평가 설정",
  to_regclass('public.course_students') is not null as "명단 표",
  to_regclass('public.peer_ratings')    is not null as "평가 표",
  exists (select 1 from pg_trigger where tgname = 'submissions_attach_student') as "올릴 때 학생 기록";
