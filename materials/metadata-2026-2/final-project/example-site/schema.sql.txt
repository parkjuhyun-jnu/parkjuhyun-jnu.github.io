-- ============================================================================
--  기말 과제 따라하기 예시: 한빛시립도서관(가상) 소장 자료 메타데이터
--  메타데이터와아카이빙연구 · 2026학년도 2학기
--
--  KCR(한국목록규칙)의 자료 유형 가운데 다섯 가지를 씁니다.
--    BK 단행본 · SE 연속간행자료 · MF 마이크로자료 · MP 지도자료 · VM 영상자료
--  유형마다 2건씩 모두 10건입니다.
--  단행본 2건은 (사)어린이도서연구회 추천 목록의 서지(책이름, 지은이, 출판사, 펴낸해, 쪽수)를 썼고,
--  나머지 8건과 분류기호, 청구기호, 등록번호, 주제어는 수업용으로 만든 가상의 값입니다.
--
--  이 파일 하나를 SQLite에 통째로 실행하면 예시 DB가 만들어집니다(다시 실행해도 됩니다).
--  수업 서버(학생 실습실 → B SQL 실습실 → 내 DB)는 한 번에 30문장까지 실행하므로
--  아래 ── 1 ~ ── 5 를 단계마다 나눠 붙여 넣으세요(따라하기 페이지의 1~4단계).
-- ============================================================================

PRAGMA foreign_keys = ON;

DROP VIEW  IF EXISTS v_rec;
DROP TABLE IF EXISTS holding;
DROP TABLE IF EXISTS video;
DROP TABLE IF EXISTS map;
DROP TABLE IF EXISTS micro;
DROP TABLE IF EXISTS serial;
DROP TABLE IF EXISTS mono;
DROP TABLE IF EXISTS rec_subject;
DROP TABLE IF EXISTS rec_agent;
DROP TABLE IF EXISTS rec;
DROP TABLE IF EXISTS mtype;

-- ── 1. 통제 어휘: 자료 유형 ─────────────────────────────────────────────────
CREATE TABLE mtype (
  code TEXT PRIMARY KEY,               -- 식별자에 들어가는 두 글자
  name TEXT NOT NULL UNIQUE,           -- 자료 유형 이름
  kcr  TEXT NOT NULL                   -- KCR에서 이 유형을 다루는 곳(설명)
);
INSERT INTO mtype VALUES
 ('BK', '단행본',       '단행본(도서)'),
 ('SE', '연속간행자료', '연속간행자료(잡지·신문·소식지)'),
 ('MF', '마이크로자료', '마이크로자료(마이크로필름·마이크로피시)'),
 ('MP', '지도자료',     '지도자료(지도·지도첩·지구의)'),
 ('VM', '영상자료',     '영상자료(DVD·비디오·영화)');

-- ── 2. 공통 요소: 모든 유형이 쓰는 레코드 ───────────────────────────────────
CREATE TABLE rec (
  id        TEXT PRIMARY KEY
            CHECK (id GLOB 'PL-[A-Z][A-Z]-[0-9][0-9][0-9]'),        -- 식별자 규칙
  type      TEXT NOT NULL REFERENCES mtype(code),                  -- 자료 유형(통제 어휘)
  title     TEXT NOT NULL,                                         -- 본표제
  subtitle  TEXT,                                                  -- 표제관련정보
  resp      TEXT,                                                  -- 책임표시(자료에 적힌 그대로)
  edition   TEXT,                                                  -- 판사항
  pub_place TEXT,                                                  -- 발행지
  publisher TEXT NOT NULL,                                         -- 발행처
  pub_year  INTEGER NOT NULL CHECK (pub_year BETWEEN 1800 AND 2030), -- 발행년
  extent    TEXT NOT NULL,                                         -- 수량(형태사항)
  dims      TEXT,                                                  -- 크기
  lang      TEXT NOT NULL DEFAULT 'kor'
            CHECK (lang IN ('kor', 'eng', 'jpn', 'chi', 'mul')),   -- 언어(ISO 639-2)
  audience  TEXT NOT NULL
            CHECK (audience IN ('아동', '청소년', '일반')),         -- 이용 대상(통제 어휘)
  kdc       TEXT,                                                  -- KDC 분류기호
  std_no    TEXT,                                                  -- 표준번호(ISBN, ISSN)
  note      TEXT,                                                  -- 주기
  CHECK (substr(id, 4, 2) = type)                                  -- 식별자 속 유형 = 자료 유형
);

