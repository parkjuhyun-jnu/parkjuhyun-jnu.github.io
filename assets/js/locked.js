/* ==========================================================================
   자료실 잠금 풀기 — tools/lock-resources.py 로 잠근 자료 페이지에서 씁니다.
   - 코드로 열쇠를 만들어(PBKDF2-SHA256 → AES-256-GCM) 본문(data/locked/<페이지>.json)을 풉니다.
   - 본문 속 파일·그림(assets/files, assets/img/resources, data/booklists)은
     locked/<원래 경로>.enc 를 받아 브라우저 안에서 풉니다. 원래 경로에는 평문 파일이 없습니다.
   - 코드는 이 브라우저(localStorage)에만 기억합니다. 코드 자체는 저장소 어디에도 없습니다.
   ========================================================================== */
(function () {
  const card = document.getElementById('lock-card');
  if (!card) return;
  const PAGE = card.dataset.page;
  const STORE = 'res-code';
  const LOCKED = ['assets/files/', 'assets/img/resources/', 'data/booklists/', 'assets/js/harness-lab.js'];
  const form = document.getElementById('lock-form');
  const msg = document.getElementById('lock-msg');
  const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const store = {
    get() { try { return localStorage.getItem(STORE); } catch (e) { return null; } },
    set(v) { try { localStorage.setItem(STORE, v); } catch (e) { /* 저장 못 해도 동작 */ } },
    del() { try { localStorage.removeItem(STORE); } catch (e) { /* 무시 */ } },
  };

  let KEY = null;
  const cache = new Map();   // 원래 경로 → Promise<Blob>

  // 사이트 기준 상대 경로로 바꿔서 잠긴 경로인지 봅니다.
  function lockedPath(url) {
    if (!url) return null;
    let p;
    try {
      const u = new URL(url, location.href);
      if (u.origin !== location.origin) return null;
      const base = new URL('.', location.href).pathname;
      p = decodeURIComponent(u.pathname);
      if (!p.startsWith(base)) return null;
      p = p.slice(base.length);
    } catch (e) { return null; }
    return LOCKED.some((x) => p.startsWith(x)) ? p : null;
  }

  async function makeKey(code) {
    if (!window.crypto || !crypto.subtle) throw new Error('이 브라우저는 암호 풀기를 지원하지 않습니다. 최신 브라우저로 열어 주세요.');
    const meta = await (await fetch('data/locked/meta.json', { cache: 'no-cache' })).json();
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey(
      { name: 'PBKDF2', hash: 'SHA-256', salt: b64(meta.salt), iterations: meta.iter },
      base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    try {
      await decrypt(key, b64(meta.check));
    } catch (e) {
      const err = new Error('접근코드가 맞지 않습니다.'); err.wrong = true; throw err;
    }
    return key;
  }

  function decrypt(key, bytes) {
    return crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(0, 12) }, key, bytes.slice(12));
  }

  const MIME = { pdf: 'application/pdf', mp4: 'video/mp4', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png',
    webp: 'image/webp', mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4', vtt: 'text/vtt', json: 'application/json', html: 'text/html', js: 'text/javascript',
    pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' };

  function getFile(path) {
    if (!cache.has(path)) {
      cache.set(path, (async () => {
        const r = await nativeFetch(encodeURI('locked/' + path + '.enc'));
        if (!r.ok) throw new Error('파일을 불러오지 못했습니다: ' + path);
        const plain = await decrypt(KEY, new Uint8Array(await r.arrayBuffer()));
        const ext = (path.split('.').pop() || '').toLowerCase();
        return new Blob([plain], { type: MIME[ext] || 'application/octet-stream' });
      })());
    }
    return cache.get(path);
  }

  // 페이지 스크립트가 잠긴 파일을 fetch 하면 풀어서 돌려줍니다.
  const nativeFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    const url = typeof input === 'string' ? input : (input && input.url);
    const p = lockedPath(url);
    if (!p || !KEY) return nativeFetch(input, init);
    return getFile(p).then((blob) => new Response(blob, { status: 200, headers: { 'Content-Type': blob.type } }));
  };

  // 그림·영상·소리·자막: src(영상 표지는 poster)를 풀어 낸 blob 주소로 바꿉니다.
  async function fixPoster(el) {
    const p = lockedPath(el.getAttribute('data-lposter') || el.getAttribute('poster'));
    if (!p) return;
    el.removeAttribute('data-lposter');
    try { el.setAttribute('poster', URL.createObjectURL(await getFile(p))); } catch (e) { /* 표지 없어도 재생은 됨 */ }
  }
  async function fixMedia(el) {
    if (el.tagName === 'VIDEO' && (el.hasAttribute('data-lposter') || el.hasAttribute('poster'))) fixPoster(el);
    const attr = el.hasAttribute('data-lsrc') ? 'data-lsrc' : 'src';
    const p = lockedPath(el.getAttribute(attr));
    if (!p) return;
    el.removeAttribute('data-lsrc');
    try {
      const url = URL.createObjectURL(await getFile(p));
      el.setAttribute('src', url);
      const v = (el.tagName === 'SOURCE' || el.tagName === 'TRACK') ? el.closest('video, audio') : null;
      if (v && el.tagName === 'SOURCE') v.load();
    } catch (e) { /* 그림 하나 못 풀어도 나머지는 보이게 */ }
  }
  const MEDIA = 'img, source, video, audio, track';
  function scan(root) {
    root.querySelectorAll('img[src], img[data-lsrc], source[src], source[data-lsrc], video[src], video[data-lsrc], video[poster], video[data-lposter], audio[src], audio[data-lsrc], track[src], track[data-lsrc]').forEach(fixMedia);
  }

  // 링크: 누르면 풀어서 열거나 내려받습니다.
  document.addEventListener('click', async (e) => {
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a || !KEY) return;
    const p = lockedPath(a.getAttribute('href'));
    if (!p) return;
    e.preventDefault();
    const label = a.textContent;
    a.setAttribute('aria-busy', 'true');
    try {
      const blob = await getFile(p);
      const url = URL.createObjectURL(blob);
      const name = a.getAttribute('download') || p.split('/').pop();
      if (a.hasAttribute('download') || !/^(application\/pdf|image\/|video\/)/.test(blob.type)) {
        const t = document.createElement('a');
        t.href = url; t.download = name; document.body.appendChild(t); t.click(); t.remove();
      } else {
        window.open(url, '_blank', 'noopener');
      }
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (err) {
      alert(err.message || '파일을 열지 못했습니다.');
    } finally {
      a.removeAttribute('aria-busy');
      a.textContent = label;
    }
  }, true);

  async function runScripts(list) {
    for (const s of list) {
      const el = document.createElement('script');
      if (s.src) {
        const p = lockedPath(s.src);
        if (p) {
          el.src = URL.createObjectURL(await getFile(p));
        } else {
          el.src = s.src;
        }
        await new Promise((res) => { el.onload = el.onerror = res; document.body.appendChild(el); });
      } else {
        el.textContent = s.code;
        document.body.appendChild(el);
      }
    }
  }

  async function open(code) {
    KEY = await makeKey(code);
    const d = await (await nativeFetch('data/locked/' + encodeURIComponent(PAGE) + '.json', { cache: 'no-cache' })).json();
    let plain = await decrypt(KEY, b64(d.blob));
    if (d.zip === 'gzip') {
      plain = await new Response(new Blob([plain]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    }
    const body = JSON.parse(new TextDecoder().decode(plain));
    // 그림 주소는 넣기 전에 바꿔 둡니다(잠긴 경로를 헛되이 부르지 않게).
    const html = body.main.replace(/(<(?:img|source|video|audio|track)\b[^>]*?)\ssrc="([^"]+)"/g, (m, pre, src) =>
      lockedPath(src) ? `${pre} data-lsrc="${src}"` : m)
      .replace(/(<video\b[^>]*?)\sposter="([^"]+)"/g, (m, pre, src) =>
        lockedPath(src) ? `${pre} data-lposter="${src}"` : m);
    const main = document.querySelector('main');
    main.innerHTML = html;
    scan(main);
    new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => {
      if (n.nodeType !== 1) return;
      if (n.matches(MEDIA)) fixMedia(n);
      scan(n);
    }))).observe(main, { childList: true, subtree: true });
    await runScripts(body.scripts || []);
    addLogout();
    if (location.hash) {
      const t = document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (t) t.scrollIntoView();
    }
  }

  // 화면 오른쪽 아래 로그아웃 단추: 이 브라우저가 기억한 접근코드를 지우고 다시 잠급니다.
  // 자료실의 잠긴 자료는 모두 같은 코드를 쓰므로, 한 곳에서 로그아웃하면 모두 잠깁니다.
  function addLogout() {
    if (document.getElementById('res-fab')) return;
    const b = document.createElement('button');
    b.type = 'button'; b.id = 'res-fab'; b.className = 'logout-fab';
    b.textContent = '🔒 로그아웃';
    b.title = '자료실 잠긴 자료를 모두 잠그고, 이 브라우저가 기억한 접근코드를 지웁니다';
    b.addEventListener('click', () => {
      store.del();
      location.reload();
    });
    document.body.appendChild(b);
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const code = document.getElementById('lock-code').value.trim();
    msg.textContent = '여는 중…';
    try {
      await open(code);
      store.set(code);
    } catch (err) {
      msg.textContent = err.wrong ? '접근코드가 맞지 않습니다. 안내받은 코드를 다시 확인해 주세요.' : (err.message || '열지 못했습니다.');
    }
  });

  const saved = store.get();
  if (saved) {
    msg.textContent = '여는 중…';
    open(saved).catch((err) => {
      if (err.wrong) store.del();
      msg.textContent = err.wrong ? '기억해 둔 코드가 바뀌었습니다. 새 코드를 넣어 주세요.' : (err.message || '');
    });
  }
})();
