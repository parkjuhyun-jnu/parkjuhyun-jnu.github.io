/* ==========================================================================
   결과물 갤러리
   - 과목을 고르지 않으면: 모든 과목의 "모두 공개" 결과물
   - 과목을 고르면: 그 과목의 결과물 (수업 코드를 풀면 수업 공개까지)
   ========================================================================== */
(function () {
  const selectEl  = document.getElementById('course-select');
  const worksEl   = document.getElementById('works');
  const statusEl  = document.getElementById('status');
  const lockEl    = document.getElementById('lock-area');
  const lockBtn   = document.getElementById('lock-btn');
  const uploadEl  = document.getElementById('upload-link');
  const reviewEl  = document.getElementById('review-area');

  const themeEl   = document.getElementById('theme-filters');

  let courses = [];
  let current = param('course');
  let activeTheme = param('theme') || 'all';

  // 동료평가(supabase/5-peer-review.sql). 명단이 있는 과목에서만 나타납니다.
  // info: {has_roster, rating_open, criteria}, me: 이 브라우저의 학생, mine: 내가 매긴 점수
  let review = { info: { has_roster: false, rating_open: false, criteria: [] }, me: null, mine: {} };
  let shownRows = [];
  let askAgain = false;       // '개인 코드 다시 넣기'를 눌렀는지

  // 과목의 theme(data/courses.json)으로 결과물을 주제별로 묶습니다.
  const THEME_LABEL = {
    reading: '독서 리터러시',
    mil: '정보미디어 리터러시',
    school: '학교도서관',
    policy: '정책·법령',
    library: '도서관·정보조직',
  };

  if (API.mode === 'demo') {
    const banner = document.getElementById('demo-banner');
    banner.style.display = '';
    document.getElementById('clear-demo').addEventListener('click', () => {
      if (confirm('이 브라우저에 저장된 데모 자료를 모두 지울까요?')) {
        API.clearDemo();
        location.reload();
      }
    });
  }

  let isAdmin = false;   // 관리자는 '공개 범위' 단추로 바로 바꿉니다
  API.currentAdmin().then((a) => { isAdmin = Boolean(a); }).catch(() => {});

  init();

  async function init() {
    try {
      courses = await API.listCourses();
    } catch {
      statusEl.textContent = '과목 정보를 불러오지 못했습니다.';
      return;
    }

    courses.forEach((c) => {
      const o = document.createElement('option');
      o.value = c.id;
      o.textContent = `${c.title} (${c.term})`;
      selectEl.appendChild(o);
    });

    if (current && courses.some((c) => c.id === current)) {
      selectEl.value = current;
    } else {
      current = '';
    }

    selectEl.addEventListener('change', () => {
      current = selectEl.value;
      const url = new URL(location.href);
      if (current) url.searchParams.set('course', current);
      else url.searchParams.delete('course');
      history.replaceState(null, '', url);
      load();
    });

    lockBtn.addEventListener('click', () => {
      API.lock(current);
      load();
    });

    bindReview();

    load();
  }

  async function load() {
    lockEl.innerHTML = '';
    reviewEl.innerHTML = '';
    worksEl.innerHTML = '';
    review = { info: { has_roster: false, rating_open: false, criteria: [] }, me: null, mine: {} };
    statusEl.innerHTML = '<span class="spinner"></span> 불러오는 중…';

    uploadEl.href = current ? `upload.html?course=${encodeURIComponent(current)}` : 'upload.html';

    try {
      if (!current) {
        const rows = await API.listPublic();
        statusEl.textContent = rows.length
          ? `모두 공개된 결과물 ${rows.length}건`
          : '';
        lockBtn.style.display = 'none';
        buildThemeFilters(rows);
        renderRows(filterByTheme(rows), true);
        return;
      }

      themeEl.hidden = true;
      const course = courses.find((c) => c.id === current);
      review.info = await API.reviewInfo(current);
      if (review.info.has_roster) review.me = await API.myStudent(current);
      const unlocked = review.me ? true : await API.verifyUnlock(current);
      lockBtn.style.display = unlocked && !review.me ? '' : 'none';
      if (review.info.rating_open && review.me) review.mine = await API.myRatings(current);

      const rows = await API.listSubmissions(current);
      statusEl.textContent = review.me
        ? `${course.title} — ${review.me.name} 님으로 열람 중 · ${rows.length}건`
        : unlocked
          ? `${course.title} — 수업 코드로 열람 중 · ${rows.length}건`
          : `${course.title} — 모두 공개된 결과물만 보입니다 · ${rows.length}건`;

      if (!unlocked) renderLock(course);
      renderRows(rows, false);
      renderReviewBar(unlocked);
    } catch (err) {
      statusEl.textContent = '';
      worksEl.innerHTML = '';
      lockEl.innerHTML = `<div class="notice notice--danger"><strong>불러오지 못했습니다</strong>${esc(err.message || err)}</div>`;
    }
  }

  function renderLock(course) {
    const roster = review.info.has_roster;
    lockEl.innerHTML = `
      <div class="lock">
        <div class="lock__icon">🔐</div>
        <h2 style="font-size:1.15rem; margin-bottom:.4rem">${roster ? '개인 코드를 입력하세요' : '수업 코드를 입력하세요'}</h2>
        <p class="small muted">${roster
          ? `${esc(course.title)} 수강생은 수업 시간에 받은 <strong>개인 코드</strong>를 넣으면
             수업 안에서만 공개된 결과물까지 보고${review.info.rating_open ? ', 동료평가도 할 수 있습니다' : ' 결과물을 올릴 수 있습니다'}.`
          : `${esc(course.title)} 수강생에게 안내된 코드를 넣으면
             수업 안에서만 공개된 결과물까지 볼 수 있습니다.`}</p>
        <form id="code-form" style="margin-top:1.2rem">
          <div class="field">
            <label class="sr-only" for="code">수업 코드</label>
            <input type="text" id="code" autocomplete="off" placeholder="${roster ? '개인 코드 (예: K7M2QX)' : '수업 코드'}" required>
          </div>
          <button class="btn" type="submit" style="width:100%">열어 보기</button>
          <p class="small" id="code-msg" style="margin:.7rem 0 0; min-height:1.2em"></p>
        </form>
      </div>`;

    const form = document.getElementById('code-form');
    const msg = document.getElementById('code-msg');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = form.querySelector('button');
      btn.disabled = true;
      msg.textContent = '';
      msg.className = 'small';
      try {
        const code = document.getElementById('code').value;
        // 명단이 있는 과목은 개인 코드를 먼저 보고, 아니면 수업 코드로 봅니다.
        if (roster && await API.unlockStudent(current, code)) { load(); return; }
        const ok = await API.unlock(current, code);
        if (ok) { load(); return; }
        msg.textContent = '코드가 맞지 않습니다. 다시 확인해 주세요.';
        msg.className = 'small';
        msg.style.color = 'var(--danger)';
      } catch (err) {
        msg.textContent = err.message || '확인 중 문제가 생겼습니다.';
        msg.style.color = 'var(--danger)';
      } finally {
        btn.disabled = false;
      }
    });
  }

  /* ---------- 주제 필터 ---------- */
  const themeOf = (row) => (courses.find((c) => c.id === row.course_id) || {}).theme || '';

  function filterByTheme(rows) {
    return activeTheme === 'all' ? rows : rows.filter((r) => themeOf(r) === activeTheme);
  }

  function buildThemeFilters(rows) {
    const counts = {};
    rows.forEach((r) => { const t = themeOf(r); if (t) counts[t] = (counts[t] || 0) + 1; });
    const keys = Object.keys(THEME_LABEL).filter((k) => counts[k]);
    if (keys.length < 2) { themeEl.hidden = true; activeTheme = 'all'; return; }
    if (activeTheme !== 'all' && !counts[activeTheme]) activeTheme = 'all';

    themeEl.innerHTML = '';
    [['all', '전체 주제', rows.length], ...keys.map((k) => [k, THEME_LABEL[k], counts[k]])].forEach(([key, label, n]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip';
      b.dataset.theme = key;
      b.textContent = `${label} ${n}`;
      b.setAttribute('aria-pressed', String(key === activeTheme));
      b.addEventListener('click', () => {
        activeTheme = key;
        const url = new URL(location.href);
        if (key === 'all') url.searchParams.delete('theme'); else url.searchParams.set('theme', key);
        history.replaceState(null, '', url);
        themeEl.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.theme === key)));
        const shown = filterByTheme(rows);
        statusEl.textContent = key === 'all'
          ? `모두 공개된 결과물 ${rows.length}건`
          : `${label} 결과물 ${shown.length}건 (전체 ${rows.length}건)`;
        renderRows(shown, true);
      });
      themeEl.appendChild(b);
    });
    themeEl.hidden = false;
  }

  function renderRows(rows, showCourse) {
    if (!rows.length) {
      worksEl.innerHTML = `
        <div class="empty" style="grid-column:1/-1">
          <div class="empty__icon">🗂️</div>
          <p>아직 올라온 결과물이 없습니다.</p>
          <a class="btn btn--ghost btn--sm" href="${esc(uploadEl.href)}">첫 번째로 올리기</a>
        </div>`;
      return;
    }
    shownRows = rows;
    const titleOf = (id) => (courses.find((c) => c.id === id) || {}).title || '';
    worksEl.innerHTML = rows
      .map((r) => workCard(r, {
        courseTitle: showCourse ? titleOf(r.course_id) : '',
        selfDelete: true,
        extra: showCourse ? '' : reviewHtml(r),
      }))
      .join('');
    bindSelfDelete();
    bindVisibility();
  }

  /* ---------- 동료평가 ---------- */
  // 자기 결과물 막기와 점수 범위 확인은 서버가 다시 합니다. 여기서는 단추만 알맞게 보여 줍니다.

  const normName = (x) => String(x || '').toLowerCase().replace(/\s+/g, '');

  function isSelf(r) {
    const me = review.me;
    if (!me) return false;
    if (r.student_id) return r.student_id === me.id;
    return Boolean(r.student_no && me.student_no && r.student_no.trim() === me.student_no.trim())
      || normName(r.author_name) === normName(me.name);
  }

  const rateable = (r) => !r.deleted_at && r.visibility !== 'private';

  function reviewHtml(r) {
    if (!review.info.rating_open || !review.me || !rateable(r)) return '';
    if (isSelf(r)) {
      return `<div class="review" data-id="${esc(r.id)}"><span class="review__self">내 결과물 · 평가하지 않습니다</span></div>`;
    }
    const crit = review.info.criteria;
    const mine = review.mine[r.id];
    const opts = (v) => `<option value="">고르기</option>` +
      Array.from({ length: 10 }, (_, i) => 10 - i)
        .map((n) => `<option value="${n}" ${Number(v) === n ? 'selected' : ''}>${n}점</option>`).join('');
    return `
      <div class="review" data-id="${esc(r.id)}">
        ${mine ? `<span class="review__done">✓ 내가 매긴 점수 · ${crit.map((c, i) => `${esc(c)} ${mine.scores[i]}`).join(' · ')}</span>` : ''}
        <div><button class="btn btn--sm ${mine ? 'btn--ghost' : ''} review-open" type="button">${mine ? '평가 고치기' : '평가하기'}</button></div>
        <form class="review__form" hidden>
          <p class="small muted mb-0">항목마다 1점(아쉬움)부터 10점(아주 뛰어남)까지 고르세요. 점수와 의견은 담당 교수만 봅니다.</p>
          <div class="review__grid">
            ${crit.map((c, i) => `
              <label>${esc(c)}
                <select name="s${i}" required>${opts(mine ? mine.scores[i] : '')}</select>
              </label>`).join('')}
          </div>
          <label class="sr-only" for="rc-${esc(r.id)}">의견</label>
          <textarea id="rc-${esc(r.id)}" name="comment" maxlength="500" placeholder="한두 줄 의견 (선택)">${esc(mine && mine.comment ? mine.comment : '')}</textarea>
          <div class="selfdel__row">
            <button class="btn btn--sm" type="submit">${mine ? '고친 점수 저장' : '점수 저장'}</button>
            <button class="btn btn--ghost btn--sm review-cancel" type="button">취소</button>
          </div>
          <p class="small review__msg" role="status"></p>
        </form>
      </div>`;
  }

  function reviewCounts() {
    const targets = shownRows.filter((r) => rateable(r) && !isSelf(r));
    return { total: targets.length, done: targets.filter((r) => review.mine[r.id]).length };
  }

  function renderReviewBar(unlocked) {
    const { info, me } = review;
    reviewEl.innerHTML = '';
    if (!info.has_roster || !unlocked) return;      // 잠겨 있으면 위 잠금 칸이 개인 코드를 받습니다

    if (me && !askAgain) {
      const lead = info.rating_open
        ? (() => {
          const { total, done } = reviewCounts();
          return `<strong>동료평가 중</strong> · <strong>${esc(me.name)}</strong> 님으로 평가합니다.
            평가한 결과물 <strong>${done}</strong> / ${total}건.
            항목(${info.criteria.map(esc).join('·')})마다 10점 만점이며, 점수와 의견은 담당 교수만 봅니다. 자기 결과물은 평가하지 않습니다.`;
        })()
        : `<strong>${esc(me.name)}</strong> 님으로 확인되어 있습니다. 동료평가는 담당 교수가 열면 이 화면에서 할 수 있습니다.`;
      reviewEl.innerHTML = `
        <div class="notice notice--info review-bar">
          <span style="flex:1 1 320px">${lead}</span>
          <button class="btn btn--ghost btn--sm" type="button" id="review-switch">내가 아니면: 개인 코드 다시 넣기</button>
        </div>`;
      document.getElementById('review-switch').addEventListener('click', () => {
        askAgain = true;
        renderReviewBar(unlocked);
      });
      return;
    }

    if (!info.rating_open && !askAgain) return;
    reviewEl.innerHTML = `
      <div class="notice notice--info review-bar">
        <span style="flex:1 1 300px">${info.rating_open
          ? '<strong>동료평가 중</strong> · 수업 시간에 받은 <strong>개인 코드</strong>를 넣으면 다른 수강생의 결과물을 평가할 수 있습니다.'
          : '수업 시간에 받은 <strong>개인 코드</strong>를 넣어 주세요.'}</span>
        <form id="review-code-form">
          <label class="sr-only" for="review-code">개인 코드</label>
          <input type="text" id="review-code" autocomplete="off" placeholder="개인 코드" required>
          <button class="btn btn--sm" type="submit">확인</button>
          ${askAgain ? '<button class="btn btn--ghost btn--sm" type="button" id="review-code-cancel">취소</button>' : ''}
        </form>
        <p class="small mb-0" id="review-code-msg" style="flex-basis:100%; min-height:0"></p>
      </div>`;
    const form = document.getElementById('review-code-form');
    const msg = document.getElementById('review-code-msg');
    const cancel = document.getElementById('review-code-cancel');
    if (cancel) cancel.addEventListener('click', () => { askAgain = false; renderReviewBar(unlocked); });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = form.querySelector('button[type="submit"]');
      btn.disabled = true;
      msg.textContent = '확인 중…';
      msg.style.color = '';
      try {
        const me2 = await API.unlockStudent(current, document.getElementById('review-code').value);
        if (me2) { askAgain = false; load(); return; }
        msg.textContent = '개인 코드가 맞지 않습니다. 대소문자는 상관없습니다.';
        msg.style.color = 'var(--danger)';
      } catch (err) {
        msg.textContent = err.message || '확인 중 문제가 생겼습니다.';
        msg.style.color = 'var(--danger)';
      } finally {
        btn.disabled = false;
      }
    });
  }

  /** 카드의 평가 칸 단추와 저장. 카드를 새로 그려도 되도록 목록 전체에 한 번만 겁니다. */
  function bindReview() {
    worksEl.addEventListener('click', (e) => {
      const box = e.target.closest('.review');
      if (!box) return;
      const form = box.querySelector('.review__form');
      const openBtn = box.querySelector('.review-open');
      if (e.target.closest('.review-open')) {
        form.hidden = false;
        openBtn.parentElement.style.display = 'none';
        const first = form.querySelector('select');
        if (first) first.focus();
      } else if (e.target.closest('.review-cancel')) {
        box.outerHTML = reviewHtml(shownRows.find((r) => r.id === box.dataset.id) || {});
      }
    });

    worksEl.addEventListener('submit', async (e) => {
      const form = e.target.closest('.review__form');
      if (!form) return;
      e.preventDefault();
      const box = form.closest('.review');
      const id = box.dataset.id;
      const msg = form.querySelector('.review__msg');
      const scores = [...form.querySelectorAll('select')].map((x) => x.value);
      if (scores.some((v) => !v)) {
        msg.textContent = '모든 항목에 점수를 골라 주세요.';
        msg.style.color = 'var(--danger)';
        return;
      }
      const comment = form.querySelector('textarea').value;
      const btn = form.querySelector('button[type="submit"]');
      btn.disabled = true;
      msg.textContent = '저장하는 중…';
      msg.style.color = '';
      try {
        await API.rateSubmission(id, scores, comment);
        review.mine[id] = { scores: scores.map(Number), comment: comment.trim() || null };
        box.outerHTML = reviewHtml(shownRows.find((r) => r.id === id));
        const done = worksEl.querySelector(`.review[data-id="${CSS.escape(id)}"] .review__done`);
        if (done) done.textContent += ' · 저장했습니다';
        renderReviewBar(true);
      } catch (err) {
        const text = err.message || '저장하지 못했습니다.';
        msg.textContent = text;
        msg.style.color = 'var(--danger)';
        btn.disabled = false;
        if (/개인 코드를 먼저|평가 기간이 아닙니다/.test(text)) setTimeout(load, 1800);
      }
    });
  }

  /* ---------- 올린 본인이 지우기 ---------- */

  /** 카드마다 '지우기' 단추와 이름·삭제 암호 칸을 묶습니다. */
  function bindSelfDelete() {
    worksEl.querySelectorAll('.selfdel-open').forEach((btn) => {
      const card = btn.closest('.work');
      const form = card && card.querySelector('.selfdel');
      if (!form) return;

      const pinEl = form.querySelector('input[name="pin"]');
      pinEl.addEventListener('input', () => {
        pinEl.value = pinEl.value.replace(/\D/g, '').slice(0, 4);
      });

      btn.addEventListener('click', () => openForm(card, 'delete'));
      const packBtn = card.querySelector('.selfpack-open');
      if (packBtn) packBtn.addEventListener('click', () => openForm(card, 'pack'));

      form.querySelector('[data-cancel]').addEventListener('click', () => {
        form.reset();
        form.querySelector('.selfdel__msg').textContent = '';
        form.hidden = true;
        card.querySelectorAll('.selfdel-open, .selfvis-open, .selfpack-open').forEach((b) => { b.style.display = ''; });
      });

      form.addEventListener('submit', (e) => onSelfDelete(e, form));
    });
  }

  /** 본인 확인 칸을 '지우기' 또는 '공개 범위 바꾸기' 용도로 엽니다. */
  function openForm(card, mode) {
    const form = card.querySelector('.selfdel');
    const vis = card.querySelector('.selfvis-open');
    form.dataset.mode = mode;
    const go = form.querySelector('button[type="submit"]');
    form.querySelector('.selfdel__file').hidden = mode !== 'pack';
    if (mode === 'pack') {
      go.textContent = '꾸러미 올리기';
      go.className = 'btn btn--sm';
      form.querySelector('.selfdel__lead').textContent =
        `실연 꾸러미(zip 하나, ${window.SITE_CONFIG.packMaxMB}MB까지)를 고르고, 올릴 때 적은 이름과 삭제 암호를 넣어 주세요.` +
        (window.SITE_CONFIG.bigFileEmail ? ` 더 크면 ${window.SITE_CONFIG.bigFileEmail} 으로 보내 주세요.` : '') +
        (card.querySelector('.work__pack') ? ' 새로 올리면 예전 꾸러미를 바꿉니다.' : '');
    } else if (mode === 'visibility') {
      const toPublic = vis.dataset.to === 'public';
      go.textContent = toPublic ? '모두 공개로 바꾸기' : '수업 공개로 바꾸기';
      go.className = 'btn btn--sm';
      form.querySelector('.selfdel__lead').textContent = toPublic
        ? '모두 공개로 바꾸면 수업 코드가 없는 사람도 볼 수 있습니다. 올릴 때 적은 이름과 삭제 암호를 넣어 주세요.'
        : '수업 공개로 바꾸면 수업 코드를 아는 사람만 볼 수 있습니다. 올릴 때 적은 이름과 삭제 암호를 넣어 주세요.';
    } else {
      go.textContent = '지우기';
      go.className = 'btn btn--danger btn--sm';
      form.querySelector('.selfdel__lead').textContent = '올릴 때 적은 이름과 삭제 암호(숫자 4자리)를 넣어 주세요.';
    }
    form.querySelector('.selfdel__msg').textContent = '';
    form.hidden = false;
    card.querySelectorAll('.selfdel-open, .selfvis-open, .selfpack-open').forEach((b) => { b.style.display = 'none'; });
    (mode === 'pack' ? form.querySelector('input[name="pack"]') : form.querySelector('input[name="name"]')).focus();
  }

  function bindVisibility() {
    worksEl.querySelectorAll('.selfvis-open').forEach((btn) => {
      const card = btn.closest('.work');
      btn.addEventListener('click', async () => {
        if (!isAdmin) { openForm(card, 'visibility'); return; }
        // 관리자는 확인 없이 바로 바꿉니다.
        btn.disabled = true;
        try {
          await API.setVisibility(btn.dataset.id, btn.dataset.to);
          load();
        } catch (err) {
          alert(err.message || '바꾸지 못했습니다.');
          btn.disabled = false;
        }
      });
    });
  }

  async function onSelfDelete(e, form) {
    e.preventDefault();
    const msg = form.querySelector('.selfdel__msg');
    const go = form.querySelector('button[type="submit"]');
    const name = form.querySelector('input[name="name"]').value;
    const pin = form.querySelector('input[name="pin"]').value;

    const fail = (text) => { msg.textContent = text; msg.style.color = 'var(--danger)'; };

    if (!name.trim() || !/^\d{4}$/.test(pin)) { fail('이름과 삭제 암호(숫자 4자리)를 넣어 주세요.'); return; }

    let packFile = null;
    if (form.dataset.mode === 'pack') {
      packFile = form.querySelector('input[name="pack"]').files[0] || null;
      if (!packFile) { fail('올릴 zip 파일을 골라 주세요.'); return; }
      if (!/\.zip$/i.test(packFile.name)) { fail('꾸러미는 zip 파일 하나로 묶어서 올려 주세요.'); return; }
      const max = window.SITE_CONFIG.packMaxMB;
      if (packFile.size > max * 1024 * 1024) {
        fail(`꾸러미가 너무 큽니다(${fmtSize(packFile.size)}). 최대 ${max}MB까지입니다. 설치 폴더(node_modules 등)나 큰 영상은 빼 주세요.` +
          (window.SITE_CONFIG.bigFileEmail ? ` 그래도 크면 ${window.SITE_CONFIG.bigFileEmail} 으로 보내 주세요.` : ''));
        return;
      }
    }

    go.disabled = true;
    msg.style.color = '';
    msg.textContent = packFile ? '확인하고 올리는 중… (파일이 크면 시간이 걸립니다)' : '확인 중…';
    try {
      const card = form.closest('.work');
      const ok = form.dataset.mode === 'pack'
        ? await API.attachPack(shownRows.find((r) => r.id === form.dataset.id), name, pin, packFile)
        : form.dataset.mode === 'visibility'
          ? await API.setOwnVisibility(form.dataset.id, name, pin, card.querySelector('.selfvis-open').dataset.to)
          : await API.deleteOwn(form.dataset.id, name, pin);
      if (ok) { load(); return; }
      fail('이름이나 삭제 암호가 맞지 않습니다.');
    } catch (err) {
      if (err && err.needsCode && form.dataset.mode === 'pack') {
        fail(current
          ? '수업 코드(개인 코드) 확인이 풀렸습니다. 위에서 코드를 다시 넣은 뒤 올려 주세요.'
          : '위에서 이 결과물의 과목을 고르고 수업 코드(개인 코드)를 넣은 뒤 올려 주세요.');
        return;
      }
      fail(err.message || ({ visibility: '바꾸지 못했습니다.', pack: '올리지 못했습니다.' }[form.dataset.mode] || '지우지 못했습니다.'));
    } finally {
      go.disabled = false;
    }
  }
})();
