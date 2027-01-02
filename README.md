# 박주현 교수 웹사이트

전남대학교 문헌정보학과 박주현 부교수 개인 홈페이지 + 수업 결과물 공유 공간입니다.

- **소개·연구**: 약력, 연구 관심, 학술논문 51편·저역서 12권(주제별 검색), 연구 과제, 학술발표
- **미디어·강연**: 방송 출연·언론 보도·기고·강연·토론회를 구분별로 모은 기록(`data/media.json`), 유튜브 채널 안내
- **English**: 영어 한 페이지(`en.html`) — 약력·연구 관심·피인용 상위 10편(논문 자료에서 자동)·연락처
- **이력서(CV)**: 관리자로 로그인하면 관리 페이지의 'CV 열기'로 사이트 자료를 모은 최신 CV를 보고 PDF로 저장(`cv.html`). 로그인하지 않으면 내용이 나오지 않습니다
- **개인 메모**: 관리자로 로그인했을 때만 내용이 나오는 메모(`private.html`). 내용은 Supabase의 `private_notes` 표에만 두고(`supabase/9-private-notes.sql`) 저장소에는 적지 않음
- **대학원·지도**: 석사·박사 지도 주제, 가르친 대학원 과목(시간표 자료에서 자동), 진학 문의 안내(`advising.html`)
- **수업**: 이번 학기 과목, 부임 이후 학기별 강의 이력, 과목별 누적, 주차별 계획
- **결과물**: 학생이 파일·링크로 제출 → 수업 코드를 아는 사람만 열람, 원하면 전체 공개
- **설문**: 구글 폼 연결
- **관리**: 교수용 화면에서 공개 범위 전환·삭제·CSV 내려받기

빌드 도구 없이 순수 HTML·CSS·JavaScript로 만들었습니다. 파일을 고치고 GitHub에 올리면 바로 반영됩니다.

---

## ⚠️ `제공 자료/` 폴더는 올리지 마세요

원본 증명서·엑셀·시간표를 두는 `제공 자료/` 폴더에는 **개인정보가 들어 있습니다.**
`.gitignore` 에 등록해 두어 git 으로 올릴 때는 자동으로 빠집니다.

> **GitHub 웹사이트에서 파일을 끌어다 놓는 방식으로 올리면 `.gitignore` 가 작동하지 않습니다.**
> 그 방식으로 올릴 때는 `제공 자료` 폴더를 빼고 나머지만 선택해 주세요.

자세한 내용은 그 폴더 안의 `읽어주세요-보안.md` 를 보세요(이 파일도 공개되지 않습니다).

사이트에 실제로 올라가는 것은 `data/*.json` 으로 간추린 내용뿐입니다.

---

## 1. 내 컴퓨터에서 미리 보기

이 폴더에서 아래 명령 하나면 됩니다.

```bash
python -m http.server 5173
```

그다음 브라우저에서 `http://localhost:5173` 을 엽니다.

> 파일을 더블클릭해서 열면(`file://`) 논문 목록·과목 목록이 뜨지 않습니다.
> 반드시 위 명령으로 띄워서 보세요.

---

## 2. 어디를 고치면 무엇이 바뀌나

