# -*- coding: utf-8 -*-
"""
KCI 논문 상세 화면 → data/kci-articles.json (논문마다 FWCI와 열람 수)

연구 페이지의 '많이 인용된 논문'이 피인용 횟수 옆에 FWCI와 열람 수를 보여 줄 때 씁니다.
KCI 논문 상세 화면은 로그인하지 않아도 열리고, 오른쪽 '피인용 횟수' 칸에
KCI 피인용 횟수, FWCI(기준 날짜), 열람 수가 있습니다.

쓰는 법
  python tools/update-kci-articles.py            논문 전체(pub-links.json 에 KCI 번호가 있는 것)
  python tools/update-kci-articles.py ART001 …   적은 번호만 다시 읽기(나머지는 그대로 둠)

알아 둘 것
  - 화면을 한 번 읽을 때마다 그 논문의 열람 수가 1 오릅니다. 자주 돌리지 않습니다.
  - 피인용 횟수는 고치지 않습니다(논문 목록은 import-kci.py 나 update-from-kci-page.py 가 고칩니다).
    화면의 값이 논문 목록과 다르면 알려만 줍니다.
  - FWCI가 아직 없는 논문(새 논문 등)은 fwci 를 비워 둡니다.
"""

import json
import re
import sys
import time
import urllib.request
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
OUT = DATA / "kci-articles.json"
URL = "https://www.kci.go.kr/kciportal/ci/sereArticleSearch/ciSereArtiView.kci?sereArticleSearchBean.artiId="

RE_CITES = re.compile(r"<strong>KCI</strong>\s*<span class=\"right-count\">\s*([\d,]+)\s*회")
RE_FWCI = re.compile(r"<strong>FWCI</strong>\s*<span class=\"right-count\">\s*(?:<small>\(([\d-]+)\s*기준\)</small>)?\s*([\d.]+)")
RE_VIEWS = re.compile(r"class=\"colorRed\">\s*([\d,]+)\s*회\s*열람")

GUIDE = [
    "tools/update-kci-articles.py 가 KCI 논문 상세 화면에서 읽어 만든 파일입니다. 직접 고치면 다음 실행 때 덮어써집니다.",
    "items 의 열쇠는 KCI 논문 번호(pub-links.json 의 kci)입니다.",
    "fwci     : KCI가 계산한 FWCI. 같은 출판 연도, 주제 분야, 논문 형태에 따라 인용을 측정하여 정규화한 인용 지수입니다. 없으면 null.",
    "fwciAsOf : KCI 화면에 적힌 FWCI 기준 날짜.",
    "views    : 열람 수.  citations : 그 화면의 KCI 피인용 횟수(확인용. 사이트는 publications.json 의 값을 씁니다).",
    "read     : 그 논문 화면을 읽은 날.",
    "연구 페이지(research.html)의 '많이 인용된 논문'이 씁니다. 이 파일이 없으면 피인용 횟수만 나옵니다.",
]


def load(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


def num(text):
    return int(text.replace(",", ""))


def read_article(art_id: str) -> dict:
    req = urllib.request.Request(URL + art_id, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=30) as res:
        html = res.read().decode("utf-8", errors="replace")
    c, f, v = RE_CITES.search(html), RE_FWCI.search(html), RE_VIEWS.search(html)
    if not v and not c:
        raise ValueError("화면에서 '피인용 횟수' 칸을 찾지 못했습니다(화면 구조가 바뀌었을 수 있음)")
    return {
        "fwci": float(f.group(2)) if f else None,
        "fwciAsOf": f.group(1) if f and f.group(1) else None,
        "views": num(v.group(1)) if v else None,
        "citations": num(c.group(1)) if c else None,
        "read": date.today().isoformat(),
    }


def main() -> None:
    links = load(DATA / "pub-links.json")["items"]
    pubs = {p["title"]: p for p in load(DATA / "publications.json")["items"]}
    by_id = {x["kci"]: x["title"] for x in links if x.get("kci")}

    only = [a for a in sys.argv[1:] if a.startswith("ART")]
    targets = only or list(by_id)
    old = load(OUT).get("items", {}) if OUT.exists() else {}
    items = dict(old) if only else {}

    failed, differs = [], []
    for i, art_id in enumerate(targets, 1):
        title = by_id.get(art_id, "(논문 목록에 없는 번호)")
        try:
            row = read_article(art_id)
        except Exception as e:  # 한 편이 안 열려도 나머지는 계속 읽습니다.
            failed.append(f"{art_id} {title}: {e}")
            if art_id in old:
                items[art_id] = old[art_id]
            continue
        items[art_id] = row
        site = pubs.get(title, {}).get("citations")
        if row["citations"] is not None and site is not None and row["citations"] != site:
            differs.append(f"{art_id} {title}: 화면 {row['citations']}회, 논문 목록 {site}회")
        print(f"[{i}/{len(targets)}] {art_id} FWCI {row['fwci']} 열람 {row['views']} 피인용 {row['citations']}  {title[:30]}")
        time.sleep(1.2)

    # 논문 목록의 순서(최근 것이 앞)대로 적습니다.
    order = [x["kci"] for x in links if x.get("kci") in items]
    out = {"_안내": GUIDE, "asOf": date.today().isoformat(), "items": {k: items[k] for k in order}}
    with open(OUT, "w", encoding="utf-8", newline="\n") as f:
        f.write(json.dumps(out, ensure_ascii=False, indent=2) + "\n")

    print(f"\n{OUT.name}: {len(out['items'])}편 적음")
    if differs:
        print("\n피인용 횟수가 논문 목록과 다른 논문(고치지 않았습니다):")
        print("\n".join("  " + d for d in differs))
    if failed:
        print("\n읽지 못한 논문:")
        print("\n".join("  " + x for x in failed))
        sys.exit(1)


if __name__ == "__main__":
    main()
