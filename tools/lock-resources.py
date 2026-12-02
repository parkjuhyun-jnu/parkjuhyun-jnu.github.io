"""
자료실 내용 잠그기 — 목록(resources.html, data/resources.json)은 공개, 자료 페이지와 파일은 암호화합니다.

    python3 tools/lock-resources.py lock      # 원본 → 암호화본 만들기
    python3 tools/lock-resources.py unlock    # 암호화본 → 원본 되살리기(코드 필요)

코드는 저장소에 적지 않습니다. 실행할 때 물어보거나 환경 변수 RES_CODE 로 받습니다.

원본은 `제공 자료/자료실 원본/` 에 둡니다(.gitignore 로 GitHub에 올라가지 않음).
  - 자료 페이지: `제공 자료/자료실 원본/resources-이름.html`, `booklists.html`
  - 첨부 파일·그림·페이지 전용 스크립트: 사이트와 같은 경로로 (예: `제공 자료/자료실 원본/assets/files/x.pptx`)
lock 을 돌리면
  - 사이트의 그 페이지는 '코드 입력 화면' 껍데기로 바뀌고, 본문은 data/locked/<페이지>.json 에 암호화되어 들어갑니다.
  - 파일은 locked/<원래 경로>.enc 로 암호화되어 들어갑니다(원래 경로의 평문 파일은 지웁니다).
브라우저에서는 assets/js/locked.js 가 코드로 열쇠를 만들어 본문과 파일을 풉니다.

암호: PBKDF2-SHA256(250,000회) → AES-256-GCM. 모든 자료가 같은 소금(salt)·같은 코드를 씁니다.
코드를 바꾸려면 원본 폴더가 있는 상태에서 새 코드로 lock 을 다시 돌리면 됩니다.
"""
from __future__ import annotations

import base64
import getpass
import gzip
import json
import os
import re
import shutil
import sys
from pathlib import Path

try:
    from cryptography.hazmat.primitives import hashes
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
except ImportError:  # pragma: no cover
    sys.exit('pip install cryptography 를 먼저 실행해 주세요.')

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / '제공 자료' / '자료실 원본'
META = ROOT / 'data' / 'locked' / 'meta.json'
ITER = 250_000
CHECK_TEXT = 'park-resources-ok'

# 잠그는 자료 페이지(루트의 html)
PAGES = ['resources-*.html', 'booklists.html']
# 잠그는 파일이 들어 있는 경로(사이트 기준)
FILE_DIRS = ['assets/files', 'assets/img/resources', 'data/booklists']
FILE_EXTRA = ['assets/js/harness-lab.js']   # 페이지 전용 스크립트(내용이 들어 있음)
COMMON_SCRIPTS = {'assets/js/common.js', 'assets/js/layout.js'}


def b64(b: bytes) -> str:
    return base64.b64encode(b).decode()


def get_code() -> str:
    code = os.environ.get('RES_CODE') or getpass.getpass('자료실 접근코드: ')
    code = code.strip()
    if len(code) < 6:
        sys.exit('코드는 6자 이상으로 정해 주세요.')
    return code


def derive(code: str, salt: bytes) -> bytes:
    return PBKDF2HMAC(algorithm=hashes.SHA256(), length=32, salt=salt, iterations=ITER).derive(code.encode())


def enc(key: bytes, data: bytes) -> bytes:
    iv = os.urandom(12)
    return iv + AESGCM(key).encrypt(iv, data, None)


def dec(key: bytes, blob: bytes) -> bytes:
    return AESGCM(key).decrypt(blob[:12], blob[12:], None)


