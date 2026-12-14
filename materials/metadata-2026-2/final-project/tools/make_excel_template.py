"""기말 과제 엑셀 양식(메타데이터, 레벨, 레코드)과 실습실 보기 파일을 만듭니다.

만드는 파일
  final-project/metadata-excel-template.xlsx            웹사이트에서 내려받는 양식(작성 예 포함)
  server-client/class-lab/www/lab/files/sample-records.xlsx   실습실 'D 엑셀로 DB 만들기'의 보기 파일
                                                              (레벨 검사를 보이려고 7번 레코드에 레벨에 없는 값 '초등'을 일부러 넣음)
실행: python tools/make_excel_template.py   (final-project 폴더에서)
"""
import os
from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill, Border, Side
from openpyxl.worksheet.datavalidation import DataValidation

HERE = os.path.dirname(os.path.abspath(__file__))
FP = os.path.dirname(HERE)
LAB = os.path.join(os.path.dirname(FP), 'server-client', 'class-lab', 'www', 'lab', 'files')

ELEMENTS = [  # 요소 이름, 뜻, 필수, 값 규칙, 레벨, 예시 값
    ('식별자', '레코드 한 건을 다른 레코드와 가려내는 번호', '필수', 'EV-연도-세 자리 번호. 겹치지 않게', '', 'EV-2026-001'),
    ('행사명', '행사의 이름', '필수', '안내문에 적힌 이름 그대로', '', '그림책 작가와의 만남'),
    ('행사일', '행사를 연 날', '필수', 'YYYY-MM-DD (예: 2026-04-23)', '', '2026-04-23'),
    ('학교급', '행사를 연 학교의 급', '필수', '레벨에서 하나 고름', '예', '초등학교'),
    ('행사 유형', '어떤 종류의 행사인지', '필수', '레벨에서 하나 고름', '예', '작가와의 만남'),
    ('함께 읽은 책', '행사에서 다룬 책의 이름', '선택', '표지의 책이름 그대로', '', '수박 수영장'),
    ('책 지은이', '그 책을 만든 사람의 이름', '선택', '이름만 적음(역할은 다음 칸에)', '', '안녕달'),
    ('지은이 역할', '책 지은이가 그 책에서 한 일', '선택', '레벨에서 하나 고름', '예', '글쓴이'),
    ('참여 인원', '행사에 참여한 사람 수', '선택', '숫자만(명은 쓰지 않음)', '', '45'),
    ('기록 형태', '행사를 남긴 자료의 형태', '필수', '레벨에서 하나 고름', '예', '사진'),
    ('설명', '행사에서 한 일 한두 문장', '선택', '자유롭게', '', '작가가 그림책을 만든 과정을 들려주었다.'),
    ('이용 조건', '이 기록을 누가 볼 수 있는지', '필수', '레벨에서 하나 고름', '예', '교내 공개'),
]
LEVELS = [
    ('학교급', ['초등학교', '중학교', '고등학교', '대학교', '대학원']),
    ('행사 유형', ['작가와의 만남', '독서 토론', '책 전시', '북콘서트', '독서 퀴즈']),
    ('지은이 역할', ['글쓴이', '그린이', '옮긴이', '엮은이']),
    ('기록 형태', ['사진', '녹음', '영상', '문서']),
    ('이용 조건', ['전체 공개', '교내 공개', '비공개']),
]
LEVEL_NOTE = {'글쓴이': '글을 씀', '그린이': '그림을 그림', '옮긴이': '다른 말에서 옮김', '엮은이': '여러 글을 모아 엮음',
              '교내 공개': '우리 학교 사람만', '전체 공개': '누구나', '비공개': '기록한 사람과 담당자만'}