-- 반복 요소 1: 사람·기관과 역할
CREATE TABLE rec_agent (
  rec_id TEXT NOT NULL REFERENCES rec(id) ON DELETE CASCADE,
  seq    INTEGER NOT NULL,                                          -- 적힌 순서
  name   TEXT NOT NULL,
  role   TEXT NOT NULL CHECK (role IN ('지은이', '그린이', '옮긴이', '엮은이', '감독', '제작', '발행')),
  PRIMARY KEY (rec_id, seq)
);

-- 반복 요소 2: 주제어
CREATE TABLE rec_subject (
  rec_id TEXT NOT NULL REFERENCES rec(id) ON DELETE CASCADE,
  term   TEXT NOT NULL,
  PRIMARY KEY (rec_id, term)
);

-- ── 3. 유형별 요소: 유형마다 하나씩, 레코드와 1:1 ───────────────────────────
CREATE TABLE mono (                      -- 단행본
  rec_id TEXT PRIMARY KEY REFERENCES rec(id) ON DELETE CASCADE,
  pages  INTEGER NOT NULL CHECK (pages > 0),                        -- 쪽수
  illus  TEXT NOT NULL CHECK (illus IN ('있음', '없음')),            -- 삽화
  series TEXT                                                       -- 총서
);
CREATE TABLE serial (                    -- 연속간행자료
  rec_id    TEXT PRIMARY KEY REFERENCES rec(id) ON DELETE CASCADE,
  frequency TEXT NOT NULL CHECK (frequency IN ('일간', '주간', '월간', '격월간', '계간', '반년간', '연간')),
  issue     TEXT NOT NULL,                                          -- 권호(이 레코드가 기술하는 호)
  first_year INTEGER                                                -- 창간 연도
);
CREATE TABLE micro (                     -- 마이크로자료
  rec_id    TEXT PRIMARY KEY REFERENCES rec(id) ON DELETE CASCADE,
  form      TEXT NOT NULL CHECK (form IN ('릴', '피시', '카드')),      -- 형태
  polarity  TEXT NOT NULL CHECK (polarity IN ('양화', '음화')),       -- 극성
  original  TEXT NOT NULL                                             -- 원자료(무엇을 찍었는가)
);
CREATE TABLE map (                       -- 지도자료
  rec_id     TEXT PRIMARY KEY REFERENCES rec(id) ON DELETE CASCADE,
  scale      TEXT NOT NULL,                                          -- 축척(적힌 대로)
  scale_den  INTEGER CHECK (scale_den > 0),                         -- 축척 분모(검색용 숫자)
  projection TEXT,                                                  -- 도법
  area       TEXT NOT NULL                                           -- 나타낸 지역
);
CREATE TABLE video (                     -- 영상자료
  rec_id   TEXT PRIMARY KEY REFERENCES rec(id) ON DELETE CASCADE,
  minutes  INTEGER NOT NULL CHECK (minutes > 0),                    -- 재생 시간(분)
  medium   TEXT NOT NULL CHECK (medium IN ('DVD', '블루레이', '파일')),
  rating   TEXT NOT NULL CHECK (rating IN ('전체', '12세', '15세', '청소년관람불가')),
  captions TEXT                                                     -- 자막
);

-- ── 4. 소장 사항(반복): 실물 한 점마다 한 행 ────────────────────────────────
CREATE TABLE holding (
  reg_no  TEXT PRIMARY KEY,                                         -- 등록번호
  rec_id  TEXT NOT NULL REFERENCES rec(id) ON DELETE CASCADE,
  call_no TEXT NOT NULL,                                            -- 청구기호
  room    TEXT NOT NULL CHECK (room IN ('종합자료실', '어린이자료실', '연속간행물실', '지역자료실', '멀티미디어실')),
  status  TEXT NOT NULL CHECK (status IN ('대출가능', '대출중', '열람만', '보존'))
);

