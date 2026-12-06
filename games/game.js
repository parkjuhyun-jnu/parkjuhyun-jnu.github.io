/* 책 게임 공통 도구. 책 목록(books.json)을 읽고, 섞고, 화면낭독기 알림을 냅니다. 아무것도 저장하지 않습니다. */
'use strict';
const G = {
  async books() {
    const r = await fetch('books.json', { cache: 'no-cache' });
    if (!r.ok) throw new Error('책 목록을 불러오지 못했습니다.');
    return (await r.json()).books;
  },
  shuffle(a) { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; },
  esc(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); },
  say(text) { const l = document.getElementById('live'); if (!l) return; l.textContent = ''; setTimeout(() => { l.textContent = text; }, 30); },
  focus(el) { if (!el) return; if (!el.hasAttribute('tabindex') && /^H\d$/.test(el.tagName)) el.setAttribute('tabindex', '-1'); el.focus(); },
  fmt(sec) { return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'); },
  // 책 정보 한 덩어리(표지, 제목, 지은이, 출판사)
  info(b, big) {
    return `<div class="bookinfo"><img src="${G.esc(big ? b.cl : b.c)}" alt="「${G.esc(b.t)}」 표지" loading="lazy" referrerpolicy="no-referrer">
      <div><p><b>「${G.esc(b.full)}」</b></p><p>${G.esc(b.a)} | ${G.esc(b.p)} | ${G.esc(b.y)}</p>
      <p class="note">갈래: ${G.esc(b.g)}${b.k && b.k.length ? ', 주제어: ' + G.esc(b.k.join(', ')) : ''}</p></div></div>`;
  }
};
