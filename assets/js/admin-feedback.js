/* ==========================================================================
   관리 페이지 — 수업 자료 페이지의 '이해가 안 돼요' 의견
   목록 보기, 상태(새 의견·답함·반영함·보류)와 메모, 지우기, 복사(대화창에 붙여 넣기용), CSV.
   서버 규칙: supabase/7-page-feedback.sql
   ========================================================================== */
const FeedbackAdmin = (() => {
  const $ = (id) => document.getElementById(id);
  const STATUS = { new: '새 의견', answered: '답함', reflected: '반영함', hold: '보류' };
  let rows = [];
  let started = false;

  const fmt = (iso) => {
    const d = new Date(iso);
    return isNaN(d) ? '' : `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  };
  const pageName = (p) => (/sql-guide/.test(p) ? 'SQL 따라하기' : /final-project/.test(p) ? '기말 과제 안내' : p);

  async function init() {
    if (started || !$('fb-card')) return;
    started = true;
    if (API.mode === 'demo') {
      $('fb-setup').innerHTML = '<div class="notice notice--info">데모 모드에서는 쓸 수 없습니다.</div>';
      return;
    }
    ['fb-filter', 'fb-page-filter'].forEach((id) => $(id).addEventListener('change', paint));
    $('fb-copy').addEventListener('click', copyNew);
    $('fb-csv').addEventListener('click', csv);
    $('fb-reload').addEventListener('click', load);
    await load();
  }

  async function load() {
    try {
      rows = await API.listFeedback();
      $('fb-setup').innerHTML = '';
    } catch (err) {
      $('fb-setup').innerHTML = err.notSetUp
        ? `<div class="notice notice--danger"><strong>서버 설정이 아직 안 되었습니다.</strong>
           Supabase → SQL Editor 에 저장소의 <code>supabase/7-page-feedback.sql</code> 을 붙여 넣고 Run 을 누른 뒤 새로 고치세요.</div>`
        : `<div class="notice notice--danger">불러오지 못했습니다: ${esc(err.message || err)}</div>`;
      rows = [];
    }
    const pages = [...new Set(rows.map((r) => r.page))];
    const keep = $('fb-page-filter').value;
    $('fb-page-filter').innerHTML = '<option value="">모든 페이지</option>' +
      pages.map((p) => `<option value="${esc(p)}">${esc(pageName(p))}</option>`).join('');
    if (pages.includes(keep)) $('fb-page-filter').value = keep;
    paint();
  }

  function shown() {
    const st = $('fb-filter').value, pg = $('fb-page-filter').value;
    return rows.filter((r) => (!st || r.status === st) && (!pg || r.page === pg));
  }

  function paint() {
    const list = shown();
    const nNew = rows.filter((r) => r.status === 'new').length;
    $('fb-count').textContent = `모두 ${rows.length}건 · 새 의견 ${nNew}건`;
    const box = $('fb-list');
    if (!list.length) { box.innerHTML = '<p class="small muted">의견이 없습니다.</p>'; return; }
    box.innerHTML = list.map((r) => `
      <div class="fb-item" data-id="${esc(r.id)}" style="border-top:1px solid var(--line); padding:.7rem 0">
        <p class="small muted" style="margin:0">${esc(pageName(r.page))}${r.section_title ? ' · ' + esc(r.section_title) : ' · (페이지 전체)'} · ${esc(fmt(r.created_at))}${r.name ? ' · ' + esc(r.name) : ''}</p>
        <p style="margin:.25rem 0; white-space:pre-wrap">${esc(r.question)}</p>
        ${r.understood ? `<p class="small" style="margin:.2rem 0; color:var(--ink-soft); white-space:pre-wrap">이렇게 이해함: ${esc(r.understood)}</p>` : ''}
        <div class="row" style="gap:.4rem; align-items:center; margin-top:.3rem">
          <select class="fb-st" aria-label="상태" style="width:auto; padding:.25rem .5rem; font-size:.84rem">
            ${Object.entries(STATUS).map(([k, v]) => `<option value="${k}" ${r.status === k ? 'selected' : ''}>${v}</option>`).join('')}
          </select>
          <input class="fb-memo" placeholder="메모 (예: 12/9 ③단계 문장 고침)" value="${esc(r.memo || '')}" style="flex:1 1 220px; padding:.25rem .5rem; font-size:.84rem">
          <button class="btn btn--ghost btn--sm fb-save" type="button">메모 저장</button>
          <button class="btn btn--ghost btn--sm fb-del" type="button">지우기</button>
        </div>
      </div>`).join('');

    box.querySelectorAll('.fb-item').forEach((el) => {
      const id = el.dataset.id;
      const r = rows.find((x) => x.id === id);
      el.querySelector('.fb-st').addEventListener('change', async (e) => {
        try { await API.updateFeedback(id, { status: e.target.value }); r.status = e.target.value; paint(); }
        catch (err) { alert('바꾸지 못했습니다: ' + (err.message || err)); }
      });
      el.querySelector('.fb-save').addEventListener('click', async (e) => {
        const memo = el.querySelector('.fb-memo').value.trim();
        try { await API.updateFeedback(id, { memo: memo || null }); r.memo = memo; e.target.textContent = '저장했습니다'; setTimeout(() => { e.target.textContent = '메모 저장'; }, 1200); }
        catch (err) { alert('저장하지 못했습니다: ' + (err.message || err)); }
      });
      el.querySelector('.fb-del').addEventListener('click', async () => {
        if (!confirm('이 의견을 지울까요? 되돌릴 수 없습니다.')) return;
        try { await API.deleteFeedback(id); rows = rows.filter((x) => x.id !== id); paint(); }
        catch (err) { alert('지우지 못했습니다: ' + (err.message || err)); }
      });
    });
  }

  // 대화창에 붙여 넣기 좋게: 이름은 빼고, 페이지·절·질문·이해만
  async function copyNew() {
    const list = rows.filter((r) => r.status === 'new').slice().reverse();
    if (!list.length) { alert('새 의견이 없습니다.'); return; }
    const text = `[학생 의견 ${list.length}건, 이름 뺌]\n` + list.map((r, i) =>
      `${i + 1}. (${pageName(r.page)} · ${r.section_title || '페이지 전체'}${r.section ? ' #' + r.section : ''}) ${fmt(r.created_at)}\n` +
      `   질문: ${r.question.replace(/\n/g, ' ')}` + (r.understood ? `\n   이렇게 이해함: ${r.understood.replace(/\n/g, ' ')}` : '')).join('\n');
    try { await navigator.clipboard.writeText(text); }
    catch { const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); }
    const b = $('fb-copy'); const o = b.textContent; b.textContent = `${list.length}건 복사했습니다`; setTimeout(() => { b.textContent = o; }, 1600);
  }

  function csv() {
    const q = (v) => `"${String(v ?? '').replaceAll('"', '""')}"`;
    const head = ['시각', '페이지', '절', '질문', '이렇게 이해함', '이름', '상태', '메모'];
    const lines = [head.map(q).join(',')].concat(shown().map((r) =>
      [r.created_at, pageName(r.page), r.section_title || '', r.question, r.understood || '', r.name || '', STATUS[r.status], r.memo || ''].map(q).join(',')));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' }));
    a.download = `페이지_의견_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  return { init };
})();
