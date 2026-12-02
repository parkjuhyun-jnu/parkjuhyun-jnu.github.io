/* ==========================================================================
   관리 페이지 — 결과물 동료평가(10점 척도)
   명단·개인 코드, 평가 열기·닫기, 평가 항목, 결과 보기와 CSV.
   권한과 '자기 결과물 평가 막기'는 서버(supabase/5-peer-review.sql)가 맡습니다.
   ========================================================================== */
const ReviewAdmin = (() => {
  const $ = (id) => document.getElementById(id);
  let started = false;
  let courses = [];          // data/courses.json 의 수업 과목
  let courseId = '';
  let settings = null;       // {rating_open, rating_criteria, ...}
  let students = [];
  let subs = [];
  let ratings = [];

  const say = (el, text, ok) => {
    el.textContent = text;
    el.style.color = ok === true ? 'var(--ok)' : ok === false ? 'var(--danger)' : '';
  };
  const norm = (x) => String(x || '').toLowerCase().replace(/\s+/g, '');
  const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
  const f1 = (n) => (n == null ? '—' : n.toFixed(1));
  const studentOf = (id) => students.find((s) => s.id === id) || null;

  async function init() {
    if (started || !$('rev-card')) return;
    started = true;

    if (API.mode === 'demo') {
      $('rev-setup').innerHTML = `<div class="notice notice--info">데모 모드에서는 쓸 수 없습니다. Supabase 를 붙이면 쓸 수 있습니다.</div>`;
      $('rev-body').hidden = true;
      return;
    }

    courses = await API.listCourses().catch(() => []);
    const sel = $('rev-course');
    sel.innerHTML = courses.map((c) =>
      `<option value="${esc(c.id)}">${esc(c.title)}${c.term ? ' (' + esc(c.term) + ')' : ''}</option>`).join('');
    sel.addEventListener('change', () => { courseId = sel.value; refresh(); });

    $('rev-toggle').addEventListener('click', onToggle);
    $('rev-crit-form').addEventListener('submit', onCriteria);
    $('rev-add-form').addEventListener('submit', onAdd);
    $('rev-codes-csv').addEventListener('click', exportCodes);
    $('rev-codes-print').addEventListener('click', printSlips);
    $('rev-csv-summary').addEventListener('click', exportSummary);
    $('rev-csv-detail').addEventListener('click', exportDetail);

    courseId = sel.value;
    if (courseId) await refresh();
  }

  async function refresh() {
    $('rev-setup').innerHTML = '';
    $('rev-body').hidden = false;
    try {
      settings = await API.getReviewSettings(courseId);
      if (!settings) {
        $('rev-setup').innerHTML = `<div class="notice notice--danger">이 과목이 서버(courses 표)에 아직 없습니다.
          schema.sql 의 8번 항목처럼 과목을 먼저 넣어 주세요.</div>`;
        $('rev-body').hidden = true;
        return;
      }
      students = await API.listStudents(courseId);
      ({ submissions: subs, ratings } = await API.ratingResults(courseId));
    } catch (err) {
      if (err.notSetUp) {
        $('rev-setup').innerHTML = `<div class="notice notice--danger"><strong>서버 설정이 아직 안 되었습니다.</strong>
          Supabase 대시보드 → SQL Editor 에 저장소의 <code>supabase/5-peer-review.sql</code> 을 붙여 넣고 Run 을 누른 뒤 이 페이지를 새로 고치세요.</div>`;
      } else {
        $('rev-setup').innerHTML = `<div class="notice notice--danger">불러오지 못했습니다: ${esc(err.message || err)}</div>`;
      }
      $('rev-body').hidden = true;
      return;
    }
    paintSettings();
    paintStudents();
    paintResults();
  }

  /* ---------- 평가 열기·닫기, 항목 ---------- */

  function paintSettings() {
    const open = settings.rating_open;
    $('rev-state').innerHTML = open
      ? '<span class="badge-public">평가 열림</span> 개인 코드를 넣은 수강생이 갤러리에서 평가하고 있습니다.'
      : '<span class="badge-class">평가 닫힘</span> 수강생에게 평가 칸이 보이지 않습니다.';
    $('rev-toggle').textContent = open ? '평가 닫기' : '평가 열기';
    $('rev-crit').value = (settings.rating_criteria || []).join(', ');
  }

  async function onToggle() {
    const next = !settings.rating_open;
    if (next && !students.length) {
      say($('rev-set-msg'), '명단을 먼저 넣어 주세요. 개인 코드가 있어야 평가할 수 있습니다.', false);
      return;
    }
    if (!next && !confirm('평가를 닫을까요? 이미 매긴 점수는 그대로 남고, 다시 열 수 있습니다.')) return;
    try {
      await API.setReviewSettings(courseId, { open: next });
      settings.rating_open = next;
      paintSettings();
      say($('rev-set-msg'), next ? '평가를 열었습니다.' : '평가를 닫았습니다.', true);
    } catch (err) {
      say($('rev-set-msg'), '바꾸지 못했습니다: ' + (err.message || err), false);
    }
  }

  async function onCriteria(e) {
    e.preventDefault();
    const list = $('rev-crit').value.split(/[,，·\n]/).map((x) => x.trim()).filter(Boolean);
    const msg = $('rev-set-msg');
    if (list.length < 1 || list.length > 8) { say(msg, '항목은 1개부터 8개까지 쉼표로 나눠 적어 주세요.', false); return; }
    const same = list.join('|') === (settings.rating_criteria || []).join('|');
    if (same) { say(msg, '바뀐 것이 없습니다.'); return; }
    if (ratings.length && list.length !== (settings.rating_criteria || []).length) {
      say(msg, `이미 매긴 점수가 ${ratings.length}건 있어 항목 수는 바꿀 수 없습니다. 이름만 고칠 수 있습니다.`, false);
      return;
    }
    if (ratings.length && !confirm('이미 매긴 점수가 있습니다. 항목 이름만 바꾸고 점수는 같은 순서로 둡니다. 바꿀까요?')) return;
    try {
      await API.setReviewSettings(courseId, { criteria: list });
      settings.rating_criteria = list;
      paintSettings();
      paintResults();
      say(msg, '항목을 저장했습니다.', true);
    } catch (err) {
      say(msg, '저장하지 못했습니다: ' + (err.message || err), false);
    }
  }

  /* ---------- 명단과 개인 코드 ---------- */

  // "이름, 학번" · "학번 이름" · 엑셀에서 복사한 탭 구분을 모두 받습니다.
  function parseRoster(text) {
    const rows = [];
    const bad = [];
    text.split(/\r?\n/).forEach((line) => {
      const t = line.trim();
      if (!t) return;
      const parts = t.split(/\s*[,\t]\s*|\s+/).filter(Boolean);
      const no = parts.find((p) => /^\d{4,}$/.test(p));
      const name = parts.filter((p) => p !== no).join(' ');
      if (!no || !name || /^(이름|성명|학번)$/.test(name)) {
        if (!/학번|이름|성명/.test(t)) bad.push(t);    // 머리줄은 조용히 건너뜁니다
        return;
      }
      rows.push({ name, student_no: no });
    });
    return { rows, bad };
  }

  async function onAdd(e) {
    e.preventDefault();
    const msg = $('rev-add-msg');
    const { rows, bad } = parseRoster($('rev-roster').value);
    if (bad.length) { say(msg, `이 줄은 이름과 학번(숫자)을 찾지 못했습니다: ${bad.slice(0, 3).join(' / ')}`, false); return; }
    if (!rows.length) { say(msg, '한 줄에 한 명씩 "이름, 학번"을 넣어 주세요.', false); return; }
    const btn = $('rev-add-form').querySelector('button');
    btn.disabled = true;
    say(msg, '넣는 중…');
    try {
      const n = await API.addStudents(courseId, rows);
      $('rev-roster').value = '';
      say(msg, `${n}명을 넣었습니다(이미 있던 학번은 이름만 고치고 코드는 그대로 둡니다).`, true);
      await refresh();
    } catch (err) {
      say(msg, '넣지 못했습니다: ' + (err.message || err), false);
    } finally {
      btn.disabled = false;
    }
  }

  function paintStudents() {
    const box = $('rev-students');
    $('rev-count').textContent = students.length ? `${students.length}명` : '';
    if (!students.length) {
      box.innerHTML = '<p class="small muted">아직 명단이 없습니다. 위 칸에 붙여 넣어 주세요.</p>';
      return;
    }
    const uploaded = (id) => subs.filter((s) => s.student_id === id && !s.deleted_at).length;
    const given = (id) => ratings.filter((r) => r.rater_id === id).length;
    box.innerHTML = `
      <div class="rev-scroll"><table class="rev-table">
        <thead><tr><th>이름</th><th>학번</th><th>개인 코드</th><th class="num">올린 결과물</th><th class="num">평가한 수</th><th></th></tr></thead>
        <tbody>${students.map((s) => `
          <tr data-id="${esc(s.id)}">
            <td>${esc(s.name)}</td><td>${esc(s.student_no)}</td>
            <td><code class="rev-code">${esc(s.code)}</code></td>
            <td class="num">${uploaded(s.id)}</td><td class="num">${given(s.id)}</td>
            <td class="rev-actions">
              <button class="btn btn--ghost btn--sm rev-reset" type="button">새 코드</button>
              <button class="btn btn--ghost btn--sm rev-del" type="button">빼기</button>
            </td>
          </tr>`).join('')}
        </tbody>
      </table></div>`;

    box.querySelectorAll('tr[data-id]').forEach((tr) => {
      const s = studentOf(tr.dataset.id);
      tr.querySelector('.rev-reset').addEventListener('click', async () => {
        if (!confirm(`${s.name} 학생의 개인 코드를 새로 뽑을까요?\n예전 코드는 더 이상 쓸 수 없고, 그 코드로 열어 둔 브라우저도 다시 넣어야 합니다.`)) return;
        try {
          s.code = await API.resetStudentCode(s.id);
          tr.querySelector('.rev-code').textContent = s.code;
        } catch (err) { alert('바꾸지 못했습니다: ' + (err.message || err)); }
      });
      tr.querySelector('.rev-del').addEventListener('click', async () => {
        const n = ratings.filter((r) => r.rater_id === s.id).length;
        if (!confirm(`${s.name} 학생을 명단에서 뺄까요?` +
          (n ? `\n이 학생이 매긴 점수 ${n}건도 함께 지워집니다.` : '') +
          '\n올린 결과물은 갤러리에 그대로 남습니다.')) return;
        try {
          await API.deleteStudent(s.id);
          await refresh();
        } catch (err) { alert('빼지 못했습니다: ' + (err.message || err)); }
      });
    });
  }

  function download(name, head, rows) {
    const q = (v) => `"${String(v ?? '').replaceAll('"', '""')}"`;
    const lines = [head.map(q).join(',')].concat(rows.map((r) => r.map(q).join(',')));
    const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    URL.revokeObjectURL(a.href);
  }
  const courseTitle = () => (courses.find((c) => c.id === courseId) || {}).title || courseId;
  const today = () => new Date().toISOString().slice(0, 10);

  function exportCodes() {
    download(`개인코드_${courseTitle()}_${today()}.csv`, ['이름', '학번', '개인 코드'],
      students.map((s) => [s.name, s.student_no, s.code]));
  }

  // 잘라서 나눠 줄 수 있는 쪽지. 새 창에서 인쇄합니다.
  function printSlips() {
    if (!students.length) return;
    const w = window.open('', '_blank');
    if (!w) { alert('팝업이 막혀 있습니다. 이 사이트의 팝업을 허용해 주세요.'); return; }
    const url = new URL('gallery.html?course=' + encodeURIComponent(courseId), location.href).href;
    w.document.write(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>개인 코드 쪽지</title>
      <style>
        body { font-family: system-ui, 'Noto Sans KR', sans-serif; margin: 12mm; color: #111; }
        .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 0; }
        .slip { border: 1px dashed #999; padding: 5mm 4mm; break-inside: avoid; font-size: 10pt; line-height: 1.5; }
        .code { font: 700 18pt ui-monospace, Menlo, Consolas, monospace; letter-spacing: .12em; margin: 1mm 0; }
        .muted { color: #555; font-size: 8.5pt; }
      </style></head><body>
      <div class="grid">${students.map((s) => `
        <div class="slip">
          <div><strong>${esc(s.name)}</strong> · ${esc(s.student_no)}</div>
          <div class="code">${esc(s.code)}</div>
          <div class="muted">${esc(courseTitle())} 결과물 올리기·동료평가용 개인 코드입니다. 다른 사람에게 알려 주지 마세요.</div>
          <div class="muted">${esc(url)}</div>
        </div>`).join('')}
      </div>
      <script>window.onload = () => window.print();<\/script>
      </body></html>`);
    w.document.close();
  }

  /* ---------- 평가 결과 ---------- */

  // 결과물을 올린 학생. 명단과 이어지지 않았으면 학번·이름으로 짐작만 합니다.
  function ownerOf(sub) {
    if (sub.student_id) return studentOf(sub.student_id);
    return null;
  }
  function guessOwner(sub) {
    return students.find((s) => sub.student_no && s.student_no === String(sub.student_no).trim())
      || students.find((s) => norm(s.name) === norm(sub.author_name)) || null;
  }
  // 명단으로 이은 뒤에 보니 본인 점수였던 것(예전 결과물)을 걸러 냅니다.
  const isSelfRating = (sub, r) => (sub.student_id && sub.student_id === r.rater_id)
    || (!sub.student_id && (() => { const g = guessOwner(sub); return g && g.id === r.rater_id; })());

  function stats(sub) {
    const crit = settings.rating_criteria || [];
    const rs = ratings.filter((r) => r.submission_id === sub.id && !isSelfRating(sub, r));
    const per = crit.map((_, i) => avg(rs.map((r) => r.scores[i]).filter((x) => x != null)));
    const all = avg(rs.flatMap((r) => r.scores));
    return { rs, per, all, selfN: ratings.filter((r) => r.submission_id === sub.id && isSelfRating(sub, r)).length };
  }

  function paintResults() {
    const box = $('rev-results');
    const crit = settings.rating_criteria || [];
    const list = subs.filter((s) => !s.deleted_at);
    $('rev-res-count').textContent = `결과물 ${list.length}건 · 점수 ${ratings.length}건`;
    if (!list.length) {
      box.innerHTML = '<p class="small muted">이 과목에 올라온 결과물이 없습니다.</p>';
      return;
    }
    const studentOptions = (sub) => {
      const g = sub.student_id ? null : guessOwner(sub);
      return `<option value="">— 잇지 않음 —</option>` + students.map((s) =>
        `<option value="${esc(s.id)}" ${sub.student_id === s.id ? 'selected' : ''}>${esc(s.name)} (${esc(s.student_no)})${g && g.id === s.id ? ' · 추천' : ''}</option>`).join('');
    };
    const rows = list.map((sub) => ({ sub, st: stats(sub) }))
      .sort((a, b) => (b.st.all ?? -1) - (a.st.all ?? -1));

    box.innerHTML = `
      <div class="rev-scroll"><table class="rev-table">
        <thead><tr>
          <th>결과물</th><th>올린 학생</th><th class="num">평가 수</th>
          ${crit.map((c) => `<th class="num">${esc(c)}</th>`).join('')}
          <th class="num">평균(10점)</th><th class="num">합계(${crit.length * 10}점)</th>
        </tr></thead>
        <tbody>${rows.map(({ sub, st }) => `
          <tr data-id="${esc(sub.id)}">
            <td><strong>${esc(sub.title)}</strong>
              <span class="small muted" style="display:block">${esc(sub.author_name)}${sub.student_no ? ' · ' + esc(sub.student_no) : ''}${sub.visibility === 'private' ? ' · 비공개' : ''}${sub.pack_name ? ' · 📦 꾸러미' : ''}</span></td>
            <td>${students.length ? `<select class="rev-link" aria-label="올린 학생">${studentOptions(sub)}</select>` : '<span class="small muted">명단 없음</span>'}
              ${!sub.student_id && guessOwner(sub) ? '<span class="small" style="display:block; color:var(--gold)">아직 잇지 않음</span>' : ''}</td>
            <td class="num">${st.rs.length}${st.selfN ? ` <span class="small" style="color:var(--danger)" title="본인 점수는 평균에서 뺐습니다">(+본인 ${st.selfN})</span>` : ''}</td>
            ${st.per.map((x) => `<td class="num">${f1(x)}</td>`).join('')}
            <td class="num"><strong>${f1(st.all)}</strong></td>
            <td class="num">${st.per.every((x) => x != null) && st.rs.length ? f1(st.per.reduce((a, b) => a + b, 0)) : '—'}</td>
          </tr>
          ${st.rs.length ? `<tr class="rev-detail"><td colspan="${5 + crit.length}">
            <details><summary>점수와 의견 ${st.rs.length}건 보기</summary>
              <ul>${st.rs.map((r) => {
                const who = studentOf(r.rater_id);
                return `<li><strong>${esc(who ? who.name : '(명단에서 빠진 학생)')}</strong>
                  ${crit.map((c, i) => `${esc(c)} ${r.scores[i]}`).join(' · ')}
                  ${r.comment ? `<span class="muted"> — ${esc(r.comment)}</span>` : ''}
                  <button class="btn btn--ghost btn--sm rev-rdel" type="button" data-rater="${esc(r.rater_id)}">지우기</button></li>`;
              }).join('')}</ul>
            </details></td></tr>` : ''}`).join('')}
        </tbody>
      </table></div>`;

    box.querySelectorAll('.rev-link').forEach((selEl) => {
      selEl.addEventListener('change', async () => {
        const id = selEl.closest('tr').dataset.id;
        selEl.disabled = true;
        try {
          await API.linkSubmission(id, selEl.value || null);
          const sub = subs.find((s) => s.id === id);
          sub.student_id = selEl.value || null;
          paintStudents();
          paintResults();
        } catch (err) {
          alert('잇지 못했습니다: ' + (err.message || err));
          selEl.disabled = false;
        }
      });
    });
    box.querySelectorAll('.rev-rdel').forEach((b) => {
      b.addEventListener('click', async () => {
        const subId = b.closest('tr').previousElementSibling.dataset.id;
        if (!confirm('이 점수를 지울까요? 되돌릴 수 없습니다.')) return;
        try {
          await API.deleteRating(subId, b.dataset.rater);
          ratings = ratings.filter((r) => !(r.submission_id === subId && r.rater_id === b.dataset.rater));
          paintStudents();
          paintResults();
        } catch (err) { alert('지우지 못했습니다: ' + (err.message || err)); }
      });
    });
  }

  function exportSummary() {
    const crit = settings.rating_criteria || [];
    const list = subs.filter((s) => !s.deleted_at);
    download(`동료평가_요약_${courseTitle()}_${today()}.csv`,
      ['제목', '이름', '학번', '명단 연결', '평가 수', ...crit.map((c) => `${c} 평균`), '평균(10점)', `합계(${crit.length * 10}점)`],
      list.map((sub) => {
        const st = stats(sub);
        const o = ownerOf(sub);
        return [sub.title, o ? o.name : sub.author_name, o ? o.student_no : sub.student_no, o ? '예' : '아니오',
          st.rs.length, ...st.per.map((x) => (x == null ? '' : x.toFixed(2))),
          st.all == null ? '' : st.all.toFixed(2),
          st.rs.length && st.per.every((x) => x != null) ? st.per.reduce((a, b) => a + b, 0).toFixed(2) : ''];
      }));
  }

  function exportDetail() {
    const crit = settings.rating_criteria || [];
    const rows = [];
    subs.filter((s) => !s.deleted_at).forEach((sub) => {
      ratings.filter((r) => r.submission_id === sub.id).forEach((r) => {
        const who = studentOf(r.rater_id);
        const o = ownerOf(sub);
        rows.push([sub.title, o ? o.name : sub.author_name, who ? who.name : '', who ? who.student_no : '',
          ...crit.map((_, i) => r.scores[i]), r.comment || '', isSelfRating(sub, r) ? '본인(평균 제외)' : '', r.updated_at]);
      });
    });
    download(`동료평가_전체점수_${courseTitle()}_${today()}.csv`,
      ['결과물', '올린 학생', '평가한 학생', '평가한 학생 학번', ...crit, '의견', '비고', '마지막 저장'], rows);
  }

  return { init };
})();
