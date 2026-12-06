-- ============================================================================
--  기말 과제 따라하기 예시 질의: 한빛시립도서관(가상)
--  public-library-example.sql 을 먼저 실행한 DB에서 하나씩 실행합니다.
--  [번호]는 따라하기 페이지의 단계 번호입니다.
-- ============================================================================

-- [4-1] 품질 검사: 유형별 요소가 빠진 레코드 (0행이면 통과)
SELECT r.id, r.type, r.title
FROM rec r
LEFT JOIN mono   b ON b.rec_id = r.id
LEFT JOIN serial s ON s.rec_id = r.id
LEFT JOIN micro  f ON f.rec_id = r.id
LEFT JOIN map    m ON m.rec_id = r.id
LEFT JOIN video  v ON v.rec_id = r.id
WHERE (r.type = 'BK' AND b.rec_id IS NULL)
   OR (r.type = 'SE' AND s.rec_id IS NULL)
   OR (r.type = 'MF' AND f.rec_id IS NULL)
   OR (r.type = 'MP' AND m.rec_id IS NULL)
   OR (r.type = 'VM' AND v.rec_id IS NULL);

-- [4-2] 품질 검사: 과제 조건(유형 4가지 이상, 한 유형 4건 이하) 확인
SELECT t.name AS 자료유형, COUNT(r.id) AS 레코드수,
       CASE WHEN COUNT(r.id) > 4 THEN '4건 초과' ELSE '통과' END AS 판정
FROM mtype t LEFT JOIN rec r ON r.type = t.code
GROUP BY t.code ORDER BY t.code;

-- [4-3] 품질 검사: 소장 사항이 없는 레코드, 주제어가 없는 레코드 (0행이면 통과)
SELECT r.id, r.title,
       (SELECT COUNT(*) FROM holding h WHERE h.rec_id = r.id) AS 소장수,
       (SELECT COUNT(*) FROM rec_subject s WHERE s.rec_id = r.id) AS 주제어수
FROM rec r
WHERE NOT EXISTS (SELECT 1 FROM holding h WHERE h.rec_id = r.id)
   OR NOT EXISTS (SELECT 1 FROM rec_subject s WHERE s.rec_id = r.id);

-- [5-1] 찾기: 제목이나 주제어에 '한빛'이 들어간 자료
SELECT DISTINCT r.id, t.name AS 유형, r.title AS 본표제
FROM rec r
JOIN mtype t ON t.code = r.type
LEFT JOIN rec_subject s ON s.rec_id = r.id
WHERE r.title LIKE '%한빛%' OR s.term LIKE '%한빛%'
ORDER BY r.id;

-- [5-2] 확인: 레코드 하나의 공통 요소와 사람·주제를 한눈에
SELECT r.id, r.title, r.subtitle, r.resp, r.publisher, r.pub_year, r.extent,
       (SELECT group_concat(a.name || '(' || a.role || ')', '; ')
          FROM rec_agent a WHERE a.rec_id = r.id) AS 사람과역할,
       (SELECT group_concat(s.term, '; ') FROM rec_subject s WHERE s.rec_id = r.id) AS 주제어
FROM rec r
WHERE r.id = 'PL-MF-001';

-- [5-3] 고르기: 어린이가 지금 빌릴 수 있는 자료
SELECT r.id, r.title, h.call_no, h.room
FROM rec r
JOIN holding h ON h.rec_id = r.id
WHERE r.audience = '아동' AND h.status = '대출가능';

-- [5-4] 얻기: '책 읽는 마을'은 어디에 있고 빌릴 수 있나
SELECT r.title, h.reg_no, h.call_no, h.room, h.status
FROM rec r JOIN holding h ON h.rec_id = r.id
WHERE r.title = '책 읽는 마을';

-- [5-5] 탐색: 주제어 '한빛시'로 이어진 자료를 유형별로
SELECT t.name AS 유형, r.pub_year AS 연도, r.title AS 본표제
FROM rec_subject s
JOIN rec r   ON r.id = s.rec_id
JOIN mtype t ON t.code = r.type
WHERE s.term = '한빛시'
ORDER BY r.pub_year;

-- [5-6] 집계: 유형별 레코드 수와 지금 빌릴 수 있는 점수
SELECT t.name AS 유형,
       COUNT(DISTINCT r.id) AS 레코드,
       COUNT(h.reg_no) AS 소장점수,
       SUM(h.status = '대출가능') AS 대출가능
FROM mtype t
JOIN rec r ON r.type = t.code
LEFT JOIN holding h ON h.rec_id = r.id
GROUP BY t.code
ORDER BY 레코드 DESC, t.code;

-- [5-7] 유형별 요소로 찾기: 1:50,000보다 자세한 지도, 60분 이하 영상
SELECT r.id, r.title, m.scale AS 축척 FROM rec r JOIN map m ON m.rec_id = r.id
WHERE m.scale_den <= 50000 ORDER BY m.scale_den;

SELECT r.id, r.title, v.minutes AS 분, v.rating AS 등급 FROM rec r JOIN video v ON v.rec_id = r.id
WHERE v.minutes <= 60;

-- [6] 공통 요소와 유형별 요소를 한 표로: 뷰 만들기
DROP VIEW IF EXISTS v_rec;
CREATE VIEW v_rec AS
SELECT r.id, t.name AS type_name, r.title, r.publisher, r.pub_year, r.extent, r.audience,
       CASE r.type
         WHEN 'BK' THEN b.pages || '쪽, 삽화 ' || b.illus
         WHEN 'SE' THEN s.frequency || ', ' || s.issue
         WHEN 'MF' THEN f.form || ', ' || f.polarity || ', 원자료: ' || f.original
         WHEN 'MP' THEN '축척 ' || m.scale || ', ' || m.area
         WHEN 'VM' THEN v.medium || ', ' || v.minutes || '분, ' || v.rating
       END AS type_detail
