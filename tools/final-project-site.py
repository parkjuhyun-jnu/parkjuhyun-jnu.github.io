"""메타데이터와아카이빙연구 기말 과제: 학생 홈페이지 index.html 틀과 공공도서관 예시 홈페이지 만들기.

    python3 tools/final-project-site.py

만드는 것 (materials/metadata-2026-2/final-project/ 아래)
  site-template/index.html   학생이 내려받아 칸을 채우는 틀
  example-site/              한빛시립도서관(가상) 예시로 채운 홈페이지
    index.html, records.json, records.xml, records-dc.xml, schema.sql.txt, queries.sql.txt

예시의 레코드와 파일 내용은 public-library-example.sql / public-library-queries.sql 에서 만듭니다.
수업 서버 학생 홈페이지는 .sql 파일을 받지 않으므로 SQL 파일 이름 끝에 .txt 를 붙입니다.
"""
import html
import json
import re
import sqlite3
from pathlib import Path
from xml.sax.saxutils import escape as xesc

ROOT = Path(__file__).resolve().parent.parent
FP = ROOT / 'materials/metadata-2026-2/final-project'
E = lambda s: html.escape(str(s), quote=True)

# ─────────────────────────── 예시 내용 ───────────────────────────
EX = {
    'title': '한빛시립도서관 소장 자료 메타데이터',
    'author': '박주현(예시) · 메타데이터와아카이빙연구 · 2026학년도 2학기',
    'phenomenon': '한 공공도서관이 서로 다른 형태의 자료(책, 잡지, 마이크로필름, 지도, DVD)를 함께 소장하고 빌려 주는 모습',
    'why': '공공도서관은 한 지역의 기록과 생활 정보를 여러 형태로 모아 둡니다. 형태마다 기술해야 할 것이 달라서, '
           '공통 요소와 유형별 요소를 함께 설계하는 연습에 알맞습니다. 이 예시의 도서관과 자료 8건은 수업용으로 만든 가상의 것이고, '
           '단행본 2건만 (사)어린이도서연구회 추천 목록의 실제 서지입니다.',
    'users': '한빛시립도서관을 찾는 시민, 지역사를 공부하는 연구자, 어린이 자료를 고르는 부모와 교사',
    'needs': [  # (번호, 요구, 이용자 과업, 푸는 요소, 푸는 질의)
        (1, '제목이나 주제어의 낱말로 자료를 찾는다', '찾기', '본표제, 표제관련정보, 주제어', '[5-1]'),
        (2, '찾은 자료가 원하는 것인지 발행 사항과 사람·역할로 확인한다', '확인', '책임표시, 발행처, 발행년, 수량, 사람·역할', '[5-2]'),
        (3, '이용 대상과 지금 빌릴 수 있는지로 고른다', '고르기', '이용 대상, 상태', '[5-3]'),
        (4, '어느 자료실의 어떤 청구기호로 가면 되는지 안다', '얻기', '청구기호, 자료실, 상태', '[5-4]'),
        (5, '같은 주제(한빛시)의 다른 유형 자료를 둘러본다', '탐색', '주제어, 자료 유형, 발행년', '[5-5]'),
        (6, '축척, 재생 시간처럼 유형에만 있는 조건으로 고른다', '고르기', '축척 분모, 재생 시간', '[5-7]'),
        (7, '사서가 유형별 소장 현황과 대출 가능 점수를 본다', '관리', '자료 유형, 소장 사항', '[5-6]'),
    ],
    'id_rule': ('PL-유형코드-세 자리 일련번호', 'PL-MP-002',
                'CHECK (id GLOB \'PL-[A-Z][A-Z]-[0-9][0-9][0-9]\') 와 CHECK (substr(id, 4, 2) = type)'),
    'vocab': [  # (요소, 값과 뜻)
        ('자료 유형 (mtype)', 'BK 단행본 · SE 연속간행자료 · MF 마이크로자료 · MP 지도자료 · VM 영상자료 (KCR 자료 유형)'),
        ('이용 대상', '아동 · 청소년 · 일반'),
        ('사람의 역할', '지은이 · 그린이 · 옮긴이 · 엮은이 · 감독 · 제작 · 발행'),
        ('간행빈도 (연속간행자료)', '일간 · 주간 · 월간 · 격월간 · 계간 · 반년간 · 연간'),
        ('형태 / 극성 (마이크로자료)', '릴 · 피시 · 카드 / 양화 · 음화'),
        ('매체 / 관람 등급 (영상자료)', 'DVD · 블루레이 · 파일 / 전체 · 12세 · 15세 · 청소년관람불가'),
        ('자료실 / 상태 (소장 사항)', '종합자료실 · 어린이자료실 · 연속간행물실 · 지역자료실 · 멀티미디어실 / 대출가능 · 대출중 · 열람만 · 보존'),
    ],
    'dc': {  # DC 요소 → (내 요소, 비고)
        'title': ('본표제 + 표제관련정보', '“본표제 : 표제관련정보”로 붙임'),
        'creator': ('사람·역할 가운데 지은이, 엮은이, 감독', ''),
        'subject': ('주제어, KDC 분류기호', '분류기호는 “KDC ” 를 붙임'),
        'description': ('주기', ''),
        'publisher': ('발행처', ''),
        'contributor': ('사람·역할 가운데 그린이, 옮긴이, 제작', '역할 ‘발행’은 publisher와 겹쳐 뺌'),
        'date': ('발행년', ''),
        'type': ('자료 유형', '통제 어휘 이름(단행본 등)'),
        'format': ('수량 + 크기', ''),
        'identifier': ('식별자, 표준번호', ''),
        'source': ('원자료 (마이크로자료)', ''),
        'language': ('언어', 'ISO 639-2'),
        'relation': ('총서 (단행본)', '예시에는 값 없음'),
        'coverage': ('지역 (지도자료)', ''),
        'rights': ('—', '대응 요소 없음'),
    },
    'unmapped': '이용 대상, 판사항, 발행지, 책임표시, 쪽수, 삽화, 간행빈도, 권호, 창간 연도, 형태, 극성, 축척, 도법, 재생 시간, 매체, '
                '관람 등급, 자막, 소장 사항 전체. 특히 권호와 축척, 소장 사항이 빠져 덤 다운한 레코드로는 요구 4, 6, 7을 풀 수 없습니다.',
}

