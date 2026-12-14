<?php
// D 실습: 엑셀로 DB 만들기(가산점 실습). 내 엑셀(메타데이터, 레벨, 레코드)을 브라우저에서 읽어
// 표 만들기 SQL과 넣기 SQL을 만들고, 내 DB에 넣고, 레벨 품질 검사와 검색을 하고, 내 홈페이지에 검색 페이지를 저장합니다.
// 엑셀은 브라우저에서 읽습니다(SheetJS). 서버에는 SQL과 완성한 검색 페이지만 갑니다.
require __DIR__ . '/../../lib/quiz.php';   // BONUS_DEADLINE
require __DIR__ . '/../../lib/sites.php';
$u = require_login();
$uid = $u['teacher'] ? '' : $u['id'];
$closed = time() > strtotime(BONUS_DEADLINE);
$has = $uid && is_file(site_dir($uid) . '/search.html');
page_head('D 엑셀로 DB 만들기', $u, 'excel.php');
?>
  <span class="step">D 내 자료로: 가산점 실습</span>
  <h1>엑셀로 DB 만들기</h1>
  <p>기말 과제로 만든 엑셀 파일을 올리면, 그 엑셀이 데이터베이스(DB)의 표가 되고, SQL로 검색되고, 웹 페이지로 공개되는 과정을 차례로 해 봅니다.
    엑셀 파일은 내 브라우저에서 읽고, 서버에는 만든 SQL과 검색 페이지만 보냅니다.</p>
  <div class="notice">
    <b>가산점 2점</b>: 내가 만든 엑셀로 1~6단계를 모두 해서 내 홈페이지에 <code>search.html</code>을 공개하고, 기말 엑셀을 제출할 때 한 줄 설명 칸에 내 홈페이지 주소를 적습니다.
    마감: 12월 21일(월) 23:59.
    <?= $has ? '<span class="badge ok">내 검색 페이지 있음</span> <a href="/u/' . h($uid) . '/search.html" target="_blank">열어 보기</a>' : '' ?>
    <?= $closed ? '<br><b>마감했습니다.</b> 연습은 할 수 있지만 검색 페이지는 더 저장하지 않습니다.' : '' ?>
  </div>
  <?php if (!$uid): ?><div class="notice warn">교수 화면에서는 읽기와 SQL 만들기만 해 볼 수 있습니다(내 DB와 홈페이지는 학생 계정에만 있습니다).</div><?php endif; ?>

  <ol class="xl-steps">
    <li id="s1">
      <b>엑셀 파일 고르기</b>
      <p class="muted">시트 이름이 <code>메타데이터</code>, <code>레벨</code>, <code>레코드</code>이면 저절로 찾습니다. 레코드 시트의 첫 줄은 요소 이름(머리글)이고, 둘째 줄부터 레코드 한 건이 한 줄입니다.
        <a href="<?= h(SITE_LINKS['기말 과제']) ?>" target="_blank" rel="noopener">엑셀 양식 내려받기</a></p>
      <div class="row">
        <input type="file" id="file" accept=".xlsx,.xls,.csv">
        <button type="button" class="ghost" id="sample">보기 파일로 해 보기(학교도서관 독서 행사 기록)</button>
      </div>
      <div id="sheets" class="muted" style="margin-top:.5rem"></div>
    </li>

    <li id="s2">
      <b>엑셀을 표로 바꾸는 SQL 보기</b>
      <p class="muted">엑셀의 시트 하나가 DB의 표(테이블) 하나가 되고, 머리글이 칸(열) 이름, 한 줄이 레코드 한 건이 됩니다. 아래 SQL은 이 화면이 엑셀을 읽어 만든 것입니다. 고쳐서 넣어도 됩니다.</p>
      <div class="row">
        <label>레코드 표 이름 <input id="tname" value="record" size="12" style="width:10rem" pattern="[a-z][a-z0-9_]{1,30}"></label>
        <span class="muted">영문 소문자. 레벨 시트는 <code>level</code>, 메타데이터 시트는 <code>element</code> 표가 됩니다.</span>
      </div>
      <div id="prev"></div>
      <textarea id="ddl" class="code" spellcheck="false" placeholder="1단계에서 엑셀 파일을 고르면 SQL이 여기에 생깁니다." style="min-height:16rem"></textarea>
    </li>

    <li id="s3">
      <b>내 DB에 넣기</b>
      <p class="muted">SQL을 서버로 보내 내 DB(<code>mydb/<?= h($uid ?: '아이디') ?>.db</code>)에 표를 만들고 레코드를 넣습니다. 같은 이름의 표가 있으면 지우고 새로 만듭니다. 내 DB는 <a href="sql.php?set=mydb">B4 내 DB</a>에서도 볼 수 있습니다.</p>
      <button type="button" id="load" <?= $uid ? '' : 'disabled' ?>>내 DB에 넣기</button> <span id="loadmsg" class="muted"></span>
      <div id="loadout" class="result"></div>
    </li>

    <li id="s4">
      <b>레벨 지켰는지 검사하기</b>
      <p class="muted">레벨(통제 어휘)이 있는 요소마다, 레코드의 값이 레벨 목록에 있는 값인지 SQL로 검사합니다. 목록에 없는 값이 나오면 엑셀을 고친 뒤 다시 넣습니다. 이것이 레벨을 정해 두는 까닭입니다.</p>
      <button type="button" id="qc" <?= $uid ? '' : 'disabled' ?>>검사하기</button>
      <textarea id="qcsql" class="code" spellcheck="false" style="min-height:8rem" readonly></textarea>
      <div id="qcout" class="result"></div>
    </li>

    <li id="s5">
      <b>SQL로 검색해 보기</b>
      <p class="muted">내 DB에 넣은 레코드를 SELECT로 찾습니다. 아래 보기 SQL을 고쳐 실행해 보세요(Ctrl+Enter).</p>
      <textarea id="ask" class="code" spellcheck="false" style="min-height:8rem"></textarea>
      <button type="button" id="askrun" <?= $uid ? '' : 'disabled' ?>>실행</button>
      <div id="askout" class="result"></div>
    </li>

    <li id="s6">
      <b>내 홈페이지에 검색 페이지 만들기</b>
      <p class="muted">내 DB의 레코드를 꺼내, 검색 칸과 레벨 고르기가 있는 웹 페이지(<code>search.html</code>)를 만들어 내 홈페이지 폴더에 저장합니다. 누구나 주소로 열어 검색할 수 있습니다.</p>
      <div class="row">
        <label style="flex:1 1 20rem">페이지 제목(내 현상) <input id="ptitle" placeholder="예: 학교도서관 독서 행사 기록"></label>
        <button type="button" id="publish" <?= $uid && !$closed ? '' : 'disabled' ?>>search.html 만들어 저장</button>
      </div>
      <p id="pubmsg"></p>
    </li>
  </ol>