-- ── 5. 레코드 10건 ──────────────────────────────────────────────────────────
PRAGMA foreign_keys = ON;   -- 서버 실습실은 실행할 때마다 새로 연결하므로 넣을 때마다 켭니다
INSERT INTO rec (id, type, title, subtitle, resp, edition, pub_place, publisher, pub_year, extent, dims, lang, audience, kdc, std_no, note) VALUES
 ('PL-BK-001', 'BK', '기소영의 친구들', NULL, '정은주 글 ; 해랑 그림', NULL, '파주', '사계절', 2022, '152쪽', NULL, 'kor', '아동', '813.8', NULL, '(사)어린이도서연구회 추천 도서(11세부터)'),
 ('PL-BK-002', 'BK', '100만 번 산 고양이', NULL, '사노 요코 글, 그림 ; 김난주 옮김', NULL, '서울', '비룡소', 2002, '31쪽', NULL, 'kor', '아동', '833.8', NULL, '원작은 일본어 그림책'),
 ('PL-SE-001', 'SE', '계간 한빛문학', NULL, '한빛문학회 엮음', NULL, '한빛시', '한빛문학회', 2026, '1책(180쪽)', '23cm', 'kor', '일반', '810.5', NULL, '가상 자료. 2026년 겨울호를 기술'),
 ('PL-SE-002', 'SE', '한빛시 소식', '시민과 함께 만드는 시정 소식지', '한빛시청', NULL, '한빛시', '한빛시청', 2026, '1책(24쪽)', '26cm', 'kor', '일반', '350.5', NULL, '가상 자료. 2026년 12월호를 기술'),
 ('PL-MF-001', 'MF', '한빛일보', NULL, NULL, NULL, '한빛시', '한빛일보사', 1960, '1릴', '35mm', 'kor', '일반', '071.1', NULL, '가상 자료. 원본 신문을 마이크로필름으로 찍은 것'),
 ('PL-MF-002', 'MF', '한빛군 행정 문서철', '1950년대', '한빛군청', NULL, '한빛군', '한빛군청', 1958, '24매', '105x148mm', 'kor', '일반', '359.1', NULL, '가상 자료. 원본은 시 기록관 소장'),
 ('PL-MP-001', 'MP', '한빛시 관광 안내도', NULL, '한빛시청 관광과', '2025년판', '한빛시', '한빛시청', 2025, '지도 1매', '60x84cm', 'kor', '일반', '981.1', NULL, '가상 자료'),
 ('PL-MP-002', 'MP', '한빛시 주변 지형도', NULL, '한빛지리정보원', NULL, '한빛시', '한빛지리정보원', 2019, '지도 1매', '46x58cm', 'kor', '일반', '981.1', NULL, '가상 자료. 등고선 지형도'),
 ('PL-VM-001', 'VM', '한빛시 사람들', '골목에서 만난 이웃 이야기', '한빛시청 제작', NULL, '한빛시', '한빛시청', 2024, '비디오디스크 1매(52분)', '12cm', 'kor', '일반', '688.6', NULL, '가상 자료. 다큐멘터리'),
 ('PL-VM-002', 'VM', '책 읽는 마을', NULL, '김하늘 감독', NULL, '서울', '하늘필름', 2023, '비디오디스크 1매(88분)', '12cm', 'kor', '청소년', '688.4', NULL, '가상 자료. 극영화');