# 요소 → 푸는 요구 번호 (예시)
NEED_OF = {
    'title': '1', 'subtitle': '1', 'resp': '2', 'publisher': '2', 'pub_year': '2, 5', 'extent': '2', 'audience': '3',
    'type': '5, 7', 'rec_subject': '1, 5', 'rec_agent': '2', 'scale_den': '6', 'minutes': '6',
    'call_no': '4', 'room': '4', 'status': '3, 4, 7', 'id': '2',
}
GROUP_TYPE = {'공통': '공통', '반복': '공통', 'mono': '단행본', 'serial': '연속간행자료', 'micro': '마이크로자료',
              'map': '지도자료', 'video': '영상자료', 'holding': '소장 사항'}

DC15 = ['title', 'creator', 'subject', 'description', 'publisher', 'contributor', 'date', 'type',
        'format', 'identifier', 'source', 'language', 'relation', 'coverage', 'rights']


def guide_element_rows():
    """sql-guide.html 의 요소 정의표를 읽어 예시 정의표 행으로 바꿉니다(한 곳만 고치면 되도록)."""
    g = (FP / 'sql-guide.html').read_text(encoding='utf-8')
    tbody = re.search(r'<h3 class="sub">요소 정의표</h3>.*?<tbody>(.*?)</tbody>', g, re.S).group(1)
    rows, group = [], '공통'
    for tr in re.findall(r'<tr[^>]*>(.*?)</tr>', tbody, re.S):
        if 'colspan' in tr:
            g2 = re.sub(r'<[^>]+>', '', tr)
            group = ('반복' if '반복 요소' in g2 else '공통' if '공통 요소' in g2 else
                     'holding' if '소장 사항' in g2 else 'type')
            continue
        cells = [c.strip() for c in re.findall(r'<td>(.*?)</td>', tr, re.S)]
        name_html = cells[0]
        col = re.search(r'<code>(.*?)</code>', name_html).group(1)
        key = col.split('.')[-1]
        g3 = col.split('.')[0] if group == 'type' else group
        applies = GROUP_TYPE.get(g3, g3)
        name = re.sub(r'\s*<code>.*?</code>', '', name_html).strip()
        rows.append([f'{name} <code>{E(col)}</code>', cells[1], applies, cells[2], cells[3], cells[4], cells[5], cells[6],
                     E(NEED_OF.get(key, ''))])
    return rows


