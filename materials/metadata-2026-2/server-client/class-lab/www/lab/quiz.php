<?php
// 출석 평가: 12월 10일(목) 휴강 대체 수업. B1, B2에서 5문항, 60점(3문항) 이상이면 출석. 60점 미만이면 하루 5회까지 다시.
require __DIR__ . '/../../lib/quiz.php';
$u = require_login();
if ($u['teacher']) { header('Location: teacher.php#quiz'); exit; }
$uid = $u['id'];

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    check_csrf();
    $act = $_POST['act'] ?? '';
    if ($act === 'start') {
        if (!quiz_start($uid)) $_SESSION['flash'] = quiz_passed($uid) ? '이미 통과해 출석으로 인정되었습니다. 더 응시하지 않아도 됩니다.' : '오늘은 ' . QUIZ_PER_DAY . '회를 모두 응시했습니다. 내일 다시 할 수 있습니다.';
    } elseif ($act === 'finish' && ($q = quiz_open($uid))) {
        foreach ((array) ($_POST['ans'] ?? []) as $ex => $sql) { quiz_save($q, (string) $ex, (string) $sql); $q = quiz_open($uid) ?? $q; }
        $q = quiz_finish($q, $uid);
        $_SESSION['quiz_done'] = (int) $q['id'];
    }
    header('Location: quiz.php'); exit;
}

$open = quiz_open($uid);
$today = quiz_today_count($uid);
$sum = quiz_summary($uid);
$hist = quiz_history($uid);
$flash = $_SESSION['flash'] ?? ''; unset($_SESSION['flash']);
$doneId = $_SESSION['quiz_done'] ?? 0; unset($_SESSION['quiz_done']);
$passed = $sum['best'] !== null && $sum['best'] >= QUIZ_PASS;
$late = time() > strtotime(QUIZ_DEADLINE);

page_head('출석 평가', $u, 'quiz.php');
?>
  <span class="step"><?= h(QUIZ_FOR) ?> 휴강 대체 수업</span>
  <h1>출석 평가</h1>
  <?php if ($flash): ?><div class="notice warn"><?= h($flash) ?></div><?php endif; ?>

<?php if ($open): ?>
  <div class="notice">
    응시 중입니다(오늘 <?= $today ?>번째). 문제마다 SQL을 쓰고 [실행]으로 결과를 확인한 뒤, 맨 아래 [제출하고 채점]을 누르세요.
    한 문항 <?= QUIZ_POINT ?>점, 60점(<?= QUIZ_PASS ?>문항) 이상이면 출석으로 인정합니다. 응시하는 동안에는 SQL 실습실의 힌트와 정답이 보이지 않습니다.
  </div>
  <form method="post" id="quizform">
    <?= csrf_field() ?><input type="hidden" name="act" value="finish">
    <?php foreach ($open['items'] as $i => $id): $e = exercise($id); if (!$e) continue; ?>
    <div class="card quizq" data-ex="<?= h($id) ?>">
      <span class="badge"><?= $i + 1 ?>번</span> <span class="muted"><?= h(SQL_SETS[$e['set']]['title']) ?></span>
      <p class="q"><b><?= h($e['ask']) ?></b></p>
      <textarea name="ans[<?= h($id) ?>]" class="code" spellcheck="false" aria-label="<?= $i + 1 ?>번 답 SQL" placeholder="SELECT …"><?= h($open['answers'][$id] ?? '') ?></textarea>
      <div class="row" style="margin-top:.4rem"><button type="button" class="small run">실행</button> <span class="took muted"></span></div>
      <div class="out result"></div>
    </div>
    <?php endforeach; ?>
    <p><button type="submit" onclick="return confirm('제출하면 채점하고 이번 응시를 마칩니다. 제출할까요?')">제출하고 채점</button></p>
  </form>
  <h2>테이블과 칸</h2>
  <div id="schema" class="card muted">불러오는 중…</div>
<script>
(function () {
  function post(action, data) {
    var fd = new FormData(); fd.append('csrf', window.LAB_CSRF);
    Object.keys(data).forEach(function (k) { fd.append(k, data[k]); });
    return fetch('api.php?action=' + action, { method: 'POST', body: fd }).then(function (r) { return r.json(); });
  }
  function el(tag, text, cls) { var e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; }
  function table(r) {
    var wrap = el('div', null, 'scroll'), t = el('table', null, 'grid'), th = el('thead'), tr = el('tr');
    r.columns.forEach(function (c) { tr.appendChild(el('th', c)); }); th.appendChild(tr); t.appendChild(th);
    var tb = el('tbody');
    r.rows.slice(0, 50).forEach(function (row) { var tr = el('tr'); row.forEach(function (v) { tr.appendChild(el('td', v === null ? 'NULL' : String(v))); }); tb.appendChild(tr); });
    t.appendChild(tb); wrap.appendChild(t); return wrap;
  }
  document.querySelectorAll('.quizq').forEach(function (box) {
    var ta = box.querySelector('textarea'), out = box.querySelector('.out'), took = box.querySelector('.took');
    function run() {
      took.textContent = '서버에 보내는 중…';
      post('quiz_save', { ex: box.dataset.ex, sql: ta.value });
      post('sql', { set: 'catalog', sql: ta.value }).then(function (j) {
        took.textContent = ''; out.innerHTML = '';
        if (!j.ok) { out.appendChild(el('div', j.error, 'err')); return; }
        var r = j.results[j.results.length - 1];
        if (r.error) out.appendChild(el('div', r.error, 'err'));
        else if (r.columns && r.columns.length) { out.appendChild(el('div', r.rows.length + '줄' + (r.rows.length > 50 ? ' (앞의 50줄만 보임)' : ''), 'msg')); out.appendChild(table(r)); }
      }).catch(function () { took.textContent = '서버와 연결이 끊겼습니다.'; });
    }
    box.querySelector('.run').onclick = run;
    ta.addEventListener('keydown', function (e) { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); run(); } });
    ta.addEventListener('change', function () { post('quiz_save', { ex: box.dataset.ex, sql: ta.value }); });
  });
  fetch('api.php?action=schema&set=catalog').then(function (r) { return r.json(); }).then(function (j) {
    var box = document.getElementById('schema'); box.innerHTML = ''; box.classList.remove('muted');
    Object.keys(j.tables || {}).forEach(function (t) {
      var d = el('details'), s = el('summary'); s.appendChild(el('code', t)); d.appendChild(s);
      d.appendChild(el('div', j.tables[t].join(', '), 'muted')); box.appendChild(d);
    });
  });
})();
</script>

