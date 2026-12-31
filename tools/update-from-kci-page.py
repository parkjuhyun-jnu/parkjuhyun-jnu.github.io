# -*- coding: utf-8 -*-
"""
KCI 연구자 정보 화면에서 읽은 내용 → data/publications.json, data/pub-links.json 고치기

엑셀을 받지 않고 KCI '마이페이지 > 나의 연구업적' 화면을 읽어 고칠 때 씁니다.
(엑셀을 받았으면 tools/import-kci.py 를 쓰세요. 결과는 같습니다.)

쓰는 법
  1) 화면에서 읽은 내용을 "제공 자료/KCI 연구자정보 화면 YYYYMMDD.json" 으로 적습니다.
     - "피인용"  : "ART번호:횟수" 를 쉼표로 이은 글 (화면의 논문 전체)
     - "새 논문" : 사이트에 아직 없는 논문 (kci, doi, title, titleEn, authors,
                   journal, volume, issue, pages, year, month)
     - "화면의 인용색인"            : 화면 '인용색인' 칸의 값
     - "피인용년 기준 피인용 횟수"  : 화면 그래프의 검은 선(그해에 받은 인용 수)
     - "발행년 기준 피인용 횟수"    : 화면 그래프의 파란 선(확인용. 사이트는 논문 목록에서 셉니다)
  2) python tools/update-from-kci-page.py
     (파일을 지정하려면 뒤에 경로를 적습니다. 지정하지 않으면 가장 최근 것을 읽습니다.)

하는 일
  - 이미 있는 논문은 KCI 번호(pub-links.json)로 찾아 피인용 횟수만 고칩니다.
  - 새 논문은 논문 목록과 링크 목록 맨 앞에 넣습니다. 주제는 import-kci.py 의 규칙으로 정합니다.
  - '출처' 를 읽은 날짜로 바꿉니다(연구 페이지의 '기준' 날짜가 여기서 나옵니다).
  - data/kci-stats.json 을 새로 씁니다(연구 페이지의 평균 피인용과 연도별 피인용 그래프).
"""

import importlib.util
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"

_spec = importlib.util.spec_from_file_location("import_kci", ROOT / "tools" / "import-kci.py")
kci = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(kci)


def find_snapshot() -> Path:
    if len(sys.argv) > 1:
        p = Path(sys.argv[1])
        return p if p.is_absolute() else ROOT / p
    found = sorted((ROOT / "제공 자료").glob("KCI 연구자정보 화면 *.json"))
    if not found:
        sys.exit('"제공 자료/KCI 연구자정보 화면 YYYYMMDD.json" 을 찾지 못했습니다.')
    return found[-1]