INSERT INTO rec_agent (rec_id, seq, name, role) VALUES
 ('PL-BK-001', 1, '정은주', '지은이'), ('PL-BK-001', 2, '해랑', '그린이'),
 ('PL-BK-002', 1, '사노 요코', '지은이'), ('PL-BK-002', 2, '사노 요코', '그린이'), ('PL-BK-002', 3, '김난주', '옮긴이'),
 ('PL-SE-001', 1, '한빛문학회', '엮은이'),
 ('PL-SE-002', 1, '한빛시청', '발행'),
 ('PL-MF-001', 1, '한빛일보사', '발행'), ('PL-MF-001', 2, '한빛시립도서관', '제작'),
 ('PL-MF-002', 1, '한빛군청', '발행'), ('PL-MF-002', 2, '한빛시립도서관', '제작'),
 ('PL-MP-001', 1, '한빛시청 관광과', '제작'),
 ('PL-MP-002', 1, '한빛지리정보원', '제작'),
 ('PL-VM-001', 1, '한빛시청', '제작'),
 ('PL-VM-002', 1, '김하늘', '감독'), ('PL-VM-002', 2, '하늘필름', '제작');

INSERT INTO rec_subject (rec_id, term) VALUES
 ('PL-BK-001', '한국 동화'), ('PL-BK-001', '우정'),
 ('PL-BK-002', '그림책'), ('PL-BK-002', '일본 그림책'),
 ('PL-SE-001', '한국 문학'), ('PL-SE-001', '한빛시'),
 ('PL-SE-002', '한빛시'), ('PL-SE-002', '시정 소식'),
 ('PL-MF-001', '한빛시'), ('PL-MF-001', '신문'),
 ('PL-MF-002', '한빛시'), ('PL-MF-002', '행정 기록'),
 ('PL-MP-001', '한빛시'), ('PL-MP-001', '관광'),
 ('PL-MP-002', '한빛시'), ('PL-MP-002', '지형'),
 ('PL-VM-001', '한빛시'), ('PL-VM-001', '지역 공동체'),
 ('PL-VM-002', '독서'), ('PL-VM-002', '지역 공동체');

INSERT INTO mono   VALUES ('PL-BK-001', 152, '있음', NULL), ('PL-BK-002', 31, '있음', NULL);
INSERT INTO serial VALUES ('PL-SE-001', '계간', '2026년 겨울호(통권 48호)', 2014),
                          ('PL-SE-002', '월간', '2026년 12월호(통권 312호)', 2001);
INSERT INTO micro  VALUES ('PL-MF-001', '릴', '음화', '한빛일보 1960.1.1–1960.6.30'),
                          ('PL-MF-002', '피시', '양화', '한빛군청 행정 문서철 1955–1959');
INSERT INTO map    VALUES ('PL-MP-001', '1:20,000', 20000, NULL, '한빛시 시가지'),
                          ('PL-MP-002', '1:50,000', 50000, '횡축 메르카토르 도법', '한빛시와 주변');
INSERT INTO video  VALUES ('PL-VM-001', 52, 'DVD', '전체', '한국어'),
                          ('PL-VM-002', 88, 'DVD', '12세', '한국어, 영어');

INSERT INTO holding (reg_no, rec_id, call_no, room, status) VALUES
 ('HB0000101', 'PL-BK-001', '아 813.8-정', '어린이자료실', '대출중'),
 ('HB0000102', 'PL-BK-001', '아 813.8-정 c.2', '어린이자료실', '대출가능'),
 ('HB0000103', 'PL-BK-002', '아 833.8-사', '어린이자료실', '대출가능'),
 ('HB0000201', 'PL-SE-001', '810.5-한빛', '연속간행물실', '열람만'),
 ('HB0000202', 'PL-SE-002', '지 350.5-한빛', '지역자료실', '대출가능'),
 ('HB0000301', 'PL-MF-001', 'MF 071.1-한빛 1960', '지역자료실', '열람만'),
 ('HB0000302', 'PL-MF-002', 'MF 359.1-한빛', '지역자료실', '보존'),
 ('HB0000401', 'PL-MP-001', '지 981.1-한빛', '지역자료실', '대출가능'),
 ('HB0000402', 'PL-MP-002', '지 981.1-한빛 지형', '지역자료실', '열람만'),
 ('HB0000501', 'PL-VM-001', 'DVD 688.6-한빛', '멀티미디어실', '대출가능'),
 ('HB0000502', 'PL-VM-002', 'DVD 688.4-김', '멀티미디어실', '대출중');
