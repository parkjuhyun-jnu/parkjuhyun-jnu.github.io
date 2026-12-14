<?php
// 채점: 학생 SQL의 결과를 정답 SQL의 결과와 견줍니다. SQL 실습실(api.php)과 출석 평가(quiz.php)가 함께 씁니다.
declare(strict_types=1);
require_once __DIR__ . '/sqlrun.php';
require_once __DIR__ . '/exercises.php';

/** 결과 비교형 문제를 채점합니다. 돌려주는 값: ['pass' => bool, 'why' => 틀린 까닭] */
function grade_compare(array $ex, string $sql, string $uid): array {
    $mode = SQL_SETS[$ex['set']]['mode'];
    if (trim($sql) === '') return ['pass' => false, 'why' => '답 SQL을 쓰지 않았습니다.'];
    $mine = run_sql($mode, $sql, $uid);
    $t = last_table($mine);
    if (!$t) {
        $why = empty($mine['ok']) ? ($mine['error'] ?? '실행하지 못했습니다.') : '';
        foreach (($mine['results'] ?? []) as $r) if (!empty($r['error'])) $why = $r['error'];
        return ['pass' => false, 'why' => $why ?: '결과 표가 나오는 SELECT를 써 주세요.'];
    }
    $why = '';
    foreach ($ex['answer'] as $ans) {
        $a = last_table(run_sql($mode === 'shared' ? 'shared' : 'catalog', $ans, $uid));
        if ($a && same_table($t, $a, !empty($ex['ordered']))) return ['pass' => true, 'why' => ''];
        if ($a && !$why) {
            if (count($t['columns']) !== count($a['columns'])) $why = '결과의 칸 수가 다릅니다(정답은 ' . count($a['columns']) . '칸). 문제에서 보이라는 칸만 SELECT 하세요.';
            elseif (count($t['rows']) !== count($a['rows'])) $why = '결과의 줄 수가 다릅니다(내 결과 ' . count($t['rows']) . '줄). 조건(WHERE)을 다시 보세요.';
            elseif (!empty($ex['ordered'])) $why = '값이나 순서가 다릅니다. ORDER BY를 확인하세요.';
            else $why = '값이 다릅니다. 조건과 계산을 다시 보세요.';
        }
    }
    return ['pass' => false, 'why' => $why ?: '정답과 다릅니다.'];
}