# ─────────────────────────── 페이지 틀 ───────────────────────────
CSS = """
:root { --ink:#1d2330; --soft:#4b5565; --faint:#7a8292; --line:#d9dde4; --wash:#eef2f8; --navy:#1f3a5f; --gold:#a8742f; --bg:#fbfaf6; --card:#fff; --ok:#2f7d4f; --bad:#b4413a; }
* { box-sizing: border-box; }
body { margin: 0; background: var(--bg); color: var(--ink); font-family: "Pretendard", "Apple SD Gothic Neo", "Malgun Gothic", system-ui, sans-serif; line-height: 1.7; }
.wrap { max-width: 64rem; margin: 0 auto; padding: 1.4rem 1rem 3rem; }
header { border-bottom: 3px solid var(--navy); padding-bottom: .8rem; margin-bottom: 1rem; }
h1 { font-size: 1.7rem; margin: .2rem 0; line-height: 1.35; }
.by { color: var(--soft); font-size: .95rem; margin: 0; }
nav { display: flex; flex-wrap: wrap; gap: .4rem; margin: .8rem 0 0; }
nav a { font-size: .88rem; padding: .1rem .7rem; border: 1px solid var(--line); border-radius: 999px; color: var(--navy); text-decoration: none; background: var(--card); }
h2 { font-size: 1.3rem; margin: 2.2rem 0 .5rem; color: var(--navy); scroll-margin-top: 1rem; }
h3 { font-size: 1.05rem; margin: 1.4rem 0 .4rem; }
p { margin: .4rem 0; }
.lead { background: var(--wash); border-left: 4px solid var(--navy); padding: .7rem 1rem; border-radius: 6px; }
.scroll { overflow-x: auto; }
table { border-collapse: collapse; width: 100%; font-size: .88rem; background: var(--card); margin: .5rem 0; }
th, td { border: 1px solid var(--line); padding: .38rem .55rem; text-align: left; vertical-align: top; }
thead th { background: var(--wash); white-space: nowrap; }
code { font-family: ui-monospace, Consolas, "D2Coding", monospace; font-size: .9em; }
.todo { color: var(--gold); font-weight: 700; }
.muted { color: var(--faint); font-size: .88rem; }
.stat { display: flex; flex-wrap: wrap; gap: .5rem; margin: .5rem 0; }
.stat span { background: var(--card); border: 1px solid var(--line); border-radius: 8px; padding: .25rem .7rem; font-size: .9rem; }
details.rec { background: var(--card); border: 1px solid var(--line); border-radius: 8px; padding: .45rem .8rem; margin: .35rem 0; }
details.rec summary { cursor: pointer; }
details.rec summary b { margin-right: .35rem; }
details.rec table { margin-top: .5rem; font-size: .84rem; }
.ok { color: var(--ok); font-weight: 700; } .bad { color: var(--bad); font-weight: 700; }
footer { margin-top: 3rem; padding-top: .8rem; border-top: 1px solid var(--line); color: var(--faint); font-size: .85rem; }
"""

JS = r"""
// ── 레코드 목록: 같은 폴더의 records.json 을 읽어 그립니다 ──────────────
// 내 records.json 의 키 이름이 다르면 아래 세 줄만 고치세요.
const CONFIG = { file: 'records.json', id: 'id', title: 'title', type: 'type' };

// 주소가 /u/아이디 처럼 / 없이 끝나도 같은 폴더의 파일을 찾게 합니다.
const BASE = /\/[^\/.]+$/.test(location.pathname) ? location.pathname.split('/').pop() + '/' : '';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const flat = v => v === null || v === undefined ? '' :
  Array.isArray(v) ? v.map(x => (x && typeof x === 'object') ? Object.values(x).filter(y => y !== null && y !== '').join(' · ') : x).join('; ') :
  typeof v === 'object' ? Object.entries(v).filter(([, x]) => x !== null && x !== '').map(([k, x]) => `${k}: ${typeof x === 'object' ? flat(x) : x}`).join(', ') : v;

fetch(BASE + CONFIG.file, { cache: 'no-store' }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(list => {
  if (!Array.isArray(list)) list = list.records || [];
  const groups = {};
  list.forEach(r => { const t = r[CONFIG.type] || '(유형 없음)'; (groups[t] = groups[t] || []).push(r); });
  const types = Object.keys(groups);
  document.getElementById('rec-stat').innerHTML =
    `<span>레코드 <b>${list.length}</b>건</span><span>유형 <b>${types.length}</b>가지</span>` +
    types.map(t => `<span>${esc(t)} ${groups[t].length}건${groups[t].length > 4 ? ' <b class="bad">(4건 초과)</b>' : ''}</span>`).join('');
  document.getElementById('rec-list').innerHTML = types.map(t => `<h3>${esc(t)} (${groups[t].length}건)</h3>` +
    groups[t].map(r => `<details class="rec"><summary><b>${esc(r[CONFIG.id] ?? '')}</b>${esc(r[CONFIG.title] ?? '')}</summary>
      <div class="scroll"><table><tbody>${Object.entries(r).filter(([, v]) => v !== null && v !== '' && !(Array.isArray(v) && !v.length))
        .map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(flat(v))}</td></tr>`).join('')}</tbody></table></div></details>`).join('')).join('');
}).catch(() => {
  document.getElementById('rec-list').innerHTML = '<p class="muted">같은 폴더에 <code>records.json</code>을 올리면 여기에 유형별 레코드 목록이 저절로 나타납니다.</p>';
});

// ── 파일 점검: 과제에 필요한 파일이 이 폴더에 있는지 봅니다 ───────────────
document.querySelectorAll('[data-check]').forEach(td => {
  fetch(BASE + td.dataset.check, { cache: 'no-store' }).then(r => {
    td.innerHTML = r.ok ? '<span class="ok">✓ 있음</span>' : '<span class="bad">✗ 아직 없음</span>';
  }).catch(() => { td.innerHTML = '<span class="bad">✗ 아직 없음</span>'; });
});
"""