FROM rec r
JOIN mtype t ON t.code = r.type
LEFT JOIN mono   b ON b.rec_id = r.id
LEFT JOIN serial s ON s.rec_id = r.id
LEFT JOIN micro  f ON f.rec_id = r.id
LEFT JOIN map    m ON m.rec_id = r.id
LEFT JOIN video  v ON v.rec_id = r.id;

SELECT * FROM v_rec ORDER BY id;

-- [7-1] records.json 만들기: 결과 한 칸을 그대로 복사해 파일로 저장
--       (안쪽 목록을 json( )으로 감싸야 오래된 SQLite에서도 글자가 아닌 배열로 들어갑니다)
SELECT json_group_array(json(rj)) AS records_json FROM (
  SELECT json_object(
    'id', r.id, 'type', t.name, 'title', r.title, 'subtitle', r.subtitle,
    'responsibility', r.resp, 'edition', r.edition,
    'publication', json_object('place', r.pub_place, 'publisher', r.publisher, 'year', r.pub_year),
    'extent', r.extent, 'dimensions', r.dims, 'language', r.lang, 'audience', r.audience,
    'kdc', r.kdc, 'note', r.note,
    'agents', json((SELECT json_group_array(json_object('name', a.name, 'role', a.role))
                 FROM (SELECT * FROM rec_agent WHERE rec_id = r.id ORDER BY seq) a)),
    'subjects', json((SELECT json_group_array(s.term) FROM rec_subject s WHERE s.rec_id = r.id)),
    'typeSpecific', json(CASE r.type
        WHEN 'BK' THEN (SELECT json_object('pages', pages, 'illustrations', illus, 'series', series) FROM mono WHERE rec_id = r.id)
        WHEN 'SE' THEN (SELECT json_object('frequency', frequency, 'issue', issue, 'firstYear', first_year) FROM serial WHERE rec_id = r.id)
        WHEN 'MF' THEN (SELECT json_object('form', form, 'polarity', polarity, 'original', original) FROM micro WHERE rec_id = r.id)
        WHEN 'MP' THEN (SELECT json_object('scale', scale, 'scaleDenominator', scale_den, 'projection', projection, 'area', area) FROM map WHERE rec_id = r.id)
        WHEN 'VM' THEN (SELECT json_object('minutes', minutes, 'medium', medium, 'rating', rating, 'captions', captions) FROM video WHERE rec_id = r.id)
      END),
    'holdings', json((SELECT json_group_array(json_object('regNo', h.reg_no, 'callNo', h.call_no, 'room', h.room, 'status', h.status))
                   FROM holding h WHERE h.rec_id = r.id))
  ) AS rj
  FROM rec r JOIN mtype t ON t.code = r.type
  ORDER BY r.id
);

-- [7-2] records-dc.xml 만들기: 더블린 코어로 덤 다운 (결과 한 칸을 복사해 파일로 저장)
WITH dc(id, ord, el, val) AS (
  SELECT id, 1, 'identifier', id FROM rec
  UNION ALL SELECT id, 1, 'identifier', std_no FROM rec WHERE std_no IS NOT NULL
  UNION ALL SELECT id, 2, 'title', title || coalesce(' : ' || subtitle, '') FROM rec
  UNION ALL SELECT rec_id, 3, CASE WHEN role IN ('지은이', '감독', '엮은이') THEN 'creator' ELSE 'contributor' END, name
            FROM rec_agent WHERE role <> '발행'
  UNION ALL SELECT id, 4, 'publisher', publisher FROM rec
  UNION ALL SELECT id, 5, 'date', CAST(pub_year AS TEXT) FROM rec
  UNION ALL SELECT r.id, 6, 'type', t.name FROM rec r JOIN mtype t ON t.code = r.type
  UNION ALL SELECT id, 7, 'format', extent || coalesce(', ' || dims, '') FROM rec
  UNION ALL SELECT id, 8, 'language', lang FROM rec
  UNION ALL SELECT rec_id, 9, 'subject', term FROM rec_subject
  UNION ALL SELECT id, 10, 'subject', 'KDC ' || kdc FROM rec WHERE kdc IS NOT NULL
  UNION ALL SELECT id, 11, 'description', note FROM rec WHERE note IS NOT NULL
  UNION ALL SELECT rec_id, 12, 'source', original FROM micro
  UNION ALL SELECT rec_id, 13, 'coverage', area FROM map
),
lines AS (
  SELECT id, ord, '    <dc:' || el || '>'
         || replace(replace(replace(val, '&', '&amp;'), '<', '&lt;'), '>', '&gt;')
         || '</dc:' || el || '>' AS line
  FROM dc WHERE val IS NOT NULL
),
recs AS (
  SELECT id, '  <record>' || char(10) || group_concat(line, char(10)) || char(10) || '  </record>' AS x
  FROM (SELECT * FROM lines ORDER BY id, ord) GROUP BY id
)
SELECT '<?xml version="1.0" encoding="UTF-8"?>' || char(10)
    || '<records xmlns:dc="http://purl.org/dc/elements/1.1/">' || char(10)
    || group_concat(x, char(10)) || char(10) || '</records>' AS records_dc_xml
FROM (SELECT * FROM recs ORDER BY id);