RECORDS = [
    ('EV-2026-001', '그림책 작가와의 만남', '2026-04-23', '초등학교', '작가와의 만남', '수박 수영장', '안녕달', '글쓴이', '45', '사진', '작가가 그림책을 만든 과정을 들려주었다.', '교내 공개'),
    ('EV-2026-002', '세계 책의 날 책 전시', '2026-04-23', '중학교', '책 전시', '', '', '', '120', '사진', '학생들이 고른 책 30권을 도서관 입구에 전시하였다.', '전체 공개'),
    ('EV-2026-003', '1학년 독서 토론', '2026-05-14', '고등학교', '독서 토론', '아몬드', '손원평', '글쓴이', '24', '녹음', '감정을 느끼지 못하는 주인공을 두고 토론하였다.', '비공개'),
    ('EV-2026-004', '번역가와 함께 읽기', '2026-06-02', '대학교', '작가와의 만남', '어린 왕자', '황현산', '옮긴이', '60', '영상', '번역가가 낱말 하나를 옮기며 고민한 이야기를 하였다.', '교내 공개'),
    ('EV-2026-005', '도서관 북콘서트', '2026-06-20', '중학교', '북콘서트', '', '', '', '80', '영상', '시를 노래로 만든 공연을 열었다.', '전체 공개'),
    ('EV-2026-006', '그림책 그림 읽기', '2026-07-08', '초등학교', '독서 토론', '파도야 놀자', '이수지', '그린이', '28', '사진', '그림만 보고 이야기를 지어 말하였다.', '교내 공개'),
    ('EV-2026-007', '여름 방학 독서 퀴즈', '2026-07-21', '초등학교', '독서 퀴즈', '', '', '', '150', '문서', '권장도서 10권에서 낸 퀴즈의 문제지와 정답을 남겼다.', '교내 공개'),
    ('EV-2026-008', '시 모음집 함께 엮기', '2026-09-10', '고등학교', '책 전시', '우리 반 시집', '2학년 3반', '엮은이', '30', '문서', '학생들이 쓴 시를 모아 책으로 엮고 전시하였다.', '전체 공개'),
    ('EV-2026-009', '대학원 연구 도서 토론', '2026-10-15', '대학원', '독서 토론', '아카이브 취향', '아를레트 파르주', '글쓴이', '12', '녹음', '기록 보존소의 자료를 읽는 법을 토론하였다.', '비공개'),
    ('EV-2026-010', '가을 작가 강연', '2026-11-05', '대학교', '작가와의 만남', '', '', '', '95', '사진', '작가가 글쓰기 습관을 이야기하였다.', '전체 공개'),
]

HEAD_FILL = PatternFill('solid', fgColor='1F3B63')
HEAD_FONT = Font(bold=True, color='FFFFFF')
LEVEL_FILL = PatternFill('solid', fgColor='FFF4D6')
THIN = Border(bottom=Side(style='thin', color='CCCCCC'))


def head(ws, cols, widths):
    ws.append(cols)
    for i, w in enumerate(widths, 1):
        c = ws.cell(row=1, column=i)
        c.fill, c.font = HEAD_FILL, HEAD_FONT
        c.alignment = Alignment(vertical='center', wrap_text=True)
        ws.column_dimensions[c.column_letter].width = w
    ws.freeze_panes = 'A2'