<script src="https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js"></script>
<script>
(function () {
  var ME = <?= json_encode($uid) ?>;
  var $ = function (id) { return document.getElementById(id); };
  var book = null;          // { records: {name, head, rows}, level: {...}, element: {...} }
  function el(tag, text, cls) { var e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; }
  function post(action, data) {
    var fd = new FormData(); fd.append('csrf', window.LAB_CSRF);
    Object.keys(data).forEach(function (k) { fd.append(k, data[k]); });
    return fetch('api.php?action=' + action, { method: 'POST', body: fd }).then(function (r) { return r.json(); });
  }
  function table(cols, rows, max) {
    var wrap = el('div', null, 'scroll'), t = el('table', null, 'grid'), th = el('thead'), tr = el('tr');
    cols.forEach(function (c) { tr.appendChild(el('th', c)); }); th.appendChild(tr); t.appendChild(th);
    var tb = el('tbody');
    rows.slice(0, max || 300).forEach(function (row) { var tr = el('tr'); row.forEach(function (v) { var td = el('td', v === null || v === undefined ? 'NULL' : String(v)); td.title = td.textContent; tr.appendChild(td); }); tb.appendChild(tr); });
    t.appendChild(tb); wrap.appendChild(t); return wrap;
  }
  function showResults(box, j) {
    box.innerHTML = '';
    if (!j.ok) { box.appendChild(el('div', j.error, 'err')); return false; }
    var ok = true;
    j.results.forEach(function (r) {
      if (r.error) { ok = false; box.appendChild(el('pre', r.sql.slice(0, 300))); box.appendChild(el('div', r.error, 'err')); }
      else if (r.columns && r.columns.length) { var c = el('div', null, 'card'); c.appendChild(el('div', r.rows.length + '줄', 'msg')); c.appendChild(table(r.columns, r.rows)); box.appendChild(c); }
    });
    return ok;
  }

  // ---------- 1단계: 엑셀 읽기 ----------
  function clean(v) { return v === null || v === undefined ? '' : String(v).replace(/\r\n?/g, '\n').trim(); }
  function sheetRows(ws) {
    var a = XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: '', dateNF: 'yyyy-mm-dd', blankrows: false });
    a = a.map(function (r) { return r.map(clean); });
    // 첫 줄은 칸이 둘 이상 채워진 첫 줄(머리글)
    var start = a.findIndex(function (r) { return r.filter(function (x) { return x !== ''; }).length >= 2; });
    if (start < 0) return null;
    var head = a[start], rows = a.slice(start + 1).filter(function (r) { return r.some(function (x) { return x !== ''; }); });
    // 머리글이 빈 칸은 버림
    var keep = head.map(function (h, i) { return h !== '' ? i : -1; }).filter(function (i) { return i >= 0; });
    return { head: keep.map(function (i) { return head[i]; }), rows: rows.map(function (r) { return keep.map(function (i) { return r[i] === undefined ? '' : r[i]; }); }) };
  }
  function findSheet(wb, words) {
    return wb.SheetNames.find(function (n) { return words.some(function (w) { return n.replace(/\s/g, '').indexOf(w) >= 0; }); });
  }
  function readBook(data, name) {
    if (typeof XLSX === 'undefined') { $('sheets').textContent = '엑셀을 읽는 프로그램(SheetJS)을 불러오지 못했습니다. 인터넷 연결을 확인하고 새로고침하세요.'; return; }
    var wb = XLSX.read(data, { type: 'array', cellDates: true });
    var rec = findSheet(wb, ['레코드', 'record']) || wb.SheetNames.find(function (n) { return !/안내|메타|레벨|level|element/i.test(n); }) || wb.SheetNames[0];
    var lev = findSheet(wb, ['레벨', '통제', 'level']);
    var ele = findSheet(wb, ['메타데이터', '요소', 'element']);
    book = { file: name, records: Object.assign({ sheet: rec }, sheetRows(wb.Sheets[rec]) || { head: [], rows: [] }) };
    if (lev && lev !== rec) book.level = Object.assign({ sheet: lev }, sheetRows(wb.Sheets[lev]) || { head: [], rows: [] });
    if (ele && ele !== rec && ele !== lev) book.element = Object.assign({ sheet: ele }, sheetRows(wb.Sheets[ele]) || { head: [], rows: [] });
    var box = $('sheets'); box.innerHTML = '';
    box.appendChild(el('div', name + ': 시트 ' + wb.SheetNames.join(', ')));
    var ul = el('ul');
    ul.appendChild(el('li', '레코드 → 「' + rec + '」 시트: 요소 ' + book.records.head.length + '개, 레코드 ' + book.records.rows.length + '건'));
    ul.appendChild(el('li', book.level ? '레벨 → 「' + lev + '」 시트: ' + book.level.rows.length + '줄' : '레벨 시트를 찾지 못했습니다(시트 이름에 「레벨」을 넣으세요). 4단계 검사는 건너뜁니다.'));
    ul.appendChild(el('li', book.element ? '메타데이터 → 「' + ele + '」 시트: 요소 ' + book.element.rows.length + '개' : '메타데이터 시트를 찾지 못했습니다(시트 이름에 「메타데이터」를 넣으세요).'));
    box.appendChild(ul);
    var warn = [];
    if (book.records.rows.length < 10) warn.push('레코드가 ' + book.records.rows.length + '건입니다. 기말 과제는 10건 이상입니다.');
    var dup = book.records.head.filter(function (h, i, a) { return a.indexOf(h) !== i; });
    if (dup.length) warn.push('머리글에 같은 이름이 있습니다: ' + dup.join(', ') + '. 요소 이름은 겹치지 않아야 합니다.');
    if (warn.length) { var w = el('ul', null, 'xl-warn'); warn.forEach(function (t) { w.appendChild(el('li', t)); }); box.appendChild(w); }
    if (!$('ptitle').value) $('ptitle').value = name.replace(/\.(xlsx|xls|csv)$/i, '').replace(/[_-]+/g, ' ');
    makeSql();
  }
  $('file').onchange = function () {
    var f = this.files[0]; if (!f) return;
    var r = new FileReader(); r.onload = function () { readBook(new Uint8Array(r.result), f.name); }; r.readAsArrayBuffer(f);
  };
  $('sample').onclick = function () {
    fetch('files/sample-records.xlsx').then(function (r) { return r.arrayBuffer(); }).then(function (b) { readBook(new Uint8Array(b), '보기_학교도서관_독서행사.xlsx'); $('ptitle').value = '학교도서관 독서 행사 기록'; });
  };

  // ---------- 2단계: SQL 만들기 ----------
  function qid(s) { return '"' + String(s).replace(/"/g, '""') + '"'; }
  function qv(s) { return "'" + String(s).replace(/'/g, "''") + "'"; }
  function colType(vals) {
    var v = vals.filter(function (x) { return x !== ''; });
    if (!v.length) return 'TEXT';
    if (v.every(function (x) { return /^-?\d{1,15}$/.test(x) && !/^0\d/.test(x); })) return 'INTEGER';
    if (v.every(function (x) { return /^-?\d+\.\d+$/.test(x); })) return 'REAL';
    return 'TEXT';
  }
  function tableSql(name, t, note) {
    var types = t.head.map(function (h, i) { return colType(t.rows.map(function (r) { return r[i]; })); });
    var first = t.rows.map(function (r) { return r[0]; });
    var pk = name !== 'level' && first.length && first.every(function (x) { return x !== ''; }) && new Set(first).size === first.length;
    var s = '-- ' + note + '\nDROP TABLE IF EXISTS ' + name + ';\nCREATE TABLE ' + name + ' (\n';
    s += t.head.map(function (h, i) { return '  ' + qid(h) + ' ' + types[i] + (i === 0 && pk ? ' PRIMARY KEY' : ''); }).join(',\n');
    s += '\n);\n';
    if (pk) s = s.replace('CREATE TABLE', '-- 첫 칸(' + t.head[0] + ')의 값이 모두 다르고 비어 있지 않아 기본 키(PRIMARY KEY)로 삼았습니다.\nCREATE TABLE');
    if (t.rows.length) {
      s += 'INSERT INTO ' + name + ' (' + t.head.map(qid).join(', ') + ') VALUES\n';
      s += t.rows.map(function (r) {
        return '  (' + r.map(function (v, i) { return v === '' ? 'NULL' : (types[i] === 'TEXT' ? qv(v) : v); }).join(', ') + ')';
      }).join(',\n') + ';\n';
    }
    return s;
  }
  function tname() { return ($('tname').value || 'record').trim(); }
  function makeSql() {
    if (!book) return;
    var n = tname();
    var s = '-- ' + book.file + '에서 만든 SQL\n\n';
    s += tableSql(n, book.records, '「' + book.records.sheet + '」 시트 → ' + n + ' 표 (레코드 한 건이 한 줄)') + '\n';
    if (book.level && book.level.head.length >= 2) s += tableSql('level', book.level, '「' + book.level.sheet + '」 시트 → level 표 (요소마다 쓸 수 있는 값의 목록)') + '\n';
    if (book.element) s += tableSql('element', book.element, '「' + book.element.sheet + '」 시트 → element 표 (요소 정의)') + '\n';
    s += 'SELECT COUNT(*) AS 레코드_수 FROM ' + n + ';';
    $('ddl').value = s;
    var p = $('prev'); p.innerHTML = '';
    p.appendChild(el('div', '「' + book.records.sheet + '」 시트 앞부분', 'msg'));
    p.appendChild(table(book.records.head, book.records.rows, 5));
    makeQc(); makeAsk();
  }
  $('tname').onchange = makeSql;

  // ---------- 3단계: 내 DB에 넣기 ----------
  var BAD = ['book', 'person', 'credit', 'role', 'level', 'element', 'publisher', 'my_shelf'];
  $('load').onclick = function () {
    var n = tname();
    if (!/^[a-z][a-z0-9_]{1,30}$/.test(n)) { alert('표 이름은 영문 소문자로 시작하고, 영문 소문자, 숫자, 밑줄(_)만 씁니다.'); return; }
    if (BAD.indexOf(n) >= 0) { alert(n + '은(는) 이미 쓰는 표 이름입니다. 다른 이름(예: record)을 쓰세요.'); return; }
    if (!$('ddl').value.trim()) { alert('1단계에서 엑셀 파일을 먼저 고르세요.'); return; }
    $('loadmsg').textContent = '서버에 보내는 중…';
    post('sql', { set: 'mydb', sql: $('ddl').value }).then(function (j) {
      var ok = showResults($('loadout'), j);
      $('loadmsg').textContent = ok ? '내 DB에 넣었습니다. 4단계로 가세요.' : '오류가 있습니다. 아래 빨간 칸을 보고 엑셀이나 SQL을 고치세요.';
    }).catch(function () { $('loadmsg').textContent = '서버와 연결이 끊겼습니다.'; });
  };

  // ---------- 4단계: 레벨 검사 ----------
  function levelElements() {
    if (!book || !book.level) return [];
    var seen = {};
    book.level.rows.forEach(function (r) { if (r[0]) seen[r[0]] = true; });
    return Object.keys(seen).filter(function (k) { return book.records.head.indexOf(k) >= 0; });
  }
  function makeQc() {
    var els = levelElements(), n = tname();
    if (!book || !book.level) { $('qcsql').value = '-- 레벨 시트가 없어 검사할 것이 없습니다.'; return; }
    var lh = book.level.head;
    var missing = {}; book.level.rows.forEach(function (r) { if (r[0] && book.records.head.indexOf(r[0]) < 0) missing[r[0]] = true; });
    var s = '';
    if (Object.keys(missing).length) s += '-- 레벨 시트의 요소 가운데 레코드 머리글에 없는 이름: ' + Object.keys(missing).join(', ') + '\n-- (레벨 시트의 요소 이름과 레코드 시트의 머리글을 똑같이 적어야 검사합니다)\n';
    if (!els.length) { $('qcsql').value = s + '-- 레코드 머리글과 이름이 같은 레벨 요소가 없습니다.'; return; }
    s += '-- 요소마다 레벨 목록에 없는 값 찾기 (아무 줄도 안 나오면 통과)\n';
    s += els.map(function (e) {
      return 'SELECT ' + qv(e) + ' AS 요소, ' + qid(book.records.head[0]) + ' AS 레코드, ' + qid(e) + ' AS 레벨에_없는_값 FROM ' + n +
        ' WHERE ' + qid(e) + ' IS NOT NULL AND ' + qid(e) + ' NOT IN (SELECT ' + qid(lh[1]) + ' FROM level WHERE ' + qid(lh[0]) + ' = ' + qv(e) + ')';
    }).join('\nUNION ALL\n') + ';\n\n-- 레벨 값마다 레코드가 몇 건인지\n';
    s += els.map(function (e) { return 'SELECT ' + qv(e) + ' AS 요소, ' + qid(e) + ' AS 값, COUNT(*) AS 건수 FROM ' + n + ' GROUP BY ' + qid(e); }).join('\nUNION ALL\n') + ';';
    $('qcsql').value = s;
  }
  $('qc').onclick = function () {
    if (!book) { alert('1단계에서 엑셀 파일을 먼저 고르세요.'); return; }
    post('sql', { set: 'mydb', sql: $('qcsql').value }).then(function (j) {
      var box = $('qcout'); showResults(box, j);
      if (j.ok && j.results[0] && j.results[0].rows) {
        var bad = j.results[0].rows.length;
        box.insertBefore(el('div', bad ? '레벨 목록에 없는 값이 ' + bad + '개 있습니다(첫 표). 엑셀에서 레벨에 있는 값으로 고친 뒤 3단계를 다시 하세요.' : '모든 레코드가 레벨을 지켰습니다.', bad ? 'notice warn' : 'notice ok'), box.firstChild);
      }
    });
  };

  // ---------- 5단계: 검색 ----------
  function makeAsk() {
    if (!book) return;
    var n = tname(), h = book.records.head, els = levelElements();
    var text = h.find(function (x, i) { return i > 0 && colType(book.records.rows.map(function (r) { return r[i]; })) === 'TEXT' && els.indexOf(x) < 0; }) || h[1] || h[0];
    var word = (book.records.rows[0] && book.records.rows[0][h.indexOf(text)] || '').split(/\s+/)[0] || '';
    var s = '-- ' + text + '에 낱말이 들어간 레코드 찾기\nSELECT * FROM ' + n + ' WHERE ' + qid(text) + " LIKE '%" + word.replace(/'/g, "''").slice(0, 10) + "%';";
    if (els[0]) {
      var v = (book.records.rows[0] || [])[h.indexOf(els[0])] || '';
      s += '\n\n-- 레벨 값으로 고르기\nSELECT ' + qid(h[0]) + ', ' + qid(text) + ', ' + qid(els[0]) + ' FROM ' + n + ' WHERE ' + qid(els[0]) + ' = ' + qv(v) + ';';
    }
    $('ask').value = s;
  }
  function ask() { post('sql', { set: 'mydb', sql: $('ask').value }).then(function (j) { showResults($('askout'), j); }); }
  $('askrun').onclick = ask;
  $('ask').addEventListener('keydown', function (e) { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); ask(); } });

  // ---------- 6단계: 검색 페이지 ----------
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  $('publish').onclick = function () {
    var n = tname(), title = $('ptitle').value.trim() || '내 메타데이터 레코드';
    post('sql', { set: 'mydb', sql: 'SELECT * FROM ' + n + ';' }).then(function (j) {
      var r = j.ok && j.results[0];
      if (!r || r.error) { $('pubmsg').textContent = '내 DB에서 ' + n + ' 표를 읽지 못했습니다. 3단계를 먼저 하세요. ' + (r && r.error ? r.error : (j.error || '')); return; }
      var data = { title: title, columns: r.columns, rows: r.rows, levels: levelElements().filter(function (e) { return r.columns.indexOf(e) >= 0; }), made: new Date().toISOString().slice(0, 10), by: ME };
      var html = searchPage(data);
      post('site_save', { name: 'search.html', text: html }).then(function (s) {
        var m = $('pubmsg'); m.innerHTML = '';
        if (!s.ok) { m.textContent = s.error || '저장하지 못했습니다.'; return; }
        m.appendChild(document.createTextNode('저장했습니다(레코드 ' + r.rows.length + '건). 내 검색 페이지: '));
        var a = el('a', location.origin + s.url); a.href = s.url; a.target = '_blank'; m.appendChild(a);
        m.appendChild(document.createTextNode(' — 이 주소를 기말 엑셀 제출 때 한 줄 설명 칸에 적으세요(내 홈페이지 주소 /u/' + ME + '/ 도 됩니다).'));
      });
    });
  };
  function searchPage(d) {
    var json = JSON.stringify(d).replace(/</g, '\\u003c');
    return '<!DOCTYPE html>\n<html lang="ko">\n<head>\n<meta charset="UTF-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>' + esc(d.title) + ' 검색</title>\n' +
      '<style>body{font-family:system-ui,"Noto Sans KR",sans-serif;margin:0;padding:1.2rem;color:#1d2330;background:#fafaf7}h1{font-size:1.4rem;margin:.2rem 0}' +
      '.bar{display:flex;flex-wrap:wrap;gap:.5rem;margin:1rem 0}.bar input,.bar select{font:inherit;padding:.45rem .6rem;border:1px solid #ccd;border-radius:8px}.bar input{flex:1 1 16rem}' +
      'table{border-collapse:collapse;width:100%;font-size:.9rem;background:#fff}th,td{border-bottom:1px solid #e3e3ea;padding:.4rem .5rem;text-align:left;vertical-align:top}th{background:#eef0f5;position:sticky;top:0}' +
      '.muted{color:#667;font-size:.85rem}mark{background:#ffe68a}</style>\n</head>\n<body>\n' +
      '<p class="muted">메타데이터와아카이빙연구 기말 과제 · 수업 서버 실습실 D 엑셀로 DB 만들기</p>\n<h1>' + esc(d.title) + '</h1>\n' +
      '<p class="muted">레코드 <span id="n"></span>건 · 내 DB에서 꺼내 만든 페이지(' + esc(d.made) + ')</p>\n' +
      '<div class="bar"><input id="q" type="search" placeholder="낱말로 찾기 (모든 요소에서)"><span id="f"></span></div>\n' +
      '<div style="overflow:auto"><table><thead id="th"></thead><tbody id="tb"></tbody></table></div>\n' +
      '<script>\nvar D = ' + json + ';\n' +
      '(function(){var q=document.getElementById("q"),f=document.getElementById("f"),tb=document.getElementById("tb"),th=document.getElementById("th"),sel={};' +
      'var tr=document.createElement("tr");D.columns.forEach(function(c){var h=document.createElement("th");h.textContent=c;tr.appendChild(h)});th.appendChild(tr);' +
      'D.levels.forEach(function(e){var i=D.columns.indexOf(e),s=document.createElement("select"),vals={};D.rows.forEach(function(r){if(r[i]!=null)vals[r[i]]=1});' +
      'var o=document.createElement("option");o.value="";o.textContent=e+": 모두";s.appendChild(o);Object.keys(vals).sort().forEach(function(v){var o=document.createElement("option");o.value=v;o.textContent=v;s.appendChild(o)});' +
      's.onchange=function(){sel[i]=s.value;draw()};f.appendChild(s)});' +
      'function draw(){var w=q.value.trim().toLowerCase(),n=0;tb.innerHTML="";D.rows.forEach(function(r){' +
      'for(var k in sel){if(sel[k]&&String(r[k])!==sel[k])return}' +
      'if(w&&!r.some(function(v){return v!=null&&String(v).toLowerCase().indexOf(w)>=0}))return;n++;' +
      'var tr=document.createElement("tr");r.forEach(function(v){var td=document.createElement("td");td.textContent=v==null?"":String(v);tr.appendChild(td)});tb.appendChild(tr)});' +
      'document.getElementById("n").textContent=n+" / "+D.rows.length}q.oninput=draw;draw()})();\n<\/script>\n</body>\n</html>\n';
  }
})();
</script>
<?php page_foot();
