# 미디어 페이지 포스터 원본

행사 포스터가 없을 때 Claude가 발표 자료로 만든 포스터의 HTML 원본이다. 고친 뒤 아래 명령으로 다시 그리고, `assets/img/media/`의 같은 이름 jpg를 바꾼다(가로 1400px, 세로 2000px).

```
"C:/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --hide-scrollbars --force-device-scale-factor=2 --window-size=700,1000 --screenshot=<출력.png> file:///<이 폴더>/<파일>.html
```

- `2026-12-01-hanmadang.html` → `assets/img/media/2026-12-01-reading-hanmadang-poster.jpg`. 수치는 한마당 자료집 수정본3(2026. 11. 29.) 2장에서 옮겼다.
- `2026-10-23-acc-mongolia-oda.html` → `assets/img/media/2026-10-23-acc-mongolia-oda-seminar-poster.jpg`. 프로그램은 ACC 「몽골 문화자원관리·활용 국제개발협력 세미나 개최 계획」(2026. 10. 7.)에서 옮겼다. 지정토론자는 계획서와 보도가 달라 이름을 넣지 않았다.