| 고칠 파일 | 바뀌는 곳 |
|---|---|
| `data/publications.json` | 연구 페이지의 논문 목록 — **직접 고치지 마세요**(아래 참고) |
| `data/pub-links.json` | 논문별 KCI·DOI·PDF 링크. 제목으로 논문 목록과 이어지며, 자동 생성되지 않으니 새 논문이 나오면 여기 한 줄 더합니다 |
| `data/books.json` | 연구 페이지의 저역서 목록 — **직접 고치지 마세요**(아래 참고) |
| `data/books-extra.json` | KCI에 없는 저서·자료집(교사 시절 자료집 등). 직접 적는 파일이라 KCI 가져오기에 덮어써지지 않고, 저역서 목록·첫 화면 숫자·CV에 합쳐 나옵니다 |
| 관리 페이지 '연구 페이지 — 저역서' | 저역서 목록을 화면에서 고칩니다(겹치는 책 빼기, 칸 고치기, 새 책 더하기). **저장한 목록이 위 두 파일보다 먼저** 쓰이고, 연구 페이지·첫 화면 숫자·CV에 그대로 나옵니다. 저장한 뒤 파일에 새 책이 생기면 같은 화면의 '파일에는 있는데 이 목록에 없는 책'에서 넣습니다 |
| `data/kci-articles.json` | 연구 페이지 '많이 인용된 논문'의 FWCI와 열람 수(논문마다). KCI 논문 상세 화면에서 읽은 값이라 **직접 고치지 마세요**(`tools/update-kci-articles.py` 가 만듭니다) |
| `data/kci-stats.json` | 연구 페이지의 평균 피인용과 '연도별 피인용 횟수' 그래프(그해에 받은 인용 수). KCI 화면에서 읽은 값이라 **직접 고치지 마세요**(`tools/update-from-kci-page.py` 가 만듭니다) |
| `data/teaching.json` | 이번 학기·강의 이력·과목별 누적 — **직접 고치지 마세요**(아래 참고) |
| `data/courses.json` | 과목 상세 안내(소개글·학습목표·주차 계획·결과물 제출) |
| `data/projects.json` | 연구 페이지의 연구 과제 (사업비 표시 여부도 여기서) |
| `data/surveys.json` | 설문 페이지의 구글 폼 목록 |
| `data/resources.json` | 자료실 페이지(`resources.html`) 목록. 새 자료 페이지는 루트에 `resources-이름.html`로 두고(머리 메뉴, 꼬리말, 공통 CSS는 `resources-lis-videos.html` 참고) 이 파일에 한 줄 더합니다 |
| `about.html` | 소개 글, 약력, 학회 활동 |
| `research.html` | 학술발표 목록 |
| `data/media.json` | 미디어·강연 페이지(방송·보도·기고·강연·토론회). 포스터·사진은 `assets/img/media/` 에 |
| `media.html` 맨 끝의 '유튜브 채널' | 유튜브 채널(K-Book Pop)을 운영한다는 안내 글과 링크. 영상은 넣지 않습니다 |
| `materials/kdc-shelf/index.html` | 수업 페이지 '수업 도구'의 KDC 서가 정리 게임(혼자 서는 페이지, 문제는 파일 안 `ITEMS`). 수업 도구 목록은 `courses.html`의 '수업 도구' 절 |
| `materials/kdc-breakout/index.html` | 수업 페이지 '수업 도구'의 KDC 벽돌깨기 게임(혼자 서는 페이지). 분류표는 파일 안 `MAIN`·`DIV`, 문제는 `BOOKS`(책·설명·정답 강목·헷갈리는 까닭) |
| `assets/css/style.css` 맨 위 `:root` | 사이트 전체 색 |
| `assets/css/style.css` 20~25절 | 디자인 고르기 단추와 네 디자인(연구, 독서, 도서관, 디지털). 연구가 기본이다. 25절은 디자인마다 다른 그림 장치(도서관의 서가와 책상 등)이고 세션 폴더의 `make_design_art.py`로 만든다. 단추 동작과 선택지 이름, 미리 보기 색, 글꼴 주소는 `assets/js/common.js`의 '디자인 선택' |
| `PRODUCT.md` | impeccable 스킬이 디자인 판단의 기준으로 읽는 사이트 설명(주 방문자, 목적) |
| `assets/js/config.js` | Supabase 연결 정보, 파일 크기·형식 제한 |
| `assets/js/layout.js` | 모든 페이지 아래쪽 꼬리말(연락처 등) |

`about.html` 안에 `▼▼ 확인 후 실제 내용으로 바꿔 주세요 ▼▼` 라고 표시된 부분이
하나 남아 있습니다(학회·자문 활동). 그 자리를 채워 주세요.

