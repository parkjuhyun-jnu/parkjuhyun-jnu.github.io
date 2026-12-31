/* ==========================================================================
   공통 스크립트 — 모든 페이지에서 불러옵니다.
   메뉴 열기/닫기, 밝은·어두운 모드, 자잘한 도우미 함수
   ========================================================================== */

/* ---------- 도우미 ---------- */
const $  = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

/** HTML 특수문자를 안전하게 바꿉니다(사용자 입력을 화면에 넣을 때 필수). */
function esc(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/** 주소창의 ?이름=값 을 읽습니다. */
function param(name, fallback = '') {
  return new URLSearchParams(location.search).get(name) ?? fallback;
}

/** 2026-09-24T... → 2026.09.24 */
function fmtDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}.${p(d.getMonth() + 1)}.${p(d.getDate())}`;
}

/** 770000000 → "7억 7,000만 원" */
function fmtMoney(won) {
  const n = Number(won);
  if (!n) return '';
  const eok = Math.floor(n / 100000000);
  const man = Math.floor((n % 100000000) / 10000);
  const parts = [];
  if (eok) parts.push(`${eok}억`);
  if (man) parts.push(`${man.toLocaleString('ko-KR')}만`);
  if (!parts.length) return `${n.toLocaleString('ko-KR')}원`;
  return parts.join(' ') + ' 원';
}

/** "2026-06-30" → "2026.06" */
function fmtMonth(iso) {
  if (!iso) return '';
  const [y, m] = String(iso).split('-');
  return m ? `${y}.${m}` : y;
}

/**
 * 저역서 목록을 최신순으로 돌려줍니다.
 * 관리 페이지의 '연구 페이지 — 저역서'에서 저장한 목록이 있으면 그것을 씁니다
 * (site_settings 의 'books'. settings.js 를 불러온 페이지에서만 읽습니다).
 * 저장한 적이 없으면 KCI에서 만든 data/books.json 과 직접 적는 data/books-extra.json 을
 * 합칩니다. books-extra.json 을 못 읽어도 KCI 목록은 나옵니다.
 */
async function loadBooks() {
  const key = (b) => (Number(b.year) || 0) * 100 + (Number(b.month) || 0);
  const newestFirst = (list) => list.slice().sort((a, b) => key(b) - key(a));
  if (typeof readSetting === 'function') {
    const saved = await readSetting('books', null);
    if (saved && Array.isArray(saved.items)) return newestFirst(saved.items);
  }
  const [kci, extra] = await Promise.all([
    fetch('data/books.json').then((r) => r.json()),
    fetch('data/books-extra.json').then((r) => r.json()).catch(() => ({ items: [] })),
  ]);
  return newestFirst([...(kci.items || []), ...(extra.items || [])]);
}

/** 저역서 발행 시기: yearLabel 이 있으면 그것을, 없으면 2010.06 처럼 */
function bookWhen(b) {
  if (b.yearLabel) return String(b.yearLabel);
  return `${b.year || ''}${b.month ? '.' + String(b.month).padStart(2, '0') : ''}`;
}

/** 저역서 한 줄 설명: 펴낸 곳 · 공저자 · 맡은 일 · 설명 */
function bookCite(b) {
  return [b.publisher, b.authors, b.role, b.note].filter(Boolean).join(' · ');
}

/** 1536000 → 1.5MB */
function fmtSize(bytes) {
  if (!bytes && bytes !== 0) return '';
  const units = ['B', 'KB', 'MB', 'GB'];
  let n = Number(bytes), i = 0;
  while (n >= 1024 && i < units.length - 1) { n /= 1024; i++; }
  return `${n < 10 && i > 0 ? n.toFixed(1) : Math.round(n)}${units[i]}`;
}

/** 브라우저 저장소는 사생활 보호 모드에서 막힐 수 있어 항상 감싸 씁니다. */
const store = {
  get(key) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch { /* 무시 */ } },
  del(key) { try { localStorage.removeItem(key); } catch { /* 무시 */ } },
};

/* ---------- 밝은 / 어두운 모드 ---------- */
function applyTheme(mode) {
  if (mode === 'light' || mode === 'dark') {
    document.documentElement.setAttribute('data-theme', mode);
  } else {
    document.documentElement.removeAttribute('data-theme');
  }
}
applyTheme(store.get('theme')); // 깜빡임을 줄이려 즉시 적용

function currentTheme() {
  const saved = store.get('theme');
  if (saved) return saved;
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/* ---------- 디자인 선택 ----------
   방문자가 머리글의 '디자인' 단추로 네 가지 중 하나를 고릅니다.
   고른 값은 그 브라우저에만 기억됩니다. 스타일은 style.css 20~24절.
   처음 온 방문자에게는 '연구'가 보입니다. sw는 미리 보기 색(바탕, 글자, 강조)입니다. */
const DESIGN_DEFAULT = 'research';
const DESIGNS = [
  { id: 'research', ko: '연구',   en: 'Research', noteKo: '학술지처럼 선과 번호로 정리한 기본 화면', noteEn: 'Ruled and numbered like a journal (default)',   sw: ['#ffffff', '#15181d', '#1b3358'] },
  { id: 'reading',  ko: '독서',   en: 'Reading',  noteKo: '종이책의 본문처럼 차분히 읽히는 화면',     noteEn: 'Calm pages set like a printed book',           sw: ['#f4eee1', '#241f1a', '#855312'] },
  { id: 'library',  ko: '도서관', en: 'Library',  noteKo: '서가와 목록 카드가 떠오르는 화면',         noteEn: 'Shelves, call-number labels and catalog cards', sw: ['#e7eae2', '#1e241f', '#1f4d3f'] },
  { id: 'digital',  ko: '디지털', en: 'Digital',  noteKo: '격자와 고정폭 글자로 짠 데이터 화면',     noteEn: 'A data screen of grids and monospace labels',  sw: ['#f2f4f7', '#0b0f14', '#0f47d6'] },
];
/* 연구는 이미 불러오는 Pretendard와 Noto Serif KR만 씁니다. */
const DESIGN_FONTS = {
  reading: 'https://fonts.googleapis.com/css2?family=Gowun+Batang:wght@400;700&family=Nanum+Myeongjo:wght@700;800&display=swap',
  library: 'https://fonts.googleapis.com/css2?family=Hahmlet:wght@500;700&family=Nanum+Gothic+Coding:wght@400;700&display=swap',
  digital: 'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+KR:wght@400;500;600;700&family=Nanum+Gothic+Coding:wght@400;700&display=swap',
};
/* 2026. 12. 28. 이전의 디자인 이름을 기억한 브라우저는 가까운 새 디자인으로 넘깁니다. */
const DESIGN_ALIASES = { refined: 'research', catalog: 'library' };
function applyDesign(id) {
  id = DESIGN_ALIASES[id] || id;
  if (!DESIGNS.some((d) => d.id === id)) id = DESIGN_DEFAULT;
  document.documentElement.setAttribute('data-design', id);
  const href = DESIGN_FONTS[id];
  if (href && !document.querySelector(`link[data-design-font="${id}"]`)) {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    link.dataset.designFont = id;
    document.head.appendChild(link);
  }
  return id;
}
/** 고른 디자인을 기억합니다. 기본 디자인은 기억하지 않아, 나중에 기본이 바뀌면 따라갑니다. */
function rememberDesign(id) {
  if (id === DESIGN_DEFAULT) store.del('design'); else store.set('design', id);
}
{
  const saved = store.get('design');
  const applied = applyDesign(saved); // 깜빡임을 줄이려 즉시 적용
  if (saved && saved !== applied) rememberDesign(applied);
}

function initDesignPicker(navEl) {
  if (!navEl || navEl.querySelector('.design-pick')) return;
  const en = document.documentElement.lang === 'en';
  const wrap = document.createElement('div');
  wrap.className = 'design-pick';
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'design-pick__btn';
  btn.setAttribute('aria-expanded', 'false');
  btn.setAttribute('aria-controls', 'design-pick-panel');
  btn.title = en ? 'Choose a design' : '디자인 고르기';
  btn.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="4" width="17" height="12" rx="1.5"/><path d="M3.5 8h17M12 20v-4"/></svg>'
    + `<span class="design-pick__label">${en ? 'Design' : '디자인'}</span>`;
  const panel = document.createElement('div');
  panel.className = 'design-pick__panel';
  panel.id = 'design-pick-panel';
  panel.hidden = true;
  panel.setAttribute('role', 'group');
  panel.setAttribute('aria-label', en ? 'Site design' : '사이트 디자인');
  panel.innerHTML = DESIGNS.map((d) => `<button type="button" class="design-pick__opt" data-design-id="${d.id}">
      <span class="design-pick__sw" aria-hidden="true" style="--sw-bg:${d.sw[0]};--sw-ink:${d.sw[1]};--sw-ac:${d.sw[2]}">${en ? 'Aa' : '가'}</span>
      <strong>${en ? d.en : d.ko}</strong><span class="design-pick__note">${en ? d.noteEn : d.noteKo}</span></button>`).join('');
  wrap.append(btn, panel);
  navEl.insertBefore(wrap, navEl.querySelector('.theme-toggle'));

  const paint = () => {
    const cur = document.documentElement.getAttribute('data-design') || DESIGN_DEFAULT;
    panel.querySelectorAll('.design-pick__opt').forEach((o) => {
      o.setAttribute('aria-pressed', String(o.dataset.designId === cur));
    });
  };
  const close = () => { panel.hidden = true; btn.setAttribute('aria-expanded', 'false'); };
  paint();
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = panel.hidden;
    panel.hidden = !open;
    btn.setAttribute('aria-expanded', String(open));
    if (open) panel.querySelector('[aria-pressed="true"]')?.focus();
  });
  panel.addEventListener('click', (e) => {
    e.stopPropagation();
    const opt = e.target.closest('.design-pick__opt');
    if (!opt) return;
    rememberDesign(applyDesign(opt.dataset.designId));
    paint();
    close();
    btn.focus();
  });
  document.addEventListener('click', close);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !panel.hidden) { close(); btn.focus(); }
  });
}

/* ---------- 학기 ---------- */
/**
 * 학기 id('2026-2')가 오늘 기준으로 진행 중인지 계산합니다.
 * 1학기는 3월~8월, 2학기는 9월~다음 해 2월로 봅니다.
 * 시간표를 늦게 갱신해도 지난 학기를 '진행 중'으로 보여 주지 않기 위해서입니다.
 * @returns {'now'|'past'|'future'|''}
 */
function semesterState(id, today = new Date()) {
  const m = String(id || '').match(/^(\d{4})-([12])$/);
  if (!m) return '';
  const y = Number(m[1]);
  const start = m[2] === '1' ? new Date(y, 2, 1) : new Date(y, 8, 1);
  const end = m[2] === '1' ? new Date(y, 8, 1) : new Date(y + 1, 2, 1);
  if (today < start) return 'future';
  return today < end ? 'now' : 'past';
}

/* ---------- 헤더 동작 ---------- */
function initHeader() {
  // 맨 위 메뉴 오른쪽에 '관리자 로그인' 자물쇠 단추를 붙입니다(모든 한국어 페이지 공통).
  const navEl = $('.nav');
  if (navEl && !navEl.querySelector('.nav-admin') && document.documentElement.lang !== 'en') {
    const a = document.createElement('a');
    a.href = 'admin.html';
    a.className = 'nav-admin';
    a.title = '관리자 로그인';
    a.setAttribute('aria-label', '관리자 로그인');
    a.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4.5" y="10.5" width="15" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/></svg><span class="nav-admin__label">관리자 로그인</span>';
    navEl.insertBefore(a, navEl.querySelector('.theme-toggle'));
  }

  // 디자인 고르기 단추(모든 페이지 공통)
  initDesignPicker(navEl);

  // 현재 페이지 메뉴에 표시
  const here = location.pathname.split('/').pop() || 'index.html';
  $$('.nav a').forEach((a) => {
    const target = a.getAttribute('href')?.split('?')[0].split('/').pop();
    if (target && target === here) a.setAttribute('aria-current', 'page');
  });

  // 모바일 메뉴
  const toggle = $('.nav-toggle');
  const nav = $('.nav');
  if (toggle && nav) {
    toggle.addEventListener('click', () => {
      const open = nav.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', String(open));
    });
    nav.addEventListener('click', (e) => {
      if (e.target.tagName === 'A') nav.classList.remove('is-open');
    });
  }

  // 밝은/어두운 모드 단추
  const themeBtn = $('.theme-toggle');
  if (themeBtn) {
    const paint = () => {
      const dark = currentTheme() === 'dark';
      themeBtn.textContent = dark ? '☀' : '☽';
      themeBtn.setAttribute('aria-label', dark ? '밝은 모드로 전환' : '어두운 모드로 전환');
      themeBtn.title = dark ? '밝은 모드로 전환' : '어두운 모드로 전환';
    };
    paint();
    themeBtn.addEventListener('click', () => {
      const next = currentTheme() === 'dark' ? 'light' : 'dark';
      store.set('theme', next);
      applyTheme(next);
      paint();
    });
  }

  // 올해 연도 자동 표기
  $$('[data-year]').forEach((el) => { el.textContent = String(new Date().getFullYear()); });
}

document.addEventListener('DOMContentLoaded', initHeader);
