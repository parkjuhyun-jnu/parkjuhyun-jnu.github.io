/* ==========================================================================
   수업 자료 페이지의 '이해가 안 돼요' 단추
   절 제목마다 단추를 붙이고, 누르면 그 자리에 작은 칸이 열립니다.
   의견은 Supabase(supabase/7-page-feedback.sql)에 저장되고 관리자만 읽습니다.

   쓰는 법: 페이지에 config.js, api.js 다음에 이 파일을 넣습니다.
   단추를 붙일 제목은 data-fb 속성이 있는 요소, 또는 아래 SELECTORS 에 맞는 제목입니다.
   ========================================================================== */
(function () {
  const SELECTORS = ['main [data-fb]', 'main h2.part[id]', 'main .flow h3[id]', 'main section.step[id] > h3'];
  const page = location.pathname.replace(/^\/+/, '').replace(/index\.html$/, '').toLowerCase() || 'home';
  const escHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function titleOf(h) {
    const c = h.cloneNode(true);
    c.querySelectorAll('.fb-btn, .no, .where').forEach((x) => x.remove());
    return c.textContent.replace(/\s+/g, ' ').trim().slice(0, 200);
  }
  function idOf(h) {
    return h.id || (h.parentElement && h.parentElement.id) || '';
  }

  function form(sectionId, sectionTitle) {
    const f = document.createElement('form');
    f.className = 'fb-form';
    f.innerHTML = `
      <p class="fb-lead"><b>${sectionTitle ? `「${escHtml(sectionTitle)}」에서 ` : ''}이해가 안 되는 곳을 구체적으로 적어 주세요.</b>
        어느 문장이나 낱말인지, 무엇을 하려다 막혔는지 적으면 고치기 쉽습니다. 의견은 교수님만 봅니다.</p>
      <label><span>무엇이 이해가 안 되나요? <span class="fb-req">*</span></span>
        <textarea name="q" maxlength="1500" rows="3" required placeholder="예) '유형별 요소 테이블을 1:1로 잇는다'는 말이 무슨 뜻인지 모르겠습니다. rec_id를 두 번 쓰는 이유가 궁금합니다."></textarea></label>
      <label><span>나는 이렇게 이해했어요 (선택)</span>
        <textarea name="u" maxlength="1500" rows="2" placeholder="예) 유형마다 테이블을 새로 만들어 레코드를 한 번 더 넣는 것으로 이해했습니다."></textarea></label>
      <label><span>이름 (선택)</span>
        <input name="n" maxlength="40" autocomplete="name"></label>
      <div class="fb-row">
        <button class="btn btn--sm" type="submit">보내기</button>
        <button class="btn btn--ghost btn--sm" type="button" data-close>닫기</button>
      </div>
      <p class="fb-msg" role="status"></p>
      <p class="fb-note">답을 단 질문은 이름 없이 이 페이지의 '질문과 답'에 실릴 수 있습니다.</p>`;
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const msg = f.querySelector('.fb-msg');
      const q = f.q.value.trim();
      if (q.length < 2) { msg.textContent = '무엇이 이해가 안 되는지 적어 주세요.'; msg.className = 'fb-msg fb-bad'; return; }
      const btn = f.querySelector('button[type="submit"]');
      btn.disabled = true;
      msg.textContent = '보내는 중…';
      msg.className = 'fb-msg';
      try {
        await API.submitFeedback({ page, section: sectionId, sectionTitle, question: q, understood: f.u.value.trim(), name: f.n.value.trim() });
        f.q.value = ''; f.u.value = '';
        msg.textContent = '보냈습니다. 고맙습니다. 반영되면 이 페이지 맨 위 \'고친 내용\'에 적힙니다.';
        msg.className = 'fb-msg fb-ok';
      } catch (err) {
        msg.textContent = '보내지 못했습니다: ' + (err.message || err);
        msg.className = 'fb-msg fb-bad';
      } finally {
        btn.disabled = false;
      }
    });
    f.querySelector('[data-close]').addEventListener('click', () => { f.hidden = true; });
    return f;
  }

  function attach(h) {
    if (h.querySelector('.fb-btn')) return;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'fb-btn';
    b.textContent = '이해가 안 돼요';
    b.setAttribute('aria-label', `${titleOf(h)}: 이해가 안 되는 곳 적기`);
    h.appendChild(b);
    let f = null;
    b.addEventListener('click', () => {
      if (!f) { f = form(idOf(h), titleOf(h)); h.insertAdjacentElement('afterend', f); }
      else f.hidden = !f.hidden;
      if (!f.hidden) f.q.focus();
    });
  }

  function init() {
    if (typeof API === 'undefined') return;
    const seen = new Set();
    SELECTORS.forEach((sel) => document.querySelectorAll(sel).forEach((h) => { if (!seen.has(h)) { seen.add(h); attach(h); } }));
    // 페이지 맨 아래: 절과 상관없는 의견
    const wrap = document.querySelector('main .wrap');
    if (wrap && !document.getElementById('fb-page')) {
      const box = document.createElement('section');
      box.id = 'fb-page';
      box.className = 'fb-page';
      box.innerHTML = '<h2 class="fb-page__h">이 페이지에서 이해가 안 되는 곳이 있나요?</h2>';
      box.appendChild(form('', ''));
      wrap.appendChild(box);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
