<?php
// B 실습(SQL 실습실)의 문제, 단계별 힌트, 정답, 채점 기준.
// hints: 단계별 힌트(1단계는 어디를 볼지, 2단계는 쓸 SQL 구문, 3단계는 빈칸만 남긴 SQL).
// answer: 학생 결과와 비교할 SQL(여러 개면 그 가운데 하나와 같으면 정답). ordered: 순서까지 같아야 하는지.
// check: 학생 DB 상태를 보는 SQL(1이면 완료). :user 자리에는 학생 아이디가 들어갑니다.
// solution: 화면의 [정답 보기]에 보이는 SQL. 없으면 answer의 첫 SQL을 줄을 나눠 보입니다.
// 2026. 12. 13.: 힌트를 단계로 나누고 [정답 보기]를 더함. 출석 평가(quiz.php)는 B1, B2 문제에서 냅니다.

const SQL_SETS = [
    'catalog' => ['title' => 'B1 목록 DB에 묻기', 'mode' => 'catalog',
        'intro' => '서버의 catalog.db에는 권장도서 2,175권이 book 테이블에 들어 있습니다. 읽기만 할 수 있습니다. 3강에서 배운 SELECT로 물어보세요.',
        'starter' => "SELECT * FROM book LIMIT 5;"],
    'norm' => ['title' => 'B2 지은이 칸 나누기(정규화)', 'mode' => 'catalog',
        'intro' => "book.author 칸에는 '정은주 글 | 해랑 그림'처럼 여러 사람과 역할이 한 칸에 뭉쳐 있습니다. 이것을 사람(person) 표와 역할 기록(credit) 표로 나눠 두었습니다. role 표에는 역할마다 MARC 역할 부호가 있습니다.",
        'starter' => "SELECT b.id, b.title, b.author, p.name, c.role\nFROM book b\nJOIN credit c ON c.book_id = b.id\nJOIN person p ON p.person_id = c.person_id\nWHERE b.id = 2;"],
    'shared' => ['title' => 'B3 함께 쓰는 DB에 기록 넣기', 'mode' => 'shared',
        'intro' => '우리 반 모두가 하나의 reading_log 테이블에 기록을 넣습니다. 내가 넣은 기록이 친구 화면에도 바로 나타납니다. 넣기(INSERT)와 읽기(SELECT)만 됩니다. student 칸은 서버가 내 아이디로 채웁니다.',
        'starter' => "-- 책 번호(book_id)는 B1에서 찾아 두세요\nINSERT INTO reading_log (book_id, tag, note)\nVALUES (2, '고양이', '백만 번 다시 태어나는 이야기');\n\nSELECT * FROM reading_log ORDER BY id DESC LIMIT 10;"],
    'mydb' => ['title' => 'B4 내 DB 만들고 고치기', 'mode' => 'mydb',
        'intro' => '나만 쓰는 DB(목록 DB의 복사본)입니다. CREATE, INSERT, UPDATE, DELETE, ALTER를 마음껏 해 보세요. 망가지면 [처음으로 되돌리기]를 누르면 됩니다.',
        'starter' => "SELECT name, type FROM sqlite_master ORDER BY type, name;"],
];

/** 출석 평가에 내는 문제 묶음 */
const QUIZ_SETS = ['catalog', 'norm'];