FILES = [
    ('index.html', '이 페이지: 현상 소개, 설계 네 가지, 레코드 목록', '필수'),
    ('schema.sql.txt', 'CREATE TABLE과 INSERT 전부 (빈 DB에서 다시 돌리면 같은 DB)', '필수'),
    ('queries.sql.txt', '이용자 요구를 푸는 질의 5개 이상 (주석으로 요구 번호)', '필수'),
    ('records.json', '레코드 전부, 내 스키마 그대로', '필수'),
    ('records.xml', '레코드 전부, 내 스키마 그대로', '필수'),
    ('records-dc.xml', '더블린 코어로 덤 다운한 레코드', '필수'),
    ('search.html', 'records.json 을 불러와 거르는 검색 페이지', '도전'),
]


def page(c, template):
    T = lambda s: f'<span class="todo">{s}</span>' if template else s
    note = ('<!-- 이 파일은 기말 과제 홈페이지 틀입니다. 주황색 글자와 (예시) 줄을 내 내용으로 바꾸세요.\n'
            '     수업 서버: 학생 실습실 → A 내 홈페이지 → index.html [고치기] → 통째로 붙여 넣고 [서버에 저장]. -->\n') if template else \
           '<!-- 기말 과제 예시 홈페이지: 한빛시립도서관(가상). 틀(site-template/index.html)을 이렇게 채운 모습입니다. -->\n'

    def needs_rows():
        if template:
            rows = [(1, '(예시) 제목의 낱말로 자료를 찾는다', '찾기', '본표제, 주제어', '[질의 1]'),
                    (2, '…', '확인', '…', '…'), (3, '…', '고르기', '…', '…'), (4, '…', '얻기', '…', '…'), (5, '…', '탐색', '…', '…')]
        else:
            rows = c['needs']
        return ''.join(f'<tr><td>{n}</td><td>{E(a)}</td><td>{E(b)}</td><td>{E(d)}</td><td>{E(q)}</td></tr>' for n, a, b, d, q in rows)

    def element_rows():
        if template:
            ex = [['(예시) 식별자 <code>rec.id</code>', '레코드를 하나로 가려내는 값', '공통', '필수', '안 됨', '아이디-유형코드-세 자리', 'kim01-DOC-004', 'identifier', '2'],
                  ['(예시) 자료 유형 <code>rec.type</code>', '자료가 어떤 갈래인지', '공통', '필수', '안 됨', '통제 어휘: 도서, 실물, 기록물, 디지털', '기록물', 'type', '1, 5'],
                  ['(예시) 재질 <code>obj.material</code>', '실물을 이루는 물질', '실물', '선택', '됨', '자유 기술', '나무; 철', 'format', '3'],
                  ['…', '…', '…', '…', '…', '…', '…', '…', '…']]
            return ''.join('<tr>' + ''.join(f'<td>{x}</td>' for x in r) + '</tr>' for r in ex)
        return ''.join('<tr>' + ''.join(f'<td>{x}</td>' for x in r) + '</tr>' for r in guide_element_rows())

    def vocab_rows():
        rows = c['vocab'] if not template else [('(예시) 자료 유형', '도서 · 실물 · 기록물 · 디지털'), ('(예시) 이용 대상', '…')]
        return ''.join(f'<tr><td>{E(a)}</td><td>{E(b)}</td></tr>' for a, b in rows)

    def dc_rows():
        return ''.join(
            f'<tr><td><code>dc:{k}</code></td><td>{E(c["dc"][k][0]) if not template else T("…")}</td><td>{E(c["dc"][k][1]) if not template else ""}</td></tr>'
            for k in DC15)

    files = ''.join(f'<tr><td><a href="{f}"><code>{f}</code></a></td><td>{E(d)}</td><td>{E(m)}</td><td data-check="{f}">…</td></tr>' for f, d, m in FILES)
    rule = c['id_rule'] if not template else ('(예시) 아이디-유형코드-세 자리 일련번호', 'kim01-DOC-004', "(예시) CHECK (id GLOB 'kim01-[A-Z][A-Z][A-Z]-[0-9][0-9][0-9]')")

    return f"""<!DOCTYPE html>
{note}<html lang="ko">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{E(c['title']) if not template else '현상 이름 | 메타데이터 기말 과제'}</title>
<style>{CSS}</style>
</head>
<body>
<div class="wrap">
<header>
  <p class="muted">메타데이터와아카이빙연구 기말 과제</p>
  <h1>{E(c['title']) if not template else T('현상 이름을 여기에 (예: 우리 동네 작은 책방의 변화)')}</h1>
  <p class="by">{E(c['author']) if not template else '만든 이: ' + T('이름(학번)') + ' · 메타데이터와아카이빙연구 · 2026학년도 2학기'}</p>
  <nav><a href="#s1">1 현상과 이용자</a><a href="#s2">2 메타데이터 설계</a><a href="#s3">3 레코드</a><a href="#s4">4 파일</a></nav>
</header>

<h2 id="s1">1. 현상과 이용자</h2>
<p class="lead"><b>현상</b>: {E(c['phenomenon']) if not template else T('관찰한 현상을 한 문장으로')}</p>
<p>{E(c['why']) if not template else T('왜 이 현상을 골랐는지, 어디서 어떻게 관찰했는지 3~5줄로 적습니다.')}</p>
<p><b>이용자</b>: {E(c['users']) if not template else T('이 기록을 누가 왜 찾을지 (예: 동네 연구자, 지역 기록관, 미래의 나)')}</p>
<h3>이용자 요구</h3>
<div class="scroll"><table>
  <thead><tr><th>번호</th><th>요구</th><th>이용자 과업</th><th>푸는 요소</th><th>푸는 질의</th></tr></thead>
  <tbody>{needs_rows()}</tbody>
</table></div>

<h2 id="s2">2. 메타데이터 설계</h2>
<h3>2-1. 요소 정의표</h3>
<p class="muted">요소 12개 이상. ‘적용 유형’이 공통이면 모든 유형에, 유형 이름이면 그 유형에만 씁니다.</p>
<div class="scroll"><table>
  <thead><tr><th>요소</th><th>정의</th><th>적용 유형</th><th>필수</th><th>반복</th><th>값 형식·통제 어휘</th><th>예</th><th>DC 대응</th><th>푸는 요구</th></tr></thead>
  <tbody>{element_rows()}</tbody>
</table></div>

<h3>2-2. 통제 어휘</h3>
<div class="scroll"><table>
  <thead><tr><th>요소</th><th>쓸 수 있는 값</th></tr></thead>
  <tbody>{vocab_rows()}</tbody>
</table></div>

<h3>2-3. 식별자 규칙</h3>
<div class="scroll"><table>
  <thead><tr><th>규칙</th><th>예</th><th>DB에서 지키는 방법</th></tr></thead>
  <tbody><tr><td>{E(rule[0])}</td><td><code>{E(rule[1])}</code></td><td><code>{E(rule[2])}</code></td></tr></tbody>
</table></div>

<h3>2-4. 더블린 코어 대응표</h3>
<div class="scroll"><table>
  <thead><tr><th>DC 요소</th><th>내 요소</th><th>비고</th></tr></thead>
  <tbody>{dc_rows()}</tbody>
</table></div>
<p><b>DC로 대응하지 않는 내 요소와 이유</b>: {E(c['unmapped']) if not template else T('덤 다운하면 빠지는 요소와, 그래서 잃는 정보')}</p>

<h2 id="s3">3. 레코드</h2>
<p class="muted">아래 목록은 같은 폴더의 <code>records.json</code>에서 저절로 만들어집니다. 레코드 이름을 누르면 모든 요소가 보입니다.</p>
<div class="stat" id="rec-stat"></div>
<div id="rec-list"><p class="muted">불러오는 중…</p></div>

<h2 id="s4">4. 파일</h2>
<div class="scroll"><table>
  <thead><tr><th>파일</th><th>내용</th><th>구분</th><th>이 폴더에</th></tr></thead>
  <tbody>{files}</tbody>
</table></div>
<p class="muted">수업 서버 홈페이지는 <code>.sql</code> 파일을 받지 않아서 SQL 파일 이름 끝에 <code>.txt</code>를 붙입니다. 내용은 그대로 SQL입니다.</p>

<footer>
  {'만든 이: ' + T('이름(학번)') + ' · 생성형 AI 사용: ' + T('쓰지 않음 / 어디에 어떻게 썼는지') if template else E(c['author']) + ' · 가상의 예시 자료입니다.'}
</footer>
</div>
<script>{JS}</script>
</body>
</html>
"""


