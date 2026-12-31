# 작업 기록

세션마다 만든 파일과 바꾼 곳을 전체 경로와 함께 적습니다. 최근 것이 위입니다.

## 2026. 12. 31. KCI 연구자 정보 화면으로 논문 목록을 고침(46편 → 51편)

- 사용자 지시: "구글 브라우저에 www.kci.go.kr을 로그인했어. 박주현 연구자정보 화면에 접근했어. 이 웹사이트에서 박주현 정보를 활용해서 박주현 웹사이트를 업데이트해 줘." 엑셀은 받지 않고, Chrome(Claude in Chrome)에서 KCI '마이페이지 > 나의 연구업적' 화면과 논문 상세 화면을 읽었다.
- KCI 화면의 값(2026. 12. 31.): 논문 51편, 총 피인용 307회, H지수 10, 저역서 12권. 사이트는 2026. 9. 24. 엑셀 기준 46편이었다.
- 새로 넣은 논문 5편: 「몽골 고문헌의 메타데이터 요소 개발에 관한 연구」(정보관리학회지 43(4), 2026. 12.), 「청소년의 공공도서관불안척도 개발에 관한 연구」(한국문헌정보학회지 60(4), 2026. 11.), 「문헌정보학 분야 리터러시 연구의 지적구조 분석」(한국문헌정보학회지 60(4), 2026. 11.), 「초중등학교 독서교육 현황 조사 설문 문항 개발 연구」(한국비블리아학회지 37(3), 2026. 9.), 「학교도서관 현황조사 데이터 분석 연구」(한국도서관·정보학회지 57(3), 2026. 9.).
- 이미 있던 46편은 피인용 횟수가 KCI 화면과 모두 같았다(바뀐 것 0편). 저역서 12권도 KCI 화면과 같아 `data/books.json`은 고치지 않았다.
- 바꾼 파일:
  - `F:\UseAI\박주현 웹사이트\data\publications.json` — 새 논문 5편, '출처'를 'KCI 연구자 정보 화면 (20261231 읽음)'으로 바꿈(연구 페이지의 '기준' 날짜가 여기서 나옴)
  - `F:\UseAI\박주현 웹사이트\data\pub-links.json` — 새 논문 5편의 KCI 번호와 DOI
  - `F:\UseAI\박주현 웹사이트\tools\update-from-kci-page.py` — 새로 만듦. KCI 화면에서 읽은 내용을 적은 파일로 위 두 파일을 고친다(이미 있는 논문은 피인용 횟수만, 새 논문은 맨 앞에 넣음)
  - `F:\UseAI\박주현 웹사이트\tools\import-kci.py` — `THEME_OVERRIDE`에 새 논문 두 편(공공도서관불안척도는 도서관, 독서교육 현황 조사는 독서)을 더하고, 자료 파일을 LF 줄바꿈으로 쓰게 함(Windows에서 돌리면 파일 전체가 '수정됨'으로 뜨던 까닭)
  - `F:\UseAI\박주현 웹사이트\research.html`, `index.html` — 스크립트가 돌기 전에 보이는 숫자 46 → 51
  - `F:\UseAI\박주현 웹사이트\README.md`, `PRODUCT.md` — 논문 수, 화면을 읽어 고치는 방법 안내
- 원본(사이트에 올리지 않음): `F:\UseAI\박주현 웹사이트\제공 자료\KCI 연구자정보 화면 20261231.json` — 화면의 인용색인 값, 논문 51편의 KCI 번호와 피인용 횟수, 새 논문 5편의 서지 사항
- 남은 일: 「몽골 고문헌의 메타데이터 요소 개발에 관한 연구」의 DOI(10.3743/KOSIM.2026.43.4.311)는 2026. 12. 31.에 doi.org에서 열리지 않아(404) 링크에 넣지 않았다. 열리면 `data/pub-links.json`의 그 논문에 `doi`를 더한다. 나머지 네 편의 DOI는 열리는 것을 확인하였다.
- 알게 된 것: KCI 화면의 스크립트가 `String.prototype.trim`을 바꾸어 놓아 글 양 끝의 's'가 잘린다(영문 제목 끝의 s가 사라짐). 화면에서 글을 읽을 때는 `trim()`을 쓰지 않고, 영문 제목은 `meta[name="citation_title"]`에서 읽는다. 저자 이름은 본문에서 읽는다(목록 화면은 '외 3명'으로 줄여 보여 줌).
- 확인(로컬 서버, Claude 앱 내장 브라우저): `research.html`(51편, 307회, H지수 10, '2026.12.31 기준', 새 논문 5편과 KCI, DOI 링크), `index.html`(학술논문 51편, 최근 논문에 새 논문), `en.html`(51 articles). `tools/check-site.py` 오류 0건, 경고 22건(전부터 있던 media.json '확인 중' 항목).