def build(path, sample=False):
    wb = Workbook()
    ws = wb.active
    ws.title = '안내'
    lines = [
        ('메타데이터와아카이빙연구 기말 과제 엑셀 양식', True),
        ('', False),
        ('이 파일은 「학교도서관 독서 행사 기록」을 예로 채운 양식입니다. 내 현상에 맞게 세 시트를 모두 바꿔 씁니다.', False),
        ('', False),
        ('1. 메타데이터 시트: 요소(기록할 항목)를 한 줄에 하나씩 정의합니다. 요소 이름, 뜻, 필수 여부, 값 규칙, 레벨 사용 여부, 예시 값.', False),
        ('2. 레벨 시트: 값을 미리 정해 둔 요소(통제 어휘)마다 쓸 수 있는 값을 한 줄에 하나씩 적습니다. 첫 칸은 요소 이름, 둘째 칸은 값입니다.', False),
        ('   예) 학교급 → 초등학교, 중학교, 고등학교, 대학교, 대학원 / 지은이 역할 → 글쓴이, 그린이, 옮긴이, 엮은이', False),
        ('3. 레코드 시트: 첫 줄은 요소 이름(메타데이터 시트의 요소 이름과 똑같이), 둘째 줄부터 레코드 한 건이 한 줄입니다. 10건 이상.', False),
        ('   레벨이 있는 요소에는 레벨 시트의 값만 씁니다(칸을 누르면 고를 수 있게 해 둔 칸도 있습니다).', False),
        ('', False),
        ('지킬 것', True),
        ('• 시트 이름(메타데이터, 레벨, 레코드)은 바꾸지 않습니다. 실습실 「D 엑셀로 DB 만들기」가 이 이름으로 시트를 찾습니다.', False),
        ('• 레코드 시트의 한 칸에는 값 하나만 씁니다. 값이 여럿이면 요소를 나누거나 레코드를 나눕니다.', False),
        ('• 날짜는 2026-04-23처럼 씁니다. 숫자 칸에는 단위(명, 쪽)를 붙이지 않습니다.', False),
        ('• 이 「안내」 시트는 지워도 됩니다.', False),
        ('', False),
        ('제출: 박주현 웹사이트 → 수업 → 메타데이터와아카이빙연구 → 제출하기, 12월 21일(월) 23:59까지. 제목 「[기말 엑셀] 이름 – 현상」', False),
    ]
    if sample:
        lines.insert(3, ('실습실 보기 파일: 7번 레코드(EV-2026-007)의 학교급에 레벨에 없는 값 「초등」을 일부러 넣었습니다. 4단계 레벨 검사가 이것을 찾아냅니다.', True))
    for t, b in lines:
        ws.append([t])
        ws.cell(row=ws.max_row, column=1).font = Font(bold=b, size=13 if b and ws.max_row == 1 else 11)
    ws.column_dimensions['A'].width = 120

    m = wb.create_sheet('메타데이터')
    head(m, ['요소 이름', '뜻', '필수', '값 규칙', '레벨 사용', '예시 값'], [14, 34, 8, 34, 10, 30])
    for e in ELEMENTS:
        m.append(list(e))
    for row in m.iter_rows(min_row=2):
        for c in row:
            c.alignment = Alignment(vertical='top', wrap_text=True)
            c.border = THIN
        if row[4].value == '예':
            for c in row:
                c.fill = LEVEL_FILL

    lv = wb.create_sheet('레벨')
    head(lv, ['요소', '레벨(값)', '설명'], [14, 18, 30])
    for name, vals in LEVELS:
        for v in vals:
            lv.append([name, v, LEVEL_NOTE.get(v, '')])
    for row in lv.iter_rows(min_row=2):
        for c in row:
            c.border = THIN

    r = wb.create_sheet('레코드')
    cols = [e[0] for e in ELEMENTS]
    head(r, cols, [13, 22, 12, 10, 13, 16, 14, 11, 9, 9, 40, 10])
    recs = [list(x) for x in RECORDS]
    if sample:
        recs[6][3] = '초등'
    for rec in recs:
        row = []
        for i, v in enumerate(rec):
            row.append(int(v) if cols[i] == '참여 인원' and v.isdigit() else v)
        r.append(row)
    for row in r.iter_rows(min_row=2):
        for c in row:
            c.alignment = Alignment(vertical='top', wrap_text=True)
            c.number_format = '@' if c.column != cols.index('참여 인원') + 1 else '0'
    # 레벨 칸은 목록에서 고르게(엑셀 데이터 유효성 검사). 보기 파일은 오류 값을 보이려고 넣지 않음.
    if not sample:
        row0 = 2
        for name, vals in LEVELS:
            col = cols.index(name) + 1
            start = row0
            end = row0 + len(vals) - 1
            row0 = end + 1
            dv = DataValidation(type='list', formula1=f"='레벨'!$B${start}:$B${end}", allow_blank=True,
                                showErrorMessage=True, errorTitle='레벨에 없는 값',
                                error=f'{name}에는 레벨 시트의 값만 씁니다.')
            letter = r.cell(row=1, column=col).column_letter
            dv.add(f'{letter}2:{letter}200')
            r.add_data_validation(dv)
    wb.active = 3 if sample else 0
    os.makedirs(os.path.dirname(path), exist_ok=True)
    wb.save(path)
    print(path)


build(os.path.join(FP, 'metadata-excel-template.xlsx'))
build(os.path.join(LAB, 'sample-records.xlsx'), sample=True)