const SQL_EXERCISES = [
    // ---------- B1 목록 DB에 묻기 ----------
    ['id' => 'c1', 'set' => 'catalog', 'ask' => '목록에 책이 모두 몇 권인지 세어 보세요.',
        'hints' => ['book 표에는 책 한 권이 한 줄로 들어 있습니다. 그러니 줄 수를 세면 책 수가 됩니다.',
            '줄 수는 COUNT(*)로 셉니다. 조건이 없으니 WHERE는 쓰지 않습니다.',
            "SELECT COUNT(*) FROM ____;   ← 빈칸에 표 이름"],
        'answer' => ["SELECT COUNT(*) FROM book"]],
    ['id' => 'c2', 'set' => 'catalog', 'ask' => "연령(age)이 '7세부터'이고 갈래(genre)가 '그림책'인 책은 몇 권인가요?",
        'hints' => ['조건이 두 개입니다. age 칸과 genre 칸이 둘 다 맞아야 합니다.',
            "두 조건은 WHERE 조건1 AND 조건2 로 잇습니다. 글자 값은 작은따옴표로 감쌉니다: age = '7세부터'",
            "SELECT COUNT(*) FROM book WHERE age = '7세부터' AND genre = '____';"],
        'answer' => ["SELECT COUNT(*) FROM book WHERE age = '7세부터' AND genre = '그림책'"]],
    ['id' => 'c3', 'set' => 'catalog', 'ask' => "책이름(title)에 '고양이'가 들어간 책의 책이름과 펴낸해(pub_year)를 보이세요.",
        'hints' => ["'들어간'은 책이름 전체가 '고양이'와 같다는 뜻이 아니라 일부에 '고양이'가 있다는 뜻입니다. 그래서 = 대신 LIKE를 씁니다.",
            "LIKE에서 % 는 '아무 글자나 몇 개든'이라는 뜻입니다. '%고양이%'는 앞뒤에 무엇이 붙어도 됩니다. 보일 칸은 title, pub_year 두 개입니다.",
            "SELECT title, pub_year FROM book WHERE title LIKE '____';"],
        'answer' => ["SELECT title, pub_year FROM book WHERE title LIKE '%고양이%'"]],
    ['id' => 'c4', 'set' => 'catalog', 'ask' => '2020년이나 그 뒤에 펴낸 책은 몇 권인가요?',
        'hints' => ['pub_year 칸이 2020과 같거나 2020보다 큰 책을 셉니다.',
            "'크거나 같다'는 >= 로 씁니다. 답이 550과 549 두 가지로 나올 수 있는데 둘 다 정답입니다. 왜 둘로 나뉘는지는 C10에서 봅니다.",
            "SELECT COUNT(*) FROM book WHERE pub_year ____ 2020;"],
        'answer' => ["SELECT COUNT(*) FROM book WHERE pub_year >= 2020", "SELECT COUNT(*) FROM book WHERE typeof(pub_year) = 'integer' AND pub_year >= 2020"]],
    ['id' => 'c5', 'set' => 'catalog', 'ask' => '출판사(publisher)별로 책이 몇 권인지 세어, 많은 순서로 다섯 곳의 출판사 이름과 권수를 보이세요.', 'ordered' => true,
        'hints' => ['세 단계입니다. ① 출판사마다 묶어 세고(GROUP BY) ② 권수가 많은 순서로 줄 세우고(ORDER BY … DESC) ③ 위에서 다섯 줄만 봅니다(LIMIT 5).',
            "SELECT publisher, COUNT(*) FROM book GROUP BY publisher 까지 실행해 보면 출판사마다 권수가 나옵니다. 여기에 ORDER BY와 LIMIT을 붙입니다.",
            "SELECT publisher, COUNT(*) FROM book GROUP BY publisher ORDER BY COUNT(*) ____ LIMIT 5;"],
        'answer' => ["SELECT publisher, COUNT(*) FROM book GROUP BY publisher ORDER BY COUNT(*) DESC LIMIT 5"]],
    ['id' => 'c6', 'set' => 'catalog', 'ask' => '갈래(genre)마다 몇 권인지 보이세요. 순서는 상관없습니다.',
        'hints' => ["'갈래마다'는 genre 값이 같은 책끼리 묶는다는 뜻입니다.",
            'GROUP BY genre 로 묶고, 묶음마다 COUNT(*)로 셉니다. 보일 칸은 genre와 권수입니다.',
            "SELECT genre, COUNT(*) FROM book GROUP BY ____;"],
        'answer' => ["SELECT genre, COUNT(*) FROM book GROUP BY genre"]],
    ['id' => 'c7', 'set' => 'catalog', 'ask' => '1990년보다 먼저 펴낸 책의 책이름과 펴낸해를 보이세요.',
        'hints' => ["'1990년보다 먼저'는 pub_year가 1990보다 작다는 뜻입니다. 1990년은 들어가지 않습니다.",
            '작다는 < 로 씁니다. 보일 칸은 title과 pub_year입니다.',
            "SELECT title, pub_year FROM book WHERE ____ < 1990;"],
        'answer' => ["SELECT title, pub_year FROM book WHERE pub_year < 1990"]],
    ['id' => 'c8', 'set' => 'catalog', 'ask' => '쪽수(pages) 칸에 숫자가 아닌 글자가 섞인 책은 몇 권인가요? 그런 값을 몇 개 직접 보고, 왜 생겼는지 생각해 보세요.',
        'hints' => ["pages 칸은 글자(TEXT) 칸이라서 '160, 168'(두 권짜리)이나 '150 내외'처럼 숫자 아닌 글자가 섞인 값이 있습니다.",
            "GLOB은 LIKE와 비슷한데, [^0-9]처럼 '숫자가 아닌 글자 하나'를 쓸 수 있습니다. pages GLOB '*[^0-9]*' 는 '어딘가에 숫자 아닌 글자가 하나라도 있다'는 뜻입니다.",
            "SELECT COUNT(*) FROM book WHERE pages GLOB '____';   그다음 COUNT(*) 대신 pages를 SELECT 해서 값을 직접 봅니다."],
        'answer' => ["SELECT COUNT(*) FROM book WHERE pages GLOB '*[^0-9]*'"]],
    ['id' => 'c9', 'set' => 'catalog', 'ask' => '연령(age)별로 평균 쪽수를 구하세요. 숫자로만 된 쪽수만 셉니다.',
        'hints' => ['연령마다 묶고(GROUP BY age) 평균(AVG)을 냅니다. 글자가 섞인 쪽수는 C8의 조건을 뒤집어(NOT GLOB) 뺍니다.',
            "pages는 글자 칸이라서 CAST(pages AS INTEGER)로 숫자로 바꿔 평균을 냅니다. 조건은 WHERE pages NOT GLOB '*[^0-9]*' 입니다.",
            "SELECT age, AVG(CAST(pages AS INTEGER)) FROM book WHERE pages NOT GLOB '*[^0-9]*' GROUP BY ____;"],
        'answer' => ["SELECT age, AVG(CAST(pages AS INTEGER)) FROM book WHERE pages NOT GLOB '*[^0-9]*' GROUP BY age", "SELECT age, AVG(pages) FROM book WHERE pages NOT GLOB '*[^0-9]*' GROUP BY age"]],
    ['id' => 'c10', 'set' => 'catalog', 'ask' => '펴낸해(pub_year)가 정수가 아닌 책의 번호, 책이름, 펴낸해를 보이세요. c4의 답이 둘로 나뉜 까닭입니다.',
        'hints' => ["typeof(값)은 그 값이 실제로 어떤 자료형(integer, text, null)으로 들어 있는지 알려 줍니다. pub_year에는 '2010-2016'처럼 글자로 들어간 값과 비어 있는 값이 있습니다.",
            "'정수가 아니다'는 typeof(pub_year) <> 'integer' 입니다. 비어 있는(NULL) 값도 정수가 아니므로 함께 나옵니다. 보일 칸은 id, title, pub_year입니다.",
            "SELECT id, title, pub_year FROM book WHERE typeof(pub_year) ____ 'integer';"],
        'answer' => ["SELECT id, title, pub_year FROM book WHERE typeof(pub_year) <> 'integer'"]],

    // ---------- B2 지은이 칸 나누기 ----------
    ['id' => 'n1', 'set' => 'norm', 'ask' => '사람(person) 표에는 몇 명이 있나요? 역할 기록(credit) 표에는 몇 건이 있나요? 두 수를 한 줄에 보이세요.',
        'hints' => ['두 표의 줄 수를 각각 세어 한 줄에 나란히 놓습니다.',
            '괄호 안에 SELECT를 넣으면(하위 질의) 그 결과를 값 하나처럼 쓸 수 있습니다. SELECT (하위 질의1), (하위 질의2) 모양입니다.',
            "SELECT (SELECT COUNT(*) FROM person), (SELECT COUNT(*) FROM ____);"],
        'answer' => ["SELECT (SELECT COUNT(*) FROM person), (SELECT COUNT(*) FROM credit)"]],
    ['id' => 'n2', 'set' => 'norm', 'ask' => "'권정생'이 글(role = '글')을 쓴 책의 책이름을 모두 보이세요.",
        'hints' => ['이름은 person 표, 역할은 credit 표, 책이름은 book 표에 있습니다. credit 표가 책과 사람을 잇는 다리입니다(credit.book_id = book.id, credit.person_id = person.person_id).',
            "세 표를 JOIN으로 잇습니다: FROM book b JOIN credit c ON c.book_id = b.id JOIN person p ON p.person_id = c.person_id. 조건은 이름과 역할 두 가지입니다.",
            "SELECT b.title FROM book b JOIN credit c ON c.book_id = b.id JOIN person p ON p.person_id = c.person_id WHERE p.name = '권정생' AND c.role = '____';"],
        'answer' => ["SELECT b.title FROM book b JOIN credit c ON c.book_id = b.id JOIN person p ON p.person_id = c.person_id WHERE p.name = '권정생' AND c.role = '글'"]],
    ['id' => 'n3', 'set' => 'norm', 'ask' => "그림(role = '그림')을 맡은 책이 가장 많은 사람 세 명의 이름과 권수를 많은 순서로 보이세요.", 'ordered' => true,
        'hints' => ["credit 표에서 role이 '그림'인 기록만 남기고, 사람마다 묶어 셉니다. 이름을 보려면 person 표를 잇습니다.",
            "WHERE c.role = '그림' → GROUP BY p.person_id → ORDER BY COUNT(*) DESC → LIMIT 3 순서로 씁니다.",
            "SELECT p.name, COUNT(*) FROM credit c JOIN person p ON p.person_id = c.person_id WHERE c.role = '그림' GROUP BY p.person_id ORDER BY COUNT(*) DESC LIMIT ____;"],
        'answer' => ["SELECT p.name, COUNT(*) FROM credit c JOIN person p ON p.person_id = c.person_id WHERE c.role = '그림' GROUP BY p.person_id ORDER BY COUNT(*) DESC LIMIT 3"]],
    ['id' => 'n4', 'set' => 'norm', 'ask' => '한 사람이 글과 그림을 모두 맡은 책은 몇 권인가요?',
        'hints' => ["같은 책, 같은 사람의 기록이 credit 표에 '글' 한 줄, '그림' 한 줄로 따로 있습니다. credit 표를 두 번 불러(a, b) 두 줄을 짝 짓습니다.",
            "FROM credit a JOIN credit b ON a.book_id = b.book_id AND a.person_id = b.person_id WHERE a.role = '글' AND b.role = '그림'. 책 수를 세므로 COUNT(DISTINCT a.book_id)를 씁니다.",
            "SELECT COUNT(DISTINCT a.book_id) FROM credit a JOIN credit b ON a.book_id = b.book_id AND a.person_id = b.person_id WHERE a.role = '글' AND b.role = '____';"],
        'answer' => ["SELECT COUNT(DISTINCT a.book_id) FROM credit a JOIN credit b ON a.book_id = b.book_id AND a.person_id = b.person_id WHERE a.role = '글' AND b.role = '그림'"]],
    ['id' => 'n5', 'set' => 'norm', 'ask' => "옮긴이(role = '옮김')가 있는 책, 곧 번역서는 몇 권인가요?",
        'hints' => ["credit 표에서 role이 '옮김'인 기록을 찾습니다.",
            '한 책에 옮긴이가 두 사람일 수 있습니다. 그래서 기록 수가 아니라 책 번호를 겹치지 않게 셉니다: COUNT(DISTINCT book_id).',
            "SELECT COUNT(DISTINCT book_id) FROM credit WHERE role = '____';"],
        'answer' => ["SELECT COUNT(DISTINCT book_id) FROM credit WHERE role = '옮김'"]],
    ['id' => 'n6', 'set' => 'norm', 'ask' => "지은이 칸에서 '이현'으로 찾은 책 수와, 사람 표에서 이름이 정확히 '이현'인 사람이 이름을 올린 책 수를 한 줄에 보이세요. 두 수가 왜 다른가요?",
        'hints' => ["book.author LIKE '%이현%'은 '이현주', '이현아'처럼 이름에 '이현'이 들어간 다른 사람도 찾습니다. 사람 표에서는 이름이 정확히 '이현'인 사람만 찾을 수 있습니다.",
            '두 수를 하위 질의 두 개로 한 줄에 놓습니다(N1과 같은 모양). 둘째 수는 credit과 person을 이어 책 번호를 겹치지 않게 셉니다.',
            "SELECT (SELECT COUNT(*) FROM book WHERE author LIKE '%이현%'), (SELECT COUNT(DISTINCT c.book_id) FROM credit c JOIN person p ON p.person_id = c.person_id WHERE p.name = '____');"],
        'answer' => ["SELECT (SELECT COUNT(*) FROM book WHERE author LIKE '%이현%'), (SELECT COUNT(DISTINCT c.book_id) FROM credit c JOIN person p ON p.person_id = c.person_id WHERE p.name = '이현')"]],
    ['id' => 'n7', 'set' => 'norm', 'ask' => "역할이 '(확인 필요)'인 기록의 책 번호와 원래 표기(raw)를 보이세요. 사람이 고쳐야 할 기록들입니다.",
        'hints' => ["credit 표의 role 칸이 '(확인 필요)'인 줄을 찾습니다. raw 칸에는 나누기 전 원래 표기가 있습니다.",
            "괄호까지 값의 일부입니다: WHERE role = '(확인 필요)'. 보일 칸은 book_id와 raw입니다.",
            "SELECT book_id, raw FROM credit WHERE role = '____';"],
        'answer' => ["SELECT book_id, raw FROM credit WHERE role = '(확인 필요)'"]],
    ['id' => 'n8', 'set' => 'norm', 'ask' => '역할(role)마다 기록이 몇 건인지 MARC 역할 부호(marc_code)와 함께 보이세요.',
        'hints' => ['역할 이름과 기록은 credit 표에, MARC 역할 부호는 role 표에 있습니다. 두 표에 같은 role 칸이 있어 이것으로 잇습니다.',
            'FROM credit c JOIN role r ON r.role = c.role 로 잇고, 역할마다 묶어(GROUP BY) 셉니다. 보일 칸은 역할, 부호, 건수입니다.',
            "SELECT r.role, r.marc_code, COUNT(*) FROM credit c JOIN role r ON r.role = c.role GROUP BY ____;"],
        'answer' => ["SELECT r.role, r.marc_code, COUNT(*) FROM credit c JOIN role r ON r.role = c.role GROUP BY r.role", "SELECT c.role, r.marc_code, COUNT(*) FROM credit c JOIN role r ON r.role = c.role GROUP BY c.role"]],

    // ---------- B3 함께 쓰는 DB ----------
    ['id' => 's1', 'set' => 'shared', 'ask' => 'reading_log에 내 기록을 하나 넣으세요. 책 번호(book_id)는 B1에서 찾은 실제 책 번호를 씁니다.',
        'hints' => ['INSERT INTO 표 (칸들) VALUES (값들); 모양으로 넣습니다. student 칸은 서버가 채우니 쓰지 않습니다.',
            "INSERT INTO reading_log (book_id, tag, note) VALUES (책번호, '태그', '한 줄 생각');"],
        'solution' => "INSERT INTO reading_log (book_id, tag, note)\nVALUES (2, '고양이', '백만 번 다시 태어나는 이야기');\n\nSELECT * FROM reading_log ORDER BY id DESC LIMIT 5;",
        'check' => "SELECT COUNT(*) >= 1 FROM reading_log WHERE student = :user AND book_id IN (SELECT id FROM cat.book)"],
    ['id' => 's2', 'set' => 'shared', 'ask' => '한 문장으로 기록 두 건을 한꺼번에 넣어 보세요. (내 기록이 모두 세 건 이상이 되면 완료)',
        'hints' => ['VALUES 뒤에 괄호 묶음을 쉼표로 이으면 한 문장으로 여러 줄을 넣습니다.',
            "VALUES (…), (…);  괄호 묶음을 쉼표로 잇습니다."],
        'solution' => "INSERT INTO reading_log (book_id, tag, note) VALUES\n  (1, '친구', '친구 사이를 다시 생각함'),\n  (2, '고양이', '두 번째로 읽음');",
        'check' => "SELECT COUNT(*) >= 3 FROM reading_log WHERE student = :user"],
    ['id' => 's3', 'set' => 'shared', 'ask' => '우리 반 기록을 책이름과 함께 보이세요: 기록한 사람(student), 책이름(title), 태그(tag). 순서는 상관없습니다.',
        'hints' => ['기록은 reading_log에, 책이름은 book에 있습니다. reading_log.book_id와 book.id가 같은 줄끼리 잇습니다.',
            'FROM reading_log r JOIN book b ON b.id = r.book_id'],
        'answer' => ["SELECT r.student, b.title, r.tag FROM reading_log r JOIN book b ON b.id = r.book_id"]],
    ['id' => 's4', 'set' => 'shared', 'ask' => '태그(tag)마다 기록이 몇 건인지 세어 보세요. 우리 반은 어떤 말을 많이 붙였나요?',
        'hints' => ['태그가 같은 기록끼리 묶어 셉니다.', 'SELECT tag, COUNT(*) FROM reading_log GROUP BY tag;'],
        'answer' => ["SELECT tag, COUNT(*) FROM reading_log GROUP BY tag"]],

    // ---------- B4 내 DB ----------
    ['id' => 'm1', 'set' => 'mydb', 'ask' => '내 서가 테이블 my_shelf를 만드세요. 칸: book_id(정수, book.id를 가리킴), memo(글자).',
        'hints' => ['CREATE TABLE 표이름 (칸이름 자료형, …); 으로 만듭니다. book.id를 가리키는 칸에는 REFERENCES book(id)를 붙입니다.'],
        'solution' => "CREATE TABLE my_shelf (book_id INTEGER REFERENCES book(id), memo TEXT);",
        'check' => "SELECT COUNT(*) = 1 FROM sqlite_master WHERE type = 'table' AND name = 'my_shelf' AND sql LIKE '%book_id%' AND sql LIKE '%memo%'"],
    ['id' => 'm2', 'set' => 'mydb', 'ask' => 'my_shelf에 실제 있는 책 세 권을 넣으세요.',
        'hints' => ['book 표에 있는 책 번호를 써야 합니다. 책 번호는 1, 2, 5, 6…처럼 중간에 빈 번호가 있으니 B1에서 찾아 둡니다.', "INSERT INTO my_shelf (book_id, memo) VALUES (2, '다시 읽고 싶음');"],
        'solution' => "INSERT INTO my_shelf (book_id, memo) VALUES\n  (1, '친구 이야기'),\n  (2, '다시 읽고 싶음'),\n  (5, '도서관에서 빌릴 책');\n\nSELECT * FROM my_shelf;",
        'check' => "SELECT COUNT(*) >= 3 FROM my_shelf WHERE book_id IN (SELECT id FROM book)"],
    ['id' => 'm3', 'set' => 'mydb', 'ask' => "book 표 지은이 칸에 '옮김'을 '욺김'으로 잘못 적은 책이 한 권 있습니다. UPDATE로 바로잡으세요.",
        'hints' => ["먼저 SELECT * FROM book WHERE author LIKE '%욺김%'; 으로 어느 책인지 봅니다.", "REPLACE(칸, '틀린 글자', '바른 글자')로 칸 안의 글자를 바꿉니다."],
        'solution' => "UPDATE book SET author = REPLACE(author, '욺김', '옮김') WHERE author LIKE '%욺김%';",
        'check' => "SELECT (SELECT COUNT(*) FROM book WHERE author LIKE '%욺김%') = 0 AND (SELECT COUNT(*) FROM book WHERE author LIKE '%최선경 옮김%') >= 1"],
    ['id' => 'm4', 'set' => 'mydb', 'ask' => '출판사 표 publisher(publisher_id 정수 기본 키, name 글자 UNIQUE)를 만들고, book에 나오는 출판사 이름을 겹치지 않게 모두 넣으세요.',
        'hints' => ['표를 만든 다음, INSERT INTO … SELECT DISTINCT … 로 다른 표의 값을 한꺼번에 넣습니다.', "INSERT INTO publisher (name) SELECT DISTINCT publisher FROM book WHERE publisher IS NOT NULL;"],
        'solution' => "CREATE TABLE publisher (publisher_id INTEGER PRIMARY KEY, name TEXT UNIQUE);\nINSERT INTO publisher (name) SELECT DISTINCT publisher FROM book WHERE publisher IS NOT NULL;",
        'check' => "SELECT (SELECT COUNT(*) FROM publisher) > 0 AND (SELECT COUNT(*) FROM book WHERE publisher IS NOT NULL AND publisher NOT IN (SELECT name FROM publisher)) = 0"],
    ['id' => 'm5', 'set' => 'mydb', 'ask' => 'book 표에 publisher_id 칸을 더하고, 출판사 이름에 맞는 번호로 채우세요.',
        'hints' => ['ALTER TABLE로 칸을 더하고, UPDATE로 채웁니다. 채울 값은 publisher 표에서 이름이 같은 줄의 번호입니다.'],
        'solution' => "ALTER TABLE book ADD COLUMN publisher_id INTEGER;\nUPDATE book SET publisher_id = (SELECT publisher_id FROM publisher WHERE publisher.name = book.publisher);",
        'check' => "SELECT (SELECT COUNT(*) FROM sqlite_master WHERE name = 'book' AND sql LIKE '%publisher_id%') = 1 AND (SELECT COUNT(*) FROM book b WHERE b.publisher IS NOT NULL AND (b.publisher_id IS NULL OR b.publisher_id <> (SELECT publisher_id FROM publisher p WHERE p.name = b.publisher))) = 0"],
    ['id' => 'm6', 'set' => 'mydb', 'ask' => 'my_shelf, book, publisher를 이어 보는 뷰(VIEW) my_view를 만드세요: 책이름, 출판사 이름, 메모.',
        'hints' => ['뷰는 SELECT 하나에 이름을 붙여 표처럼 쓰는 것입니다: CREATE VIEW 이름 AS SELECT …;', 'm1, m2, m4, m5를 먼저 해야 이을 표와 칸이 있습니다.'],
        'solution' => "CREATE VIEW my_view AS\nSELECT b.title, p.name, s.memo\nFROM my_shelf s\nJOIN book b ON b.id = s.book_id\nJOIN publisher p ON p.publisher_id = b.publisher_id;\n\nSELECT * FROM my_view;",
        'check' => "SELECT (SELECT COUNT(*) FROM sqlite_master WHERE type = 'view' AND name = 'my_view') = 1 AND (SELECT COUNT(*) FROM my_view) >= 1"],
    ['id' => 'm7', 'set' => 'mydb', 'ask' => "펴낸해가 비어 있는(NULL) 책을 book 표에서 지우세요. 지우기 전에 같은 조건으로 SELECT 해서 무엇이 지워질지 먼저 봅니다.",
        'hints' => ["비어 있는 값은 = NULL이 아니라 IS NULL로 찾습니다. SELECT * FROM book WHERE pub_year IS NULL; 로 먼저 봅니다.",
            "그 책을 credit 표(지은이 기록)나 my_shelf가 가리키고 있으면 외래 키 제약 때문에 책이 지워지지 않습니다. 가리키는 기록을 먼저 지웁니다.",
            "DELETE FROM credit WHERE book_id IN (SELECT id FROM book WHERE pub_year IS NULL);  그다음  DELETE FROM book WHERE pub_year IS NULL;"],
        'solution' => "SELECT * FROM book WHERE pub_year IS NULL;\nDELETE FROM credit WHERE book_id IN (SELECT id FROM book WHERE pub_year IS NULL);\nDELETE FROM my_shelf WHERE book_id IN (SELECT id FROM book WHERE pub_year IS NULL);\nDELETE FROM book WHERE pub_year IS NULL;",
        'check' => "SELECT (SELECT COUNT(*) FROM book WHERE pub_year IS NULL) = 0 AND (SELECT COUNT(*) FROM book) >= 2170"],
];

function exercises_of(string $set): array { return array_values(array_filter(SQL_EXERCISES, fn($e) => $e['set'] === $set)); }
function exercise(string $id): ?array { foreach (SQL_EXERCISES as $e) if ($e['id'] === $id) return $e; return null; }

/** 출석 평가에 낼 수 있는 문제(B1, B2) */
function quiz_pool(): array { return array_values(array_filter(SQL_EXERCISES, fn($e) => in_array($e['set'], QUIZ_SETS, true))); }

/** [정답 보기]에 보일 SQL. 한 줄짜리 정답은 FROM, WHERE 앞에서 줄을 나눠 읽기 쉽게 합니다. */
function solution_sql(array $e): string {
    if (isset($e['solution'])) return $e['solution'];
    $s = $e['answer'][0] ?? '';
    if (stripos($s, '(SELECT') === false) {
        $s = preg_replace('/\s+(FROM|JOIN|WHERE|GROUP BY|ORDER BY|LIMIT)\s/', "\n$1 ", $s);
    }
    return $s . ';';
}