# ------------------------------------------------------------------ 페이지 나누기
def split_page(html: str) -> dict:
    """본문(<main> 안)과 페이지 스크립트를 떼어 냅니다."""
    m = re.search(r'<main[^>]*>(.*)</main>', html, re.S)
    if not m:
        raise ValueError('<main> 을 찾지 못했습니다')
    main = m.group(1)
    tail = html[m.end():]
    scripts = []
    for sm in re.finditer(r'<script([^>]*)>(.*?)</script>', tail, re.S):
        attrs, code = sm.group(1), sm.group(2)
        src = re.search(r'src="([^"]+)"', attrs)
        if src:
            if src.group(1) in COMMON_SCRIPTS:
                continue
            scripts.append({'src': src.group(1)})
        elif code.strip():
            scripts.append({'code': code})
    h1 = re.search(r'<h1[^>]*>(.*?)</h1>', main, re.S)
    title = re.sub(r'<[^>]+>', '', h1.group(1)).strip() if h1 else ''
    desc = re.search(r'<meta name="description" content="([^"]*)"', html)
    tabs = re.search(r'<nav class="res-tabs".*?</nav>', main, re.S)
    return {'main': main, 'scripts': scripts, 'title': title,
            'desc': desc.group(1) if desc else '', 'tabs': tabs.group(0) if tabs else ''}


def shell(html: str, page: str, parts: dict) -> str:
    """자료 페이지 자리에 놓을 '코드 입력' 껍데기."""
    esc = lambda s: (s.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;').replace('"', '&quot;'))
    main = f'''
  <section class="section">
    <div class="wrap">
      <p class="eyebrow">RESOURCES</p>
      <h1 style="font-family:var(--font-serif)">{esc(parts['title'])}</h1>
      {parts['tabs']}
      <p style="max-width:58ch; font-size:1.05rem; color:var(--ink-soft)">{esc(parts['desc'])}</p>
    </div>
  </section>
  <section class="section" style="padding-top:0">
    <div class="wrap">
      <div class="card lock-card" id="lock-card" data-page="{esc(page)}">
        <p class="lock-card__badge">🔒 접근코드가 필요한 자료</p>
        <p class="small" style="margin:.2rem 0 1rem; color:var(--ink-soft)">수업이나 연수에서 안내받은 자료실 접근코드를 넣으면 내용이 열립니다. 한 번 넣으면 이 브라우저가 기억합니다.</p>
        <form id="lock-form" style="display:flex; gap:.5rem; max-width:26rem">
          <label class="sr-only" for="lock-code">자료실 접근코드</label>
          <input type="password" id="lock-code" autocomplete="off" placeholder="자료실 접근코드" required style="flex:1; min-width:0">
          <button class="btn btn--sm" type="submit" style="flex:none">열기</button>
        </form>
        <p class="small" id="lock-msg" role="status" style="margin:.6rem 0 0; min-height:1.2em"></p>
      </div>
    </div>
  </section>
'''
    out = re.sub(r'(<main[^>]*>).*(</main>)', lambda m: m.group(1) + main + m.group(2), html, count=1, flags=re.S)
    # 페이지 스크립트는 빼고, 공통 스크립트 뒤에 잠금 풀이 스크립트를 넣습니다.
    head, sep, tail = out.partition('</main>')
    kept = []
    for sm in re.finditer(r'<script([^>]*)>(.*?)</script>', tail, re.S):
        src = re.search(r'src="([^"]+)"', sm.group(1))
        if src and src.group(1) in COMMON_SCRIPTS:
            kept.append(sm.group(0))
    tail_wo = re.sub(r'\s*<script[^>]*>.*?</script>', '', tail, flags=re.S)
    tail_wo = tail_wo.replace('</body>', '\n' + '\n'.join(kept) + '\n<script src="assets/js/locked.js"></script>\n</body>')
    return head + sep + tail_wo


# ------------------------------------------------------------------ 명령
def load_meta(create: bool, code: str) -> tuple[bytes, dict]:
    if META.exists():
        meta = json.loads(META.read_text(encoding='utf-8'))
        salt = base64.b64decode(meta['salt'])
        key = derive(code, salt)
        try:
            dec(key, base64.b64decode(meta['check']))
            return key, meta
        except Exception:
            if not create:
                sys.exit('코드가 맞지 않습니다.')
            print('코드가 바뀌었습니다. 새 코드로 다시 잠급니다.')
    salt = os.urandom(16)
    key = derive(code, salt)
    meta = {'v': 1, 'kdf': 'PBKDF2-SHA256', 'iter': ITER, 'cipher': 'AES-256-GCM',
            'salt': b64(salt), 'check': b64(enc(key, CHECK_TEXT.encode()))}
    META.parent.mkdir(parents=True, exist_ok=True)
    META.write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding='utf-8')
    return key, meta