# ─────────────────────────── 예시 파일 만들기 ───────────────────────────
def example_files():
    ex_sql = (FP / 'public-library-example.sql').read_text(encoding='utf-8')
    q_sql = (FP / 'public-library-queries.sql').read_text(encoding='utf-8')
    db = sqlite3.connect(':memory:')
    db.executescript(ex_sql)
    db.executescript(q_sql[q_sql.index('-- [6]'):q_sql.index('-- [7-1]')])   # 뷰
    j = q_sql[q_sql.index('-- [7-1]'):q_sql.index('-- [7-2]')]
    j = j[j.index('SELECT json_group_array'):].strip().rstrip(';')
    records = json.loads(db.execute(j).fetchone()[0])
    x = q_sql[q_sql.index('WITH dc('):].strip().rstrip(';')
    dc_xml = db.execute(x).fetchone()[0] + '\n'

    # records.xml: 내 스키마 그대로(공통 → 사람·주제 → 유형별 → 소장)
    def node(tag, val, ind):
        return f'{ind}<{tag}>{xesc(str(val))}</{tag}>\n' if val is not None else ''
    out = ['<?xml version="1.0" encoding="UTF-8"?>\n<records library="한빛시립도서관(가상)">\n']
    for r in records:
        out.append(f'  <record id="{xesc(r["id"])}" type="{xesc(r["type"])}">\n')
        for k in ['title', 'subtitle', 'responsibility', 'edition']:
            out.append(node(k, r.get(k), '    '))
        p = r['publication']
        out.append('    <publication>\n' + node('place', p.get('place'), '      ') + node('publisher', p.get('publisher'), '      ')
                   + node('year', p.get('year'), '      ') + '    </publication>\n')
        for k in ['extent', 'dimensions', 'language', 'audience', 'kdc', 'note']:
            out.append(node(k, r.get(k), '    '))
        out.append('    <agents>\n' + ''.join(f'      <agent role="{xesc(a["role"])}">{xesc(a["name"])}</agent>\n' for a in r['agents']) + '    </agents>\n')
        out.append('    <subjects>\n' + ''.join(f'      <subject>{xesc(s)}</subject>\n' for s in r['subjects']) + '    </subjects>\n')
        out.append('    <typeSpecific>\n' + ''.join(node(k, v, '      ') for k, v in r['typeSpecific'].items()) + '    </typeSpecific>\n')
        out.append('    <holdings>\n' + ''.join(
            f'      <holding regNo="{xesc(h["regNo"])}" callNo="{xesc(h["callNo"])}" room="{xesc(h["room"])}" status="{xesc(h["status"])}"/>\n'
            for h in r['holdings']) + '    </holdings>\n')
        out.append('  </record>\n')
    out.append('</records>\n')
    return {
        'records.json': json.dumps(records, ensure_ascii=False, indent=2) + '\n',
        'records.xml': ''.join(out),
        'records-dc.xml': dc_xml,
        'schema.sql.txt': ex_sql,
        'queries.sql.txt': q_sql,
    }


def main():
    (FP / 'site-template').mkdir(exist_ok=True)
    (FP / 'example-site').mkdir(exist_ok=True)
    (FP / 'site-template/index.html').write_text(page(EX, template=True), encoding='utf-8')
    (FP / 'example-site/index.html').write_text(page(EX, template=False), encoding='utf-8')
    for name, text in example_files().items():
        (FP / 'example-site' / name).write_text(text, encoding='utf-8')
    print('ok')


if __name__ == '__main__':
    main()