## 2026. 12. 28. 디자인 고르기를 네 가지(연구, 독서, 도서관, 디지털)로 바꿈

- 사용자 지시: "디자인 메뉴를 적용하는 것이 이상해. 나의 특징에 맞는 디자인을 4개 골라줘. 하나는 '독서', 다른 하나는 '도서관', 다른 하나는 '디지털'. 다른 사이트 최소 100개를 검색하고 적합한 디자인을 적용해 줘." 조사와 CSS 초안은 Claude Duet(무료 크레딧)에 맡기고, 이 저장소에 넣고 화면으로 확인하는 일은 '박주현 웹사이트' 세션(세션 폴더 `G:\내 드라이브\UseAI\박주현 웹사이트`)이 하였다.
- 고치기 전의 문제: 기본과 '다듬은 판'은 첫 화면이 거의 같았고, '장서 카드'도 바탕색과 카드 테두리만 조금 달랐다. 선택지 설명이 만든 도구 이름('impeccable 스킬로 다듬음', 'frontend-design 스킬')이었다.
- 네 디자인(`data-design` 값): 연구 `research`(기본, 흰 바탕에 선과 번호, Noto Serif KR), 독서 `reading`(미색 종이, Nanum Myeongjo와 Gowun Batang, 장 번호와 가름끈), 도서관 `library`(회녹색 바탕에 미색 목록 카드, Hahmlet과 Nanum Gothic Coding, 청구 기호 라벨과 도장), 디지털 `digital`(격자와 먹선, IBM Plex Sans KR과 Nanum Gothic Coding). 넷째를 '연구'로 정한 까닭은 `PRODUCT.md`의 '연구자로서의 신뢰'이다.
- 바꾼 파일:
  - `F:\UseAI\박주현 웹사이트\assets\css\style.css` — 20절(선택 단추에 미리 보기 색 칸을 더함), 21~24절(네 디자인)을 새로 쓰고, 옛 21~22절(`refined`, `catalog`)과 5절의 `catalog` 두 줄을 지움
  - `F:\UseAI\박주현 웹사이트\assets\js\common.js` — '디자인 선택': `DESIGNS` 네 가지, `DESIGN_DEFAULT`(연구), `DESIGN_FONTS`, `DESIGN_ALIASES`(옛 값 `refined`는 `research`로, `catalog`는 `library`로 넘김), `rememberDesign()`(기본 디자인은 기억하지 않음)
  - `F:\UseAI\박주현 웹사이트\index.html` — 주석 두 곳, `README.md` 67행, `PRODUCT.md` 37행의 문구
