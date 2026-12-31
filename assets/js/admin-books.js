/* ==========================================================================
   관리 페이지 — 연구 페이지의 저역서 목록 편집

   저장하면 Supabase 의 site_settings('books') 에 { items: [...] } 로 들어가고,
   연구 페이지 · 첫 화면 · CV 는 그 목록을 data/books.json, data/books-extra.json 보다
   먼저 읽습니다(common.js 의 loadBooks()).
   한 번도 저장하지 않았으면 두 파일을 합친 목록이 그대로 나옵니다.
   (Supabase 를 아직 안 붙였으면 이 브라우저에만 저장됩니다.)
   ========================================================================== */

const BooksEditor = (() => {
  let DATA = null;       // 지금 편집 중인 목록 { items: [...] }
  let SAVED = null;      // 마지막으로 저장된(또는 불러온) 목록 — 되돌리기용
  let FILES = [];        // 두 파일(KCI, 직접 적은 것)을 합친 목록
  let EVER_SAVED = false;

  const el = {};
  const FIELDS = ['title', 'publisher', 'authors', 'role', 'note', 'year', 'month', 'yearLabel'];

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  const sortKey = (b) => (Number(b.year) || 0) * 100 + (Number(b.month) || 0);
  const byDate = (list) => list.slice().sort((a, b) => sortKey(b) - sortKey(a));

  /** 제목을 견주기 좋게: 괄호 안 말과 띄어쓰기, 문장 부호를 빼고 소문자로 */
  function norm(title) {
    return String(title || '').toLowerCase()
      .replace(/\([^)]*\)/g, '')
      .replace(/[^0-9a-z가-힣]/g, '');
  }

  /** 두 책이 같은 책일 수 있는지: 제목이 같거나 한쪽이 다른 쪽을 품을 때 */
  function alike(a, b) {
    const x = norm(a.title), y = norm(b.title);
    if (x.length < 4 || y.length < 4) return false;
    return x === y || x.includes(y) || y.includes(x);
  }

  async function loadFiles() {
    const [kci, extra] = await Promise.all([
      fetch('data/books.json', { cache: 'no-cache' }).then((r) => r.json()),
      fetch('data/books-extra.json', { cache: 'no-cache' }).then((r) => r.json()).catch(() => ({ items: [] })),
    ]);
    return byDate([...(kci.items || []), ...(extra.items || [])]);
  }

  async function init() {
    ['book-rows', 'book-msg', 'book-save', 'book-download', 'book-reset', 'book-add',
     'book-count', 'book-left', 'book-left-box', 'book-from-files', 'book-dup-note'].forEach((id) => {
      el[id] = document.getElementById(id);
    });
    if (!el['book-rows']) return;   // 편집 칸이 없는 페이지

    try {
      FILES = await loadFiles();
      const saved = await readSetting('books', null);
      EVER_SAVED = !!(saved && Array.isArray(saved.items));
      DATA = { items: EVER_SAVED ? byDate(saved.items) : clone(FILES) };
    } catch {
      say('저역서 목록을 불러오지 못했습니다.', 'danger');
      return;
    }
    SAVED = clone(DATA);
    render();
    say(EVER_SAVED ? '' : '아직 저장한 적이 없어 파일의 목록을 보여 줍니다. 고친 뒤 저장하면 그 목록이 사이트에 나옵니다.', '');

    el['book-add'].addEventListener('click', add);
    el['book-save'].addEventListener('click', save);
    el['book-download'].addEventListener('click', download);
    el['book-reset'].addEventListener('click', reset);
    el['book-from-files'].addEventListener('click', fromFiles);
  }

  function say(text, kind) {
    el['book-msg'].textContent = text;
    el['book-msg'].style.color =
      kind === 'ok' ? 'var(--ok)' : kind === 'danger' ? 'var(--danger)' : '';
  }

  function dirty() { return JSON.stringify(DATA) !== JSON.stringify(SAVED); }
  function markDirty() { if (dirty()) say('고친 내용이 있습니다. 저장을 눌러 주세요.', ''); }

  /* ---------- 그리기 ---------- */

  function field(item, key, placeholder, cls) {
    const input = document.createElement('input');
    input.type = 'text';
    input.value = item[key] ?? '';
    input.placeholder = placeholder;
    input.setAttribute('aria-label', placeholder);
    if (cls) input.className = cls;
    if (key === 'year' || key === 'month') input.inputMode = 'numeric';
    input.addEventListener('input', () => {
      item[key] = input.value;
      markDirty();
      if (key === 'title') markDups();
    });
    return input;
  }

  function render() {
    const box = el['book-rows'];
    box.innerHTML = '';
    DATA.items.forEach((item, i) => {
      const row = document.createElement('div');
      row.className = 'editbook';

      const line1 = document.createElement('div');
      line1.className = 'editrow editrow--book1';
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'editrow__del';
      del.title = '이 책을 목록에서 빼기';
      del.setAttribute('aria-label', '이 책을 목록에서 빼기');
      del.textContent = '✕';
      del.addEventListener('click', () => {
        const name = item.title || '이 책';
        if (!confirm(`「${name}」을(를) 목록에서 뺄까요?\n저장을 눌러야 실제로 반영됩니다.`)) return;
        DATA.items.splice(i, 1);
        render();
        markDirty();
      });
      line1.append(
        field(item, 'year', '연도'),
        field(item, 'month', '달'),
        field(item, 'title', '책 이름'),
        field(item, 'publisher', '펴낸 곳'),
        del,
      );

      const line2 = document.createElement('div');
      line2.className = 'editrow editrow--book2';
      line2.append(
        field(item, 'authors', '함께 쓴 사람 (선택)'),
        field(item, 'role', '맡은 일 (선택)'),
        field(item, 'note', '한 줄 설명 (선택)'),
        field(item, 'yearLabel', '보일 연도 (선택, 예: 2011·2012)'),
      );

      const dup = document.createElement('p');
      dup.className = 'editbook__dup small';
      dup.hidden = true;

      row.append(line1, line2, dup);
      box.appendChild(row);
    });
    if (!DATA.items.length) box.innerHTML = '<p class="small muted">아직 없습니다.</p>';

    el['book-count'].textContent = `${DATA.items.length}권`;
    markDups();
    renderLeft();
  }

  /** 제목이 겹치는 책에 표시를 답니다(지우지는 않습니다). */
  function markDups() {
    const rows = el['book-rows'].querySelectorAll('.editbook');
    let n = 0;
    DATA.items.forEach((item, i) => {
      const others = DATA.items.filter((o, j) => j !== i && alike(item, o));
      const p = rows[i] && rows[i].querySelector('.editbook__dup');
      if (!p) return;
      p.hidden = !others.length;
      rows[i].classList.toggle('is-dup', !!others.length);
      if (others.length) {
        n += 1;
        p.textContent = '겹칠 수 있는 책: ' + others.map((o) =>
          `「${o.title}」(${o.year || '연도 없음'}, ${o.publisher || '펴낸 곳 없음'})`).join(', ');
      }
    });
    el['book-dup-note'].textContent = n
      ? `제목이 겹치는 책이 ${n}권 있습니다. 같은 책이면 한쪽을 ✕로 빼 주세요.`
      : '';
  }

  /** 파일에는 있는데 지금 목록에 없는 책 — 다시 넣을 수 있게 보여 줍니다. */
  function renderLeft() {
    const have = new Set(DATA.items.map((b) => norm(b.title) + '|' + (b.year || '')));
    const left = FILES.filter((b) => !have.has(norm(b.title) + '|' + (b.year || '')));
    el['book-left-box'].hidden = !left.length;
    el['book-left'].innerHTML = '';
    left.forEach((b) => {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn--ghost btn--sm';
      btn.textContent = '목록에 넣기';
      btn.addEventListener('click', () => {
        DATA.items.push(clone(b));
        DATA.items = byDate(DATA.items);
        render();
        markDirty();
      });
      const text = document.createElement('span');
      text.textContent = `${b.year || ''} ${b.title} · ${b.publisher || ''}`;
      li.append(text, btn);
      el['book-left'].appendChild(li);
    });
  }

  /* ---------- 추가 · 저장 · 내려받기 ---------- */

  function add() {
    DATA.items.unshift({ year: String(new Date().getFullYear()), month: '', title: '', publisher: '' });
    render();
    markDirty();
    const first = el['book-rows'].querySelectorAll('input[type="text"]')[2];
    if (first) first.focus();
  }

  /** 빈 줄과 빈 칸을 빼고, 연도와 달은 숫자로 바꿉니다. */
  function tidy(o) {
    const items = o.items
      .map((b) => {
        const out = {};
        FIELDS.forEach((k) => {
          const v = String(b[k] ?? '').trim();
          if (!v) return;
          out[k] = (k === 'year' || k === 'month') && /^\d+$/.test(v) ? Number(v) : v;
        });
        return out;
      })
      .filter((b) => b.title);
    return { items: byDate(items) };
  }

  function check(payload) {
    const bad = payload.items.find((b) => typeof b.year !== 'number'
      || (b.month !== undefined && (typeof b.month !== 'number' || b.month < 1 || b.month > 12)));
    return bad ? `「${bad.title}」의 연도는 숫자 네 자리, 달은 1~12로 적어 주세요.` : '';
  }

  async function save() {
    const payload = tidy(DATA);
    const problem = check(payload);
    if (problem) { say(problem, 'danger'); return; }
    el['book-save'].disabled = true;
    say('저장 중…', '');
    try {
      await API.setSetting('books', { ...payload, savedAt: new Date().toISOString() });
      DATA = payload;
      SAVED = clone(payload);
      EVER_SAVED = true;
      render();
      say(API.mode === 'demo'
        ? `저장했습니다(${payload.items.length}권). 데모 모드라 이 브라우저에서만 보입니다.`
        : `저장했습니다(${payload.items.length}권). 연구 페이지를 새로 고치면 바뀐 목록이 보입니다.`, 'ok');
    } catch (err) {
      say('저장하지 못했습니다: ' + (err.message || err), 'danger');
    } finally {
      el['book-save'].disabled = false;
    }
  }

  function reset() {
    if (dirty() && !confirm('저장하지 않은 수정 내용을 버리고 되돌릴까요?')) return;
    DATA = clone(SAVED);
    render();
    say('마지막으로 저장된 목록으로 되돌렸습니다.', '');
  }

  /** 파일(KCI 목록 + 직접 적은 목록)의 내용으로 편집 칸을 다시 채웁니다. 저장해야 반영됩니다. */
  function fromFiles() {
    if (!confirm('지금 편집 칸의 목록을 버리고 파일의 목록(KCI 목록과 직접 적은 목록)으로 다시 채울까요?\n저장을 눌러야 실제로 반영됩니다.')) return;
    DATA = { items: clone(FILES) };
    render();
    markDirty();
  }

  function download() {
    const blob = new Blob([JSON.stringify(tidy(DATA), null, 2) + '\n'],
      { type: 'application/json;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'books-saved.json';
    a.click();
    URL.revokeObjectURL(a.href);
    say('내려받았습니다. 지금 편집 칸의 목록을 보관하는 파일입니다.', 'ok');
  }

  // 저장하지 않고 페이지를 떠나려 하면 한 번 물어봅니다.
  window.addEventListener('beforeunload', (e) => {
    if (DATA && dirty()) { e.preventDefault(); e.returnValue = ''; }
  });

  return { init };
})();