**관리 페이지(`/admin.html`)의 '사이트 설정'** 에서 켜고 끌 수 있는 것이 둘 있습니다.

- **연구 과제 사업비 금액 공개** — 끄면 과제별 금액과 총 연구비가 사라집니다.
- **강의 이력의 수강생 수 공개** — 기본 꺼짐. 켜면 학기별 수강 인원과 누적 수강생이 나타납니다.

두 설정 모두 Supabase 에 저장되어 모든 방문자에게 같이 적용됩니다.
(Supabase 연결 전에는 그 브라우저에만 적용됩니다.)

**프로필 사진**은 `assets/img/profile.jpg` 로 넣으면 첫 화면에 자동으로 들어갑니다.

### 논문·저역서 목록 새로 고치기

논문과 저역서는 KCI 자료에서 자동으로 만듭니다. 논문이 새로 실리면 이렇게 하세요.

1. [KCI 저자 상세 페이지](https://www.kci.go.kr/)에 로그인 → 오른쪽 위 **엑셀** 단추를 눌러 파일을 받습니다.
2. 받은 파일을 `제공 자료/` 폴더에 넣습니다.
3. 아래 명령을 실행합니다.

```bash
python tools/import-kci.py
```

`data/publications.json` 과 `data/books.json` 이 새로 만들어집니다.
KCI에 없는 저서는 `data/books-extra.json` 에 직접 적습니다(이 파일은 덮어써지지 않습니다).

엑셀을 받지 않고 KCI '마이페이지 > 나의 연구업적' 화면을 읽어 고칠 수도 있습니다(2026. 12. 31.에 이렇게 했습니다).
화면에서 읽은 피인용 횟수와 새 논문을 `제공 자료/KCI 연구자정보 화면 YYYYMMDD.json` 으로 적고 아래 명령을 실행합니다.
이미 있는 논문은 피인용 횟수만 고치고, 새 논문은 `data/publications.json` 과 `data/pub-links.json` 맨 앞에 넣습니다.
화면의 '인용색인' 칸과 그래프의 '피인용년 기준 피인용 횟수'도 같은 파일에 적으면 `data/kci-stats.json` 을 새로 씁니다.
그해에 받은 인용 수는 논문 목록으로는 셀 수 없어서, 이 값은 화면을 읽어야만 바뀝니다(엑셀에는 없습니다).

```bash
python tools/update-from-kci-page.py
```
주제 분류가 어긋난 논문이 있으면 실행 결과에 이름이 나오니,
`tools/import-kci.py` 의 `THEME_OVERRIDE` 에 그 제목을 적어 주세요.

연구 페이지 '많이 인용된 논문'의 FWCI와 열람 수는 KCI 논문 상세 화면(로그인하지 않아도 열림)에서 읽습니다.
아래 명령이 `data/pub-links.json` 의 KCI 번호로 논문마다 화면을 읽어 `data/kci-articles.json` 을 새로 씁니다.
화면을 읽을 때마다 그 논문의 열람 수가 1 오르니 자주 돌리지 않습니다. 51편에 몇 분이 걸립니다.

```bash
python tools/update-kci-articles.py
```

> `제공 자료/` 폴더는 `.gitignore` 에 등록되어 GitHub에 올라가지 않습니다.
> 원본 엑셀·강의시간표처럼 사이트에 직접 올리지 않을 재료를 여기에 둡니다.

### 새 학기 강의 기록 쌓기

수업 페이지의 **이번 학기 · 학기별 강의 이력 · 과목별 누적**은 강의시간표 PDF에서
자동으로 만듭니다. 학기가 바뀌면 이렇게 하세요.

1. 학교 포털에서 그 학기 **강의시간표를 PDF로 내려받습니다.**
2. `제공 자료/박주현 강의계획서나 시간표/` 폴더에 넣습니다.
   파일 이름에 연도와 학기가 들어 있으면 됩니다. (예: `박주현 2027년 1학기 강의시간표.pdf`)
3. 아래 명령을 실행합니다.

```bash
python tools/import-timetable.py
```

새 학기가 이력 맨 위에 쌓이고, 통계(학기 수·과목 수·누적 수강생)도 함께 갱신됩니다.
**이전 학기 자료를 지울 필요가 없습니다.** 폴더에 쌓아 두기만 하면 됩니다.

과목에 소개글·학습목표·주차 계획을 붙이거나 결과물 제출을 열려면
`data/courses.json` 에 항목을 하나 만들고 `code`(교과목 코드)와 `semester`를
시간표와 똑같이 적으면 됩니다. 그러면 그 과목 카드에 단추가 생깁니다.

---

## 3. GitHub Pages에 올리기

1. [github.com](https://github.com) 에 가입하고 새 저장소(repository)를 만듭니다.
   - 이름: `parkjuhyun.github.io` 로 하면 주소가 `https://parkjuhyun.github.io` 가 됩니다.
   - 다른 이름(`homepage` 등)으로 하면 `https://<아이디>.github.io/homepage/` 가 됩니다.
   - **Public**(공개)으로 만들어야 GitHub Pages를 무료로 쓸 수 있습니다.
2. 이 폴더의 파일을 모두 올립니다. (드래그 앤 드롭으로도 됩니다)
3. 저장소 → **Settings** → **Pages** → Source 를 `Deploy from a branch`,
   Branch 를 `main` / `/ (root)` 로 맞추고 저장합니다.
4. 1~2분 뒤 주소가 열립니다.

이후에는 파일을 고쳐 올릴 때마다 사이트가 자동으로 새로 만들어집니다.

---

## 4. Supabase 연결하기

연결하기 전에는 **데모 모드**로 돌아갑니다. 결과물을 올려도 그 브라우저에만
저장되고 다른 사람에게는 보이지 않습니다. 화면을 시험해 보기에는 충분합니다.

실제로 쓰려면 아래 순서대로 하세요. 처음 한 번만 하면 됩니다.

### 4-1. 프로젝트 만들기

1. [supabase.com](https://supabase.com) 에서 **Start your project** → GitHub 계정으로 로그인.
2. **New project** 를 누르고
   - Name: `parkjuhyun-site` (아무 이름이나)
   - Database Password: 길게 만들어 **따로 적어 둡니다** (나중에 필요할 수 있음)
   - Region: `Northeast Asia (Seoul)` 을 고르면 가장 빠릅니다.
3. 1~2분 기다리면 준비가 끝납니다.

### 4-2. 익명 접속 켜기

**Authentication** → **Sign In / Providers** → **Anonymous sign-ins** 를 켭니다.

> 수업 코드를 푼 사람과 안 푼 사람을 구분하기 위한 장치입니다.
> 학생이 회원가입을 해야 한다는 뜻이 아닙니다.

### 4-3. 데이터베이스 만들기

1. 왼쪽 메뉴 **SQL Editor** → **New query**.
2. 이 폴더의 `supabase/schema.sql` 파일 내용을 **전부 복사해 붙여 넣고** `Run`.
3. 초록색으로 성공 표시가 나오면 됩니다.

### 4-4. 관리자 계정 만들기

1. **Authentication** → **Users** → **Add user** → **Create new user**.
   - Email: `park51566@jnu.ac.kr`
   - Password: 직접 정합니다 (관리 페이지 로그인에 씁니다)
   - **Auto Confirm User** 를 켜 주세요.
2. 다시 **SQL Editor** 에서 아래를 실행합니다.

```sql
insert into public.admins (user_id, email)
select id, email from auth.users where email = 'park51566@jnu.ac.kr'
on conflict (user_id) do nothing;
```

### 4-5. 과목과 수업 코드 등록

`data/courses.json` 에 적은 `id` 와 **똑같이** 넣어야 합니다.

```sql
insert into public.courses (id, title, term, code_hash)
values ('ai-reading-2026-2', 'AI독서리터러시', '2026학년도 2학기', 'x')
on conflict (id) do update set title = excluded.title, term = excluded.term;

select public.set_course_code('ai-reading-2026-2', '실제수업코드');
```

과목마다 위 두 줄을 반복합니다. 수업 코드는 6자 이상으로 정하고,
수업 시간에만 알려 주세요. (코드는 암호화되어 저장되므로 나중에 다시 볼 수 없습니다.
잊었으면 `set_course_code` 로 새로 정하면 됩니다.)

### 4-6. 사이트에 연결

**Project Settings** → **API** 에서 두 값을 복사해 `assets/js/config.js` 에 넣습니다.

```js
supabase: {
  url: 'https://여기에프로젝트주소.supabase.co',
  anonKey: 'eyJhbGciOi... 로 시작하는 긴 문자열',
},
```

> `anon` / `public` 키를 넣으세요. 브라우저에 공개되는 것이 정상인 키입니다.
> **`service_role` 키는 절대 넣으면 안 됩니다.** 그 키는 모든 규칙을 통과합니다.

파일을 GitHub에 올리면 실제 저장으로 바뀝니다.

### 자료실 잠금 (2026. 12. 추가)

자료실 목록(`resources.html`, `data/resources.json`)은 누구나 보고, 자료 페이지(`resources-*.html`, `booklists.html`)와
첨부 파일·그림은 **자료실 접근코드**를 넣어야 열립니다. 본문과 파일은 저장소에 암호화되어 들어갑니다
(`data/locked/`, `locked/`). 화면 동작은 `assets/js/locked.js`, 잠그기는 `tools/lock-resources.py` 입니다.

- 원본은 `제공 자료/자료실 원본/` 에 둡니다(GitHub에 올라가지 않음). 새 자료 페이지나 파일은 거기에 사이트와 같은 경로로 넣고
  `python3 tools/lock-resources.py lock` 을 돌립니다. 코드는 실행할 때 묻습니다(저장소에 적지 마세요).
- 원본 폴더가 없는 컴퓨터에서는 `python3 tools/lock-resources.py unlock` 으로 원본을 되살린 뒤 고칩니다.
- 코드를 바꾸려면 새 코드로 `lock` 을 다시 돌립니다. 예전 코드를 기억한 브라우저는 새 코드를 다시 묻습니다.
- 잠그기 전에 공개로 올렸던 파일은 GitHub 기록(커밋 내역)에는 남아 있습니다.

### 4-7. 자료실 수강생 전용 자료 (2026. 11. 23. 추가)

SQL Editor 에 `supabase/4-class-materials.sql` 을 붙여 넣고 한 번 실행합니다.
결과 한 줄의 세 칸이 모두 '됨'이면 끝입니다. 이 파일은 다음도 함께 고칩니다.
(2026. 11. 23. 적용 완료. 방문자의 코드 바꾸기 거부, 틀린 코드 다섯 번 뒤 차단, 맞는 코드로 열기, 방문자의 자료 올리기 거부를 시험용 묶음으로 확인하고 시험 데이터는 지웠습니다.)

- 수업 코드 바꾸기(`set_course_code`)를 관리자만 부르게 막습니다(그전에는 방문자도 부를 수 있었음).
- 코드를 다섯 번 틀리면 10분 동안 더 넣지 못하게 합니다.

쓰는 법: `/admin.html` → **자료실 수강생 전용 자료** 에서 묶음을 고르고 파일(50MB까지)이나
링크를 올립니다. 자료실 페이지 아래 '수강생 전용 자료'에 제목과 소개가 나타나고, 그 묶음의
코드를 넣은 사람만 파일을 받습니다(5분짜리 임시 주소). 수업 과목 묶음의 코드는 결과물 갤러리
제출 코드와 같습니다. 연수처럼 과목이 아닌 것은 같은 화면의 **묶음과 코드 관리** 에서 새 묶음을
만들고, 코드 바꾸기와 닫기도 거기서 합니다. **실제 코드는 이 저장소(공개)에 적지 마세요.**

### 4-8. 결과물 동료평가 (10점 척도, 2026. 11. 30. 추가)

SQL Editor 에 `supabase/5-peer-review.sql` 을 붙여 넣고 한 번 실행합니다(4-7 을 먼저 해야 합니다).
결과 한 줄의 네 칸이 모두 `true` 면 끝입니다. 여러 번 실행해도 안전합니다.

쓰는 법: `/admin.html` → **결과물 동료평가**

1. 과목을 고르고 명단을 붙여 넣습니다(한 줄에 "이름, 학번"). 학생마다 6자리 **개인 코드**가 생깁니다.
2. **코드 쪽지 인쇄** 로 잘라 나눠 줍니다. 잃어버린 학생은 **새 코드** 를 누르면 됩니다.
3. 명단이 있는 과목은 결과물을 올릴 때 수업 코드 대신 개인 코드를 넣고, 이름·학번은 명단 그대로 남습니다.
   명단을 넣기 전에 올라온 결과물은 **평가 결과** 표의 '올린 학생'에서 이어 줍니다.
4. **평가 열기** 를 누르면 갤러리에서 개인 코드를 넣은 수강생이 다른 사람의 결과물을
   항목(기본: 내용·창의성·완성도·활용가능성)마다 1~10점으로 매깁니다. 고치기는 되고, 한 결과물에 한 번만 셉니다.
5. 점수와 의견은 이 화면에서만 봅니다(학생은 자기가 매긴 점수만 봄). **요약 CSV / 전체 점수 CSV** 로 내려받습니다.

본인 평가 막기는 서버가 합니다. 명단으로 이어진 결과물은 학생으로, 그 브라우저가 올린 결과물은 브라우저로,
예전 결과물은 학번·이름으로 견줘서 거절합니다. **개인 코드도 이 저장소(공개)에 적지 마세요.**

### 4-9. 결과물에 실연 꾸러미(zip) 덧붙이기 (2026. 12. 2. 추가)

이 파일을 실행해야 결과물 파일 하나의 상한이 50MB 가 됩니다(실행 전 서버 상한은 20MB).

SQL Editor 에 `supabase/6-submission-pack.sql` 을 붙여 넣고 한 번 실행합니다.
결과 한 줄의 세 칸이 모두 `true` 면 끝입니다. 여러 번 실행해도 안전합니다.

- 갤러리 카드의 **꾸러미 덧붙이기** 로, 올린 학생이 이름과 삭제 암호를 넣고 zip 하나(50MB까지)를 붙입니다.
  링크로 올린 결과물도 됩니다. 다시 올리면 바뀝니다(**꾸러미 바꾸기**).
- 암호를 먼저 확인한 뒤 파일을 올리고, 서버가 다시 확인합니다. 다섯 번 틀리면 10분 동안 막힙니다.
- 카드에 **📦 꾸러미 받기** 가 나타납니다. 받을 수 있는 사람은 그 결과물을 볼 수 있는 사람과 같습니다
  (수업 공개 → 코드를 넣은 사람, 모두 공개 → 누구나, 관리자는 언제나).
- 관리 화면 제출물 CSV 에 '실연 꾸러미' 칸, 동료평가 결과 표에 📦 표시가 붙습니다.

### 4-10. 과제 페이지 '이해가 안 돼요' 의견 (2026. 12. 6. 추가)

SQL Editor 에 `supabase/7-page-feedback.sql` 을 붙여 넣고 한 번 실행합니다(결과 두 칸이 모두 `true`).
기말 과제 안내와 SQL 따라하기의 절 제목마다 **이해가 안 돼요** 단추가 붙고, 페이지 맨 아래에도 칸이 있습니다.
의견은 관리자만 읽습니다. `/admin.html` → **과제 페이지 의견** 에서 상태(새 의견·답함·반영함·보류)와 메모를 적고,
**새 의견 모두 복사**(이름은 빠짐)로 Claude에게 붙여 넣어 고칠 문장과 답 초안을 받습니다. 답은 교수가 고른 것만
그 절 아래 '질문과 답'(`<dl class="qa">`)과 페이지 위 '고친 내용'(`<div class="changes">`)에 이름 없이 싣습니다.
다른 페이지에 붙이려면 config.js, api.js 다음에 `assets/js/page-feedback.js` 를 넣습니다.

### 4-11. Claude가 의견을 읽기만 하는 열쇠 (2026. 12. 7. 추가, 선택)

`supabase/8-feedback-reader.sql` 을 실행하면 결과 칸에 `fbr_` 로 시작하는 열쇠가 한 번 나옵니다.
이 열쇠를 Claude 세션의 **보안 입력 칸**(네트워크 비밀, 머리 이름 `x-feedback-key`)에만 넣으면
Claude가 '이해가 안 돼요' 의견을 이름 없이 읽기만 할 수 있습니다(고치기·지우기·이름 읽기는 안 됨).
다시 실행하면 새 열쇠로 바뀌고, 그만 쓰려면 SQL Editor에서 `delete from public.feedback_reader_keys;`.

---

## 5. 방학 중 잠김 막기

Supabase 무료 플랜은 **7일 동안 아무 접속이 없으면 프로젝트가 일시정지**됩니다.
학기 중에는 문제가 없지만 방학에는 사이트가 안 열릴 수 있습니다.

이 폴더의 `.github/workflows/keep-supabase-awake.yml` 이 **3일에 한 번 자동으로
접속해서** 잠기지 않게 해 줍니다. 쓰려면 GitHub 저장소에서 값 두 개를 등록하세요.

**Settings** → **Secrets and variables** → **Actions** → **New repository secret**

| 이름 | 값 |
|---|---|
| `SUPABASE_URL` | `https://...supabase.co` |
| `SUPABASE_ANON_KEY` | anon 키 |

---

## 6. 자주 하는 일

**새 학기 시작할 때**
1. 강의시간표 PDF를 `제공 자료/박주현 강의계획서나 시간표/` 에 넣고
   `python tools/import-timetable.py` 를 실행합니다. → 이번 학기와 이력이 갱신됩니다.
2. 결과물 제출을 열 과목만 `data/courses.json` 에 항목을 만듭니다
   (`code`·`semester`를 시간표와 똑같이).
3. Supabase SQL Editor 에서 4-5 의 두 줄을 그 과목 `id` 로 실행합니다.

**수업 코드 바꾸기**
```sql
select public.set_course_code('ai-reading-2026-2', '새코드');
```

**제출 마감**
```sql
update public.courses set is_open = false where id = 'ai-reading-2026-2';
```

**설문 추가** — `data/surveys.json` 에 구글 폼 주소를 적습니다.
`embed: true` 로 두면 페이지 안에 설문이 펼쳐집니다.

**제출물 관리** — 사이트의 `/admin.html` 에서 로그인하면 공개 범위 전환, 삭제,
CSV 내려받기를 할 수 있습니다. 꼬리말의 '관리자' 링크로도 갈 수 있습니다.

---

## 7. 파일 구조

```
index.html          첫 화면
about.html          소개
research.html       연구 (논문 검색·필터)
courses.html        수업 목록
course.html         과목 상세 (?id=과목id)
gallery.html        결과물 갤러리 (?course=과목id)
upload.html         결과물 제출
admin.html          교수용 관리
surveys.html        설문

assets/css/style.css   전체 디자인
assets/js/config.js    ★ 설정 (Supabase 키 등)
assets/js/common.js    공통 도우미, 다크모드, 메뉴
assets/js/layout.js    공통 꼬리말
assets/js/api.js       데이터 계층 (Supabase / 데모 전환)
assets/js/works.js     결과물 카드 그리기
assets/js/gallery.js   갤러리 화면
assets/js/upload.js    제출 화면
assets/js/admin.js     관리 화면
assets/js/admin-review.js 관리 화면 — 동료평가(명단·개인 코드·결과)
assets/js/admin-books.js  관리 화면 — 연구 페이지 저역서 고치기

data/publications.json 논문 목록   (자동 생성)
data/pub-links.json    논문 KCI·DOI 링크 (직접 관리)
data/books.json        저역서 목록 (자동 생성)
data/books-extra.json  KCI에 없는 저역서 (직접 관리)
data/kci-stats.json    KCI 인용색인 값과 그해에 받은 인용 수 (자동 생성)
data/kci-articles.json 논문마다 KCI의 FWCI와 열람 수 (자동 생성)
data/teaching.json     강의 이력   (자동 생성)
data/projects.json     연구 과제
data/courses.json      과목 상세 안내
data/surveys.json      설문 목록

tools/import-kci.py       KCI 엑셀 → 논문·저역서 목록
tools/update-from-kci-page.py KCI 연구자 정보 화면에서 읽은 내용 → 논문 목록·링크
tools/update-kci-articles.py  KCI 논문 상세 화면 → 논문마다 FWCI와 열람 수
tools/import-timetable.py 강의시간표 PDF → 강의 이력

supabase/schema.sql    데이터베이스 설계 (한 번 실행)
supabase/5-peer-review.sql 동료평가 추가분 (이미 쓰던 DB에 한 번 실행)
supabase/6-submission-pack.sql 실연 꾸러미 덧붙이기 추가분 (한 번 실행)
supabase/7-page-feedback.sql 과제 페이지 의견 받기 (한 번 실행)
supabase/8-feedback-reader.sql Claude가 의견을 읽기만 하는 열쇠 (선택)
```

## 운영 원칙 — 멈춘 것처럼 보이지 않게

| 원칙 | 사이트에서 지키는 방법 |
|---|---|
| 모든 기록에 날짜 | `data/media.json` 은 `date` 가 없으면 화면에 나오지 않고, 점검 도구가 오류로 알립니다 |
| 빈 구역은 숨김 | 대표·예정·진행 중 과제·갤러리 주제 필터 등은 자료가 없으면 화면에서 사라집니다 |
| 메뉴 이름 = 파일 이름 | 점검 도구가 모든 페이지의 링크와 그림 경로를 확인합니다 |
| '현재'·'진행 중'은 계산 | 학기는 날짜로 판단합니다(1학기 3~8월, 2학기 9월~2월). 숫자(논문 수·피인용 등)는 자료 파일에서 셉니다 |
| 주소는 github.io 유지 | 개인 도메인은 갱신을 놓치면 남의 손에 넘어갈 수 있습니다 |
| 바깥 매체 기록 보관 | 기사 제목·매체·날짜를 이 사이트에 남기고, 매주 링크가 살아 있는지 확인합니다 |
| 마지막 갱신일 표시 | 하단에 저장소의 마지막 커밋 날짜가 자동으로 나옵니다 |

### 점검 도구

```
python3 tools/check-site.py              # 내부 점검 (깨진 링크, 날짜 없는 기록, 논문 링크 누락 …)
python3 tools/check-site.py --external   # 기사·영상·DOI 링크가 아직 열리는지까지
```

GitHub Actions(`.github/workflows/check-site.yml`)가 main 에 올릴 때마다 내부 점검을, 매주 월요일에 바깥 링크 점검을 합니다.
실패하면 GitHub 이 알림 메일을 보냅니다. '확인 중' 꼬리표가 붙은 기록은 경고로 함께 보여 줍니다.