- 연구가 기본인 방식: `common.js`를 `</body>` 앞에서 부르므로, 스크립트가 돌기 전에도 연구가 보이게 21절의 선택자를 `:root:is([data-design="research"], :not([data-design]))`로 묶었다. 1~19절의 옛 기본 모양은 방문자에게 그대로 보이지 않는다. 새 부품을 만들 때는 1~19절의 토큰만 쓰면 네 디자인이 따라온다.
- Duet 초안에서 이 세션이 고친 것: 연구 선택자를 위처럼 묶음, 연구의 수치 줄 세로선을 480px 아래에서 뺌, 독서(881~960px)와 디지털(881~1000px)에서 머리 메뉴가 넘치지 않게 글자를 줄임, 도서관과 디지털의 수강생 바로가기 띠를 어두운 화면에서 짙은 면으로 뒤집음.
- 확인(로컬 서버, Claude 앱 내장 브라우저): 첫 화면을 네 디자인의 밝은 화면과 어두운 화면으로 봄. `research.html`, `courses.html`, `gallery.html`, `about.html`을 디자인을 바꾸어 봄. 열두 쪽(`index`, `about`, `research`, `courses`, `media`, `gallery`, `resources`, `upload`, `surveys`, `cv`, `en`, `booklists`)이 375px와 1280px에서 네 디자인 모두 가로로 넘치지 않음. 선택 단추로 고르기, 새로 고친 뒤 기억, 옛 값 넘기기를 확인함. `tools/check-site.py` 오류 0건.
- 확인하지 못한 것: 실제 휴대폰과 사파리. `materials/` 아래 수업 자료 쪽은 한 쪽씩 보지 않았다(공통 스타일과 스크립트를 쓰는 쪽은 디자인이 함께 바뀐다).
- 근거 자료(사이트에 올리지 않음): `G:\내 드라이브\UseAI\박주현 웹사이트\디자인 4종 20261228\Duet결과\`의 `디자인조사_100곳_20261228.md`(화면으로 연 113곳: 독서 29, 도서관 28, 디지털 27, 연구 29, 국내 55곳), `디자인정의_4종_20261228.md`(토큰 값, 명도 대비 표, 쪽별 점검 목록), `css_*.md` 네 개. 원본은 드라이브 `UseAI_전달 > Duet점검 > 결과 > 박주현 웹사이트`.
- 디자인을 더하거나 고치는 법: `style.css`에 `[data-design="값"]`으로 시작하는 절을 쓰고 `common.js`의 `DESIGNS`에 한 줄(이름, 설명, 미리 보기 색 세 개)을 더한다. 새 글꼴은 `DESIGN_FONTS`에 주소를 넣는다.

## 2026. 12. 14. 소개 페이지에 유튜브 채널 링크

- 채널: K-Book Pop(https://www.youtube.com/@kbookpop, '유튜브 채널 생성' 세션에서 만듦)
- `F:\UseAI\박주현 웹사이트\about.html` 맨 위 링크 줄(Google Scholar 옆)과 연락처 칸에 넣음, `F:\UseAI\박주현 웹사이트\en.html` 링크 줄에도 넣음

## 2026. 12. 13.~14. 메타데이터 기말 과제 다시 안내, 12월 10일 대체 수업(출석 평가), 실습실 D 엑셀로 DB 만들기

- 사용자 결정: 기말 과제는 엑셀 파일(메타데이터, 레벨, 레코드)과 발표자료를 12/21(월) 23:59까지 제출하고 12/22(화) 19:30 사회과학대학 328호에서 발표함. 배점은 엑셀 60(현상 선정과 요구 10, 요소 정의 20, 레벨 15, 레코드 15)과 발표 40(내용 25, 질의응답 15). 실습실은 12/10 휴강 대체 수업으로 씀(B1, B2에서 5문항, 60점 이상이면 출석, 하루 5회, 통과하면 더 응시 못 함, 12/21 23:59까지). 내 엑셀로 D를 해서 search.html을 공개하면 가산 2점(12/21 23:59 뒤 저장 막음)
- 웹사이트:
  - `F:\UseAI\박주현 웹사이트\materials\metadata-2026-2\final-project\index.html` — 새 기말 과제 안내로 다시 씀
  - `F:\UseAI\박주현 웹사이트\materials\metadata-2026-2\final-project\previous-20261206.html` — 12월 6일판 옛 안내(참고, noindex)
  - `F:\UseAI\박주현 웹사이트\materials\metadata-2026-2\final-project\metadata-excel-template.xlsx` — 엑셀 양식(작성 예: 학교도서관 독서 행사 기록), 만드는 스크립트 `...\final-project\tools\make_excel_template.py`(실습실 보기 파일 `class-lab\www\lab\files\sample-records.xlsx`도 만듦)
  - `start.html`, `builder.html`, `sql-guide.html`에 참고 자료 표시, `materials\metadata-2026-2\index.html`, `server-client\lab.html`, `data\courses.json`을 새 일정으로 고침
- 실습실(`...\server-client\class-lab\`): 문제마다 단계별 힌트, 정답 보기, [칸에 넣기](`lib\exercises.php`, `www\lab\sql.php`), 출석 평가(`lib\quiz.php`, `lib\grade.php`, `www\lab\quiz.php`, 교수 화면 표와 CSV), D 엑셀로 DB 만들기(`www\lab\excel.php`, api의 `site_save`), 박주현 웹사이트로 가는 링크(`lib\app.php`). B4 정답 m2, m6의 외래 키 오류를 고침
- 시험: 이 PC에 PHP 8.3(winget `PHP.PHP.8.3`)을 깔고 임시 데이터로 띄워 정답 29개 채점, 출석 평가 흐름(40점 불통과, 60점 통과 뒤 막힘), 교수 화면, D 6단계(보기 엑셀 10건, 레벨 검사가 '초등' 찾음, search.html 검색과 거르기)를 확인함. selftest의 문제 16개는 Windows에 없는 ffmpeg, exiftool 등과 포트 8080 검사 때문임
- 설치 묶음 `...\server-client\class-lab.zip`을 다시 만듦. 2026. 12. 14. 이 PC(LENOVA)에서 `ssh root@1.201.120.29`(키 `C:\Users\user\.ssh\id_ed25519`, 비밀번호 없이 들어감)로 install 명령을 돌려 설치함. 점검 통과 34, 문제 0, 학생 8명 자료 그대로. 학생 이향현 선생님이 "출석 평가 문제가 나오지 않고 엑셀 양식이 없다"고 알려 와서 바로 설치함. 다음부터는 가비아 콘솔 없이 이 방법으로 설치함
- 수강생 안내문: 교수가 고친 원문 `F:\UseAI\박주현 웹사이트\제공 자료\기말과제 AI 체험 20261213\수강생_안내문_교수수정본_20261213.md`(사이트에 올리지 않음)

## 2026. 12. 13. 메타데이터 기말 과제를 AI로 수행해 본 체험과 개선안

- Claude가 대학원생처럼 전남대 AI(GPT, Gemini)와 내장 브라우저로 기말 과제의 서버 부분(내 DB 10건, 아카이브 대리물 10건, 내 홈페이지 파일 6개)을 끝까지 수행함. 시험 계정 `aitest`(서버 `/u/aitest/`), 처음 비밀번호는 교수가 직접 넣음. 사이트 파일은 고치지 않음
- 보고서와 기록(사이트에 올리지 않음, `.gitignore`의 `제공 자료/`):
  - `F:\UseAI\박주현 웹사이트\제공 자료\기말과제 AI 체험 20261213\기말과제_AI체험_문제점과개선안.md` — 수행 결과, 막힌 곳 12가지, 문제점 순위, 개선안(12/15 전에 할 것, 도구 고치기, 학생용 AI 사용 안내)
  - 같은 폴더 `homepage\`(서버에 올린 6개 파일 사본), `ai-log\`(전남대 AI 질문과 답 5개, 질문 원문), `surrogates\`(대리물 원본 10개)
- 서버에 남은 것: `aitest`의 홈페이지, 내 DB, 아카이브 자료 1~10번. 사용자 결정(2026. 12. 13.): 학생에게 완성 본보기로 남겨 둠. 학기 뒤 지우려면 교수 화면의 학생 지우기

## 2026. 12. 11. 머리 메뉴와 꼬리말에 '운세' 추가, 운세 한 상 소개 페이지

- 상태: 2026. 12. 12.에 https://refcheck.kr/unse/ 를 올리고 확인한 뒤 푸시함('운세 한 상' 세션).
- 2026. 12. 12. `fortune.html` 고침: 상차림에 '생활 운'을 더하고 갈래마다 한 줄 설명을 붙임. **복채 안내와 계좌 번호는 이 공개 페이지에서 뺌**(검색에 걸리는 공개 페이지라서. 복채 안내는 코드를 받은 사람만 들어가는 운세 한 상 안에만 있음. 사용자가 원하면 다시 넣음).
- 만든 파일: `F:\UseAI\박주현 웹사이트\fortune.html` — '운세 한 상' 소개 페이지(소개, '운세 한 상 열기' 단추, 상차림 11가지, 들어가는 법 3단계, 재미로 본다는 안내, 복채 안내). 뼈대는 `about.html`과 같고 자료 파일은 쓰지 않음. 파일 이름은 README의 '메뉴 이름 = 파일 이름' 규칙대로 메뉴 '운세'의 영어 이름으로 지음
- 머리 메뉴 BK21 바로 뒤에 `<a href="fortune.html">운세</a>` 한 줄을 넣은 파일 28개:
  - `F:\UseAI\박주현 웹사이트\` 아래 24개 — `about.html`, `admin.html`, `advising.html`, `bk21.html`, `booklists.html`, `course.html`, `courses.html`, `gallery.html`, `game-escape-room.html`, `games.html`, `index.html`, `media.html`, `research.html`, `resources.html`, `resources-ai-harness.html`, `resources-ai-local-tools.html`, `resources-ai-picturebook.html`, `resources-ai-ppt.html`, `resources-ai-sound.html`, `resources-ai-video.html`, `resources-book-trailers.html`, `resources-lis-videos.html`, `surveys.html`, `upload.html`
  - `F:\UseAI\박주현 웹사이트\materials\metadata-2026-2\final-project\` 아래 4개 — `builder.html`, `index.html`, `sql-guide.html`, `start.html`(`<base href="../../../">`가 있어 주소는 루트와 같게 `fortune.html`)
  - 메뉴가 없는 `404.html`, `cv.html`, `en.html`은 그대로 둠
- `F:\UseAI\박주현 웹사이트\assets\js\layout.js` — 꼬리말 바로가기의 BK21 자료실 다음에 '운세' 추가
- `F:\UseAI\박주현 웹사이트\assets\css\style.css` — 메뉴가 아홉 개로 늘어 창 너비 801~875px에서 머리 메뉴가 옆으로 넘쳐(가로 스크롤) 접는 메뉴로 바뀌는 기준을 800px → 880px로 올림(같은 기준을 쓰는 세 곳). 내장 브라우저에서 840px(접힘, 넘침 없음)과 882px(펼침, 넘침 없음) 확인
- 점검: `python tools/check-site.py` 오류 0건, 경고 22건(모두 전부터 있던 media.json 확인 중 항목 등). Windows에서는 `PYTHONUTF8=1`을 주어야 출력이 깨지지 않음
- 커밋에는 위 파일만 담음. 작업 폴더에 줄바꿈만 바뀐 채 남아 있던 21개 파일(`cv.html`, `data\*.json` 등)은 건드리지 않고 그대로 둠

## 2026. 12. 10. 옛 광주교도소 정책토론회(2026. 10. 30.) 포스터

- `F:\UseAI\박주현 웹사이트\assets\img\media\2026-10-30-old-gwangju-prison-forum-poster.jpg` — NGTV 기사(http://www.ngtv.tv/news/articleView.html?idxno=126187)에 실린 행사 포스터(582×826). 다른 참여자 얼굴 사진이 있는 프로그램 면은 올리지 않음
- `F:\UseAI\박주현 웹사이트\data\media.json` — 그 토론회 기록에 포스터와 기사 링크를 넣고, 행사 이름, 역할(기조발제), 장소(저스티스홀)를 포스터와 프로그램대로 고침

## 2026. 12. 10. 『도서관이야기』 2020년 칼럼 연재 정리

- 확인: 국립어린이청소년도서관 월간 『도서관이야기』 2019~2021년 30개 호의 차례와 필자란을 모두 읽음. '도서관 속 이야기(국외)' 꼭지는 2019년 노지윤, 2020년 1·2월호~12월호 10개 호 박주현, 2021년 이승민 등이 씀. 2019년과 2021년에는 박주현 글 없음.
- '국외 도서관 소식'도 박주현이 씀(사용자 확인 2026. 12. 10., 잡지에는 필자 표기 없음). 2020년 10개 호 차례에 모두 있음. 처음에 사이트 기록에서 뺐다가 다시 넣음.
- 원본(사이트에 올리지 않음, `.gitignore`의 `제공 자료/`):
  - `F:\UseAI\박주현 웹사이트\제공 자료\도서관이야기 원고\2020 전체호\` — 2020년 10개 호 전체 PDF(약 450MB, 국립어린이청소년도서관 누리집에서 받음)
  - `F:\UseAI\박주현 웹사이트\제공 자료\도서관이야기 원고\2020 원고 발췌\` — 호마다 표지 1쪽과 원고 3펼침면만 떼어 낸 PDF 10개
  - `F:\UseAI\박주현 웹사이트\제공 자료\도서관이야기 원고\박주현_도서관이야기_2020_연재 원고 모음.pdf` — 위 10편을 한 파일로(40쪽)
  - `F:\UseAI\박주현 웹사이트\제공 자료\도서관이야기 원고\표지 2020\` — 누리집 표지 원본 10장
  - `F:\UseAI\박주현 웹사이트\제공 자료\도서관이야기 원고\목록.md` — 호별 제목, 쪽, 공동 필자, 내려받기 주소
- 사이트:
  - `F:\UseAI\박주현 웹사이트\data\media.json` — 2020 항목을 '칼럼 연재 「도서관 속 이야기(국외)」'로 고쳐 씀. 대표(featured)로 올리고 호별 목록 `issues` 필드를 새로 둠
  - `F:\UseAI\박주현 웹사이트\assets\img\media\2020-MM-library-story-cover.jpg` — 표지 10장(대표 카드는 3월호 표지)
  - `F:\UseAI\박주현 웹사이트\media.html`, `assets\js\media.js`, `assets\css\style.css` — '연재 칼럼' 구역(표지 격자) 추가(사용자 요청으로 '포스터로 보는 발표·토론' 아래에 둠), 대표 카드 최대 6장 → 9장, 연재 표지는 포스터 모음에서 뺌
  - `F:\UseAI\박주현 웹사이트\about.html` — 경력에 '국립어린이청소년도서관 월간 『도서관이야기』 칼럼니스트(2020.1~2020.12)' 추가(CV 페이지도 이 목록을 읽음)