def load(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


def save(path: Path, obj) -> None:
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        f.write(json.dumps(obj, ensure_ascii=False, indent=2) + "\n")


def main() -> None:
    snap_path = find_snapshot()
    snap = load(snap_path)
    print(f"읽는 파일: {snap_path.name}")

    cites = {}
    for pair in snap["피인용"].split(","):
        art, n = pair.strip().split(":")
        cites[art] = int(n)

    pubs = load(DATA / "publications.json")
    links = load(DATA / "pub-links.json")
    art_of = {e["title"]: e.get("kci") for e in links["items"]}
    have = {a for a in art_of.values() if a}

    # ── 새 논문 ─────────────────────────────────────────────
    added, unknown = [], []
    for n in snap.get("새 논문", []):
        if n["kci"] in have:
            continue
        title = kci.tidy(n["title"])
        theme = kci.pick_theme(title)
        if theme is None:
            theme = "mil"
            unknown.append(title)
        added.append({
            "title": title,
            "titleEn": kci.tidy(n.get("titleEn")),
            "authors": n["authors"],
            "journal": n["journal"],
            "volume": n["volume"],
            "issue": n["issue"],
            "pages": n["pages"],
            "year": n["year"],
            "month": n["month"],
            "citations": cites.get(n["kci"], 0),
            "theme": theme,
        })
        link = {"title": title, "kci": n["kci"]}
        if n.get("doi"):
            link["doi"] = n["doi"]
        links["items"].insert(len(added) - 1, link)
        art_of[title] = n["kci"]

    # ── 피인용 횟수 ─────────────────────────────────────────
    changed, missing = [], []
    for it in pubs["items"]:
        art = art_of.get(it["title"])
        if art is None or art not in cites:
            missing.append(it["title"])
            continue
        if it["citations"] != cites[art]:
            changed.append((it["title"], it["citations"], cites[art]))
            it["citations"] = cites[art]

    pubs["items"] = added + pubs["items"]
    pubs["items"].sort(key=lambda x: (x["year"] or 0, x["month"] or 0), reverse=True)
    pubs["출처"] = f"KCI 연구자 정보 화면 ({snap['읽은날']} 읽음)"

    on_site = {art_of.get(it["title"]) for it in pubs["items"]}
    not_on_site = sorted(a for a in cites if a not in on_site)

    save(DATA / "publications.json", pubs)
    save(DATA / "pub-links.json", links)

    # ── 인용색인과 연도별 피인용 (data/kci-stats.json) ──────
    notes = []
    box = snap.get("화면의 인용색인", {})
    cited = {str(y): int(n) for y, n in snap.get("피인용년 기준 피인용 횟수", {}).items()}
    day = str(snap["읽은날"])
    stats = {
        "_안내": [
            "tools/update-from-kci-page.py 가 KCI 연구자 정보 화면에서 읽은 내용으로 만든 파일입니다. 직접 고치면 다음 실행 때 덮어써집니다.",
            "index       : 화면 '인용색인' 칸의 값. papersAll 은 '총 논문 수(전체년도)', papers 는 '총 논문 수', average 는 '평균 피인용 횟수'.",
            "citedByYear : 그해에 받은 인용 수(화면 그래프의 '피인용년 기준 피인용 횟수'). 논문 목록으로는 셀 수 없어 여기에 둡니다.",
            "연구 페이지(research.html)가 평균 피인용과 '연도별 피인용 횟수' 그래프에 씁니다. 이 파일이 없어도 나머지는 논문 목록으로 계산해 보여 줍니다.",
        ],
        "asOf": f"{day[:4]}-{day[4:6]}-{day[6:8]}",
        "index": {
            "papersAll": box.get("총 논문 수 (전체년도)"),
            "papers": box.get("총 논문 수"),
            "citations": box.get("총 피인용 횟수"),
            "average": box.get("평균 피인용 횟수"),
            "h": box.get("H 지수"),
        },
        "citedByYear": cited,
    }
    save(DATA / "kci-stats.json", stats)

    total = sum(it["citations"] for it in pubs["items"])
    if cited and sum(cited.values()) != total:
        notes.append(f"그해에 받은 인용 수의 합({sum(cited.values())})이 총 피인용({total})과 다릅니다.")
    by_pub = {}
    for it in pubs["items"]:
        by_pub[str(it["year"])] = by_pub.get(str(it["year"]), 0) + it["citations"]
    for y, n in snap.get("발행년 기준 피인용 횟수", {}).items():
        if by_pub.get(str(y), 0) != int(n):
            notes.append(f"{y}년 발행년 기준 피인용: 화면 {n}, 논문 목록 {by_pub.get(str(y), 0)}")
    if box.get("총 논문 수 (전체년도)") not in (None, len(pubs["items"])):
        notes.append(f"화면의 총 논문 수(전체년도) {box.get('총 논문 수 (전체년도)')}편과 사이트 {len(pubs['items'])}편이 다릅니다.")
    if box.get("총 피인용 횟수") not in (None, total):
        notes.append(f"화면의 총 피인용 {box.get('총 피인용 횟수')}회와 사이트 {total}회가 다릅니다.")

    # ── 결과 ────────────────────────────────────────────────
    counts = sorted((it["citations"] for it in pubs["items"]), reverse=True)
    h = sum(1 for i, c in enumerate(counts) if c >= i + 1)
    print(f"논문 {len(pubs['items'])}편, 총 피인용 {sum(counts)}회, H지수 {h}")
    print(f"새로 넣은 논문 {len(added)}편")
    for a in added:
        print(f"  + {a['year']}.{a['month']} {a['title']} [{kci.THEMES[a['theme']]['label']}]")
    print(f"피인용 횟수가 바뀐 논문 {len(changed)}편")
    for title, old, new in changed:
        print(f"  · {title}: {old} → {new}")
    if unknown:
        print("\n주제를 정하지 못해 '정보미디어 리터러시'로 넣은 논문입니다.")
        print("tools/import-kci.py 의 THEME_OVERRIDE 에 제목을 적어 주세요.")
        for t in unknown:
            print("  ·", t)
    if missing:
        print("\nKCI 화면에서 찾지 못한 논문입니다(pub-links.json 의 kci 번호를 확인하세요).")
        for t in missing:
            print("  ·", t)
    if notes:
        print("\nKCI 화면의 값과 맞지 않는 곳입니다.")
        for t in notes:
            print("  ·", t)
    else:
        print("인용색인과 연도별 피인용: KCI 화면의 값과 모두 맞습니다(data/kci-stats.json).")
    if not_on_site:
        print("\nKCI 화면에는 있는데 사이트에 없는 논문 번호입니다('새 논문'에 적어 주세요).")
        for a in not_on_site:
            print("  ·", a)


if __name__ == "__main__":
    main()
