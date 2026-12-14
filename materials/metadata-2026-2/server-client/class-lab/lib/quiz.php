<?php
// 출석 평가: 12월 10일(목) 휴강 대체 수업. B1, B2 문제 가운데 5문항을 무작위로 내고, 3문항 이상 맞히면 출석.
// 60점(3문항) 미만이면 하루에 5회까지 다시 응시하고, 한 번이라도 60점 이상이면 통과(더 응시하지 않음).
// 응시 중에는 SQL 실습실의 B1, B2 힌트와 정답을 감춥니다. (사용자 결정 2026. 12. 13.)
declare(strict_types=1);
require_once __DIR__ . '/grade.php';

const QUIZ_N = 5;            // 한 번에 내는 문항 수
const QUIZ_PASS = 3;         // 출석으로 인정하는 맞힌 문항 수
const QUIZ_PER_DAY = 5;      // 하루 응시 횟수
const QUIZ_DEADLINE = '2026-12-21 23:59:59';
const QUIZ_FOR = '12월 10일(목)';
const QUIZ_POINT = 20;       // 한 문항 점수(5문항 100점)
/** 가산점 실습(D 엑셀로 DB 만들기)의 검색 페이지 저장 마감 */
const BONUS_DEADLINE = '2026-12-21 23:59:59';

function quiz_points(?int $n): string { return $n === null ? '-' : ($n * QUIZ_POINT) . '점'; }
function quiz_passed(string $uid): bool { $s = quiz_summary($uid); return $s['best'] !== null && $s['best'] >= QUIZ_PASS; }

function quiz_init(): void {
    static $done = false;
    if ($done) return;
    labdb()->exec('CREATE TABLE IF NOT EXISTS quiz (
      id INTEGER PRIMARY KEY, student_id TEXT, day TEXT, started_at TEXT,
      items TEXT, answers TEXT, results TEXT, score INTEGER, finished_at TEXT);
      CREATE INDEX IF NOT EXISTS quiz_student ON quiz(student_id, day);');
    $done = true;
}

function quiz_row(array $r): array {
    $r['items'] = json_decode((string) $r['items'], true) ?: [];
    $r['answers'] = json_decode((string) $r['answers'], true) ?: [];
    $r['results'] = json_decode((string) ($r['results'] ?? ''), true) ?: [];
    return $r;
}

/** 아직 내지 않은 응시. 날이 바뀌었으면 저장해 둔 답으로 채점해 끝냅니다. */
function quiz_open(string $uid): ?array {
    quiz_init();
    $r = q1('SELECT * FROM quiz WHERE student_id = ? AND finished_at IS NULL ORDER BY id DESC LIMIT 1', [$uid]);
    if (!$r) return null;
    $r = quiz_row($r);
    if ($r['day'] !== date('Y-m-d')) { quiz_finish($r, $uid); return null; }
    return $r;
}

function quiz_today_count(string $uid): int {
    quiz_init();
    return (int) (q1('SELECT COUNT(*) AS n FROM quiz WHERE student_id = ? AND day = ?', [$uid, date('Y-m-d')])['n'] ?? 0);
}

function quiz_history(string $uid): array {
    quiz_init();
    return array_map('quiz_row', qall('SELECT * FROM quiz WHERE student_id = ? ORDER BY id DESC', [$uid]));
}

function quiz_start(string $uid): ?array {
    if (quiz_open($uid)) return quiz_open($uid);
    if (quiz_passed($uid) || quiz_today_count($uid) >= QUIZ_PER_DAY) return null;
    $ids = array_column(quiz_pool(), 'id');
    shuffle($ids);
    $pick = array_slice($ids, 0, QUIZ_N);
    // 문제 순서는 B1, B2 순으로 보기 좋게
    usort($pick, fn($a, $b) => array_search($a, array_column(SQL_EXERCISES, 'id')) <=> array_search($b, array_column(SQL_EXERCISES, 'id')));
    qexec('INSERT INTO quiz (student_id, day, started_at, items, answers) VALUES (?,?,?,?,?)',
        [$uid, date('Y-m-d'), now(), json_encode($pick), '{}']);
    return quiz_open($uid);
}

function quiz_save(array $q, string $ex, string $sql): void {
    if (!in_array($ex, $q['items'], true)) return;
    $a = $q['answers']; $a[$ex] = mb_substr($sql, 0, 5000);
    qexec('UPDATE quiz SET answers = ? WHERE id = ? AND finished_at IS NULL', [json_encode($a, JSON_UNESCAPED_UNICODE), $q['id']]);
}

function quiz_finish(array $q, string $uid): array {
    $res = []; $score = 0;
    foreach ($q['items'] as $id) {
        $ex = exercise($id);
        $g = $ex ? grade_compare($ex, (string) ($q['answers'][$id] ?? ''), $uid) : ['pass' => false, 'why' => '모르는 문제'];
        $res[$id] = $g; if ($g['pass']) $score++;
    }
    qexec('UPDATE quiz SET results = ?, score = ?, finished_at = ? WHERE id = ?', [json_encode($res, JSON_UNESCAPED_UNICODE), $score, now(), $q['id']]);
    $q['results'] = $res; $q['score'] = $score; $q['finished_at'] = now();
    return $q;
}

/** 학생 한 명의 요약: 응시 수, 최고 점수, 처음 통과한 때 */
function quiz_summary(string $uid): array {
    quiz_init();
    $r = q1('SELECT COUNT(*) AS tries, MAX(score) AS best,
        MIN(CASE WHEN score >= ' . QUIZ_PASS . ' THEN finished_at END) AS passed_at
        FROM quiz WHERE student_id = ? AND finished_at IS NOT NULL', [$uid]) ?? [];
    return ['tries' => (int) ($r['tries'] ?? 0), 'best' => $r['best'] === null ? null : (int) $r['best'], 'passed_at' => $r['passed_at'] ?? null];
}