def collect_sources() -> tuple[list[Path], list[Path]]:
    pages = sorted({p for pat in PAGES for p in SRC.glob(pat)})
    files = []
    for d in FILE_DIRS:
        if (SRC / d).exists():
            files += [p for p in (SRC / d).rglob('*') if p.is_file()]
    files += [SRC / f for f in FILE_EXTRA if (SRC / f).exists()]
    return pages, sorted(set(files))


def cmd_lock() -> None:
    if not SRC.exists():
        sys.exit(f'원본 폴더가 없습니다: {SRC}\n처음이라면 `python3 tools/lock-resources.py unlock` 으로 원본을 되살린 뒤 다시 하세요.')
    code = get_code()
    key, _ = load_meta(True, code)
    pages, files = collect_sources()

    # 예전 암호화본을 지우고 새로 만듭니다(지운 원본이 남지 않게).
    for p in (ROOT / 'data' / 'locked').glob('*.json'):
        if p.name != 'meta.json':
            p.unlink()
    if (ROOT / 'locked').exists():
        shutil.rmtree(ROOT / 'locked')

    for src in files:
        rel = src.relative_to(SRC).as_posix()
        out = ROOT / 'locked' / (rel + '.enc')
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_bytes(enc(key, src.read_bytes()))
        plain = ROOT / rel
        if plain.exists():
            plain.unlink()
        print('파일 잠금:', rel)

    for src in pages:
        html = src.read_text(encoding='utf-8')
        parts = split_page(html)
        payload = gzip.compress(json.dumps({'main': parts['main'], 'scripts': parts['scripts']},
                                           ensure_ascii=False).encode())
        name = src.stem
        (ROOT / 'data' / 'locked' / f'{name}.json').write_text(
            json.dumps({'v': 1, 'zip': 'gzip', 'blob': b64(enc(key, payload))}), encoding='utf-8')
        (ROOT / src.name).write_text(shell(html, name, parts), encoding='utf-8')
        print('페이지 잠금:', src.name)
    print('끝. 원본은 그대로', SRC, '에 있습니다(GitHub에는 올라가지 않음).')


def cmd_unlock() -> None:
    code = get_code()
    key, _ = load_meta(False, code)
    SRC.mkdir(parents=True, exist_ok=True)
    for enc_path in (ROOT / 'locked').rglob('*.enc'):
        rel = enc_path.relative_to(ROOT / 'locked').as_posix()[:-4]
        out = SRC / rel
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_bytes(dec(key, enc_path.read_bytes()))
        print('되살림:', rel)
    for jp in (ROOT / 'data' / 'locked').glob('*.json'):
        if jp.name == 'meta.json':
            continue
        d = json.loads(jp.read_text(encoding='utf-8'))
        body = json.loads(gzip.decompress(dec(key, base64.b64decode(d['blob']))))
        shell_html = (ROOT / f'{jp.stem}.html').read_text(encoding='utf-8')
        scripts = ''.join(
            f'\n<script src="{s["src"]}"></script>' if 'src' in s else f'\n<script>{s["code"]}</script>'
            for s in body['scripts'])
        html = re.sub(r'(<main[^>]*>).*(</main>)', lambda m: m.group(1) + body['main'] + m.group(2),
                      shell_html, count=1, flags=re.S)
        html = html.replace('<script src="assets/js/locked.js"></script>', scripts.lstrip('\n'))
        (SRC / f'{jp.stem}.html').write_text(html, encoding='utf-8')
        print('되살림:', f'{jp.stem}.html')
    print('원본 폴더:', SRC)


if __name__ == '__main__':
    {'lock': cmd_lock, 'unlock': cmd_unlock}.get((sys.argv[1:] or [''])[0], lambda: sys.exit(__doc__))()