<?php else: ?>
  <div class="card">
    <p><b><?= h(QUIZ_FOR) ?> 수업은 휴강했고, 이 실습실로 대체 수업을 합니다.</b> 이 평가는 기말 과제와 관계없습니다.</p>
    <ol>
      <li><a href="sql.php?set=catalog">B1 목록 DB에 묻기</a>와 <a href="sql.php?set=norm">B2 지은이 칸 나누기</a>에서 문제를 풀어 봅니다. 문제마다 단계별 힌트와 [정답 보기]가 있습니다.</li>
      <li>준비가 되면 아래 [평가 시작]을 누릅니다. B1과 B2 문제 18개 가운데 <?= QUIZ_N ?>문항이 무작위로 나옵니다.</li>
      <li>한 문항 <?= QUIZ_POINT ?>점입니다. <b>60점(<?= QUIZ_PASS ?>문항) 이상이면 <?= h(QUIZ_FOR) ?> 출석</b>으로 인정합니다(pass).</li>
      <li>60점 미만이면 하루에 <?= QUIZ_PER_DAY ?>회까지 다시 응시할 수 있고, 회마다 문항이 새로 나옵니다. 한 회차라도 60점 이상이면 통과이며, 통과한 뒤에는 더 응시하지 않습니다.</li>
      <li>기한: <?= h(date('n월 j일', strtotime(QUIZ_DEADLINE))) ?>(월) 23:59. 평가 중에는 힌트와 정답이 보이지 않습니다.</li>
    </ol>
  </div>

  <div class="card">
    <p>
      <?php if ($passed): ?><span class="badge ok">통과, 출석 인정</span> <?= quiz_points($sum['best']) ?>, 통과한 때 <?= h($sum['passed_at']) ?>
      <?php elseif ($sum['tries']): ?><span class="badge warn">아직 통과 못 함</span> 지금까지 최고 <?= quiz_points($sum['best']) ?>
      <?php else: ?><span class="badge">아직 응시하지 않음</span><?php endif; ?>
    </p>
    <p><?php if (!$passed): ?>오늘 응시: <?= $today ?>/<?= QUIZ_PER_DAY ?>회<?php endif; ?><?= $late && !$passed ? ' · 기한이 지났습니다. 응시는 할 수 있지만 기한 뒤 기록으로 남습니다.' : '' ?></p>
    <?php if ($passed): ?>
    <p class="muted">통과했으므로 더 응시하지 않아도 됩니다.</p>
    <?php elseif ($today < QUIZ_PER_DAY): ?>
    <form method="post"><?= csrf_field() ?><input type="hidden" name="act" value="start">
      <button onclick="return confirm('평가를 시작할까요? 오늘 응시 횟수에 1회가 더해집니다.')">평가 시작 (오늘 <?= $today + 1 ?>번째)</button></form>
    <?php else: ?>
    <p class="muted">오늘은 <?= QUIZ_PER_DAY ?>회를 모두 응시했습니다. 내일 다시 할 수 있습니다.</p>
    <?php endif; ?>
  </div>

  <?php if ($hist): ?>
  <h2>내 응시 기록</h2>
  <?php foreach ($hist as $q): if ($q['finished_at'] === null) continue; ?>
  <details class="card"<?= (int) $q['id'] === (int) $doneId ? ' open' : '' ?>>
    <summary><b><?= quiz_points((int) $q['score']) ?></b> (<?= (int) $q['score'] ?>/<?= QUIZ_N ?>문항) <?= (int) $q['score'] >= QUIZ_PASS ? '<span class="badge ok">통과</span>' : '<span class="badge warn">통과 못 함</span>' ?>
      <span class="muted"><?= h($q['finished_at']) ?></span></summary>
    <?php foreach ($q['items'] as $i => $id): $e = exercise($id); $g = $q['results'][$id] ?? ['pass' => false, 'why' => '']; if (!$e) continue; ?>
      <div class="ex<?= $g['pass'] ? ' done' : '' ?>">
        <span class="badge <?= $g['pass'] ? 'ok' : 'bad' ?>"><?= $i + 1 ?>번 <?= $g['pass'] ? '맞음' : '틀림' ?></span> <span class="q"><?= h($e['ask']) ?></span>
        <pre class="muted"><?= h(trim((string) ($q['answers'][$id] ?? '')) ?: '(답을 쓰지 않음)') ?></pre>
        <?php if (!$g['pass']): ?><p class="meta"><?= h($g['why']) ?></p>
        <details><summary class="meta">정답 보기</summary><pre><?= h(solution_sql($e)) ?></pre></details><?php endif; ?>
      </div>
    <?php endforeach; ?>
  </details>
  <?php endforeach; ?>
  <?php endif; ?>
<?php endif; ?>
<?php page_foot();
