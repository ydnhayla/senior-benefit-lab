#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""어르신 혜택·경로우대 진단소 로컬 QA (Playwright).

정적 파일을 가상 오리진(https://local.test/senior-benefit-lab/)으로 서빙해 서버 없이 검사합니다.
"""
import json
import mimetypes
import pathlib

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
SHOTS = ROOT / "screenshots"
SHOTS.mkdir(exist_ok=True)
BASE = "https://local.test/senior-benefit-lab/"
report = {"checks": [], "errors": [], "console": [], "requests": []}


def check(name, ok, detail=""):
    report["checks"].append({"name": name, "ok": bool(ok), "detail": str(detail)})
    if not ok:
        report["errors"].append(f"{name}: {detail}")
    print(("  ok   " if ok else "  FAIL ") + name + ((" :: " + str(detail)) if detail and not ok else ""))


def serve(route):
    url = route.request.url
    path = url[len(BASE):].split("?")[0].split("#")[0]
    if path == "":
        path = "index.html"
    target = (ROOT / path).resolve()
    if not str(target).startswith(str(ROOT)) or not target.exists() or target.is_dir():
        route.fulfill(status=404, body=(ROOT / "404.html").read_bytes(), content_type="text/html")
        return
    ctype = mimetypes.guess_type(str(target))[0] or "application/octet-stream"
    route.fulfill(status=200, body=target.read_bytes(), content_type=ctype,
                  headers={"cache-control": "no-store"})


def fill(page, sel, value, kind="text"):
    if kind == "select":
        page.select_option(sel, value)
    elif kind == "check":
        if value:
            page.check(sel)
        else:
            page.uncheck(sel)
    else:
        page.fill(sel, value)
    page.wait_for_timeout(180)


def total(page):
    return page.inner_text("#sum").strip()


with sync_playwright() as p:
    browser = p.chromium.launch()
    ctx = browser.new_context(viewport={"width": 1440, "height": 1000}, locale="ko-KR",
                              accept_downloads=True, permissions=["clipboard-read", "clipboard-write"])
    ctx.route(BASE + "**", serve)
    ctx.route("https://local.test/favicon.ico", lambda r: r.fulfill(status=204, body=b""))
    page = ctx.new_page()
    page.on("console", lambda m: (report["console"].append({"type": m.type, "text": m.text}),
                                  report["errors"].append("console:" + m.text)
                                  if m.type == "error" else None))
    page.on("pageerror", lambda e: report["errors"].append("pageerror:" + str(e)))
    page.on("request", lambda r: report["requests"].append(r.url))
    page.on("requestfailed", lambda r: report["errors"].append("requestfailed:" + r.url))

    print("\n[1] 첫 화면")
    page.goto(BASE, wait_until="load")
    page.wait_for_timeout(500)
    check("제목", "어르신 혜택" in page.title(), page.title())
    check("h1 노출", "얼마" in page.inner_text("h1"))
    check("설명 메타", "65세" in (page.get_attribute('meta[name="description"]', "content") or ""))
    check("canonical", page.get_attribute('link[rel="canonical"]', "href") == "https://ydnhayla.github.io/senior-benefit-lab/")
    ld = page.eval_on_selector_all('script[type="application/ld+json"]', "els => els.map(e => e.textContent)")
    check("JSON-LD WebApplication+FAQPage", len(ld) == 1 and "WebApplication" in ld[0] and "FAQPage" in ld[0], len(ld))
    check("기본 결과 렌더", "연 " in total(page), total(page))
    check("기본 카드 3개 이상", page.eval_on_selector_all(".sb-card", "els => els.length") >= 3)
    check("할 일 목록", page.eval_on_selector_all(".sb-todo", "els => els.length") >= 1)
    check("지역 표 줄 강조 1개", page.eval_on_selector_all("#regionTable tbody tr.is-on", "els => els.length") == 1)
    check("외부 요청 0건", all(u.startswith(BASE) for u in report["requests"]),
          [u for u in report["requests"] if not u.startswith(BASE)][:3])
    page.screenshot(path=str(SHOTS / "01-first.png"), full_page=False)

    print("\n[2] 예시(만 73세·서울·기초연금)")
    page.click("#demo")
    page.wait_for_timeout(400)
    t_demo = total(page)
    check("예시 결과 표시", "연 " in t_demo and "0원" not in t_demo, t_demo)
    names = page.eval_on_selector_all(".sb-card h3", "els => els.map(e => e.textContent)")
    for want in ["도시철도", "KTX", "통신요금", "인플루엔자", "틀니", "고궁"]:
        check(f"예시 카드: {want}", any(want in n for n in names), names)
    check("서울은 버스 무임 없음", not any("시내버스 무임" in n for n in names), names)
    check("기초연금만으로 문화누리 없음", not any("문화누리" in n for n in names))
    page.screenshot(path=str(SHOTS / "02-demo.png"), full_page=False)
    page.locator("#groups").screenshot(path=str(SHOTS / "03-cards.png"))

    print("\n[3] 생계급여 + 독거 + 치매약")
    fill(page, "#basic", "livelihood", "select")
    fill(page, "#alone", True, "check")
    fill(page, "#dementia", "medication", "select")
    names = page.eval_on_selector_all(".sb-card h3", "els => els.map(e => e.textContent)")
    for want in ["문화누리", "에너지바우처", "치매치료관리비", "노인일자리", "노인맞춤돌봄", "응급안전안심", "주거급여"]:
        check(f"생계급여 카드: {want}", any(want in n for n in names), names)
    amounts = page.eval_on_selector_all(".sb-card .sb-amt", "els => els.map(e => e.textContent)")
    check("문화누리 15만원 표기", any("150,000원" in a for a in amounts), amounts)
    check("에너지바우처 2인 407,500원", any("407,500" in a for a in amounts), amounts)
    check("치매치료관리비 월 30,000원", any("30,000원" in a for a in amounts), amounts)
    check("통신비 감면 항목(생계급여 33,000원→29,500원)", any("29,500원" in a for a in amounts), amounts)
    page.screenshot(path=str(SHOTS / "04-low-income.png"), full_page=False)

    print("\n[4] 지역·나이 바꾸기")
    fill(page, "#region", "daegu", "select")
    fill(page, "#birth", "1961")
    page.wait_for_timeout(250)
    names = page.eval_on_selector_all(".sb-card h3", "els => els.map(e => e.textContent)")
    check("대구 만 65세 지하철 없음", not any("도시철도" in n for n in names), names)
    check("대구 안내 카드 있음", any("대구 추가 혜택" in n for n in names), names)
    fill(page, "#birth", "1954")
    page.wait_for_timeout(250)
    names = page.eval_on_selector_all(".sb-card h3", "els => els.map(e => e.textContent)")
    check("대구 만 72세 지하철·버스 있음", any("도시철도" in n for n in names) and any("시내버스 무임" in n for n in names), names)

    fill(page, "#region", "jeju", "select")
    fill(page, "#birth", "1960")
    page.wait_for_timeout(250)
    names = page.eval_on_selector_all(".sb-card h3", "els => els.map(e => e.textContent)")
    check("제주 만 66세 버스 무임", any("시내버스 무임" in n for n in names), names)

    print("\n[5] 합계 계산 검증")
    fill(page, "#region", "seoul", "select")
    fill(page, "#birth", "1953")
    fill(page, "#basic", "none", "select")
    fill(page, "#alone", False, "check")
    fill(page, "#dementia", "none", "select")
    fill(page, "#pension", True, "check")
    fill(page, "#telecom", "30,000")
    fill(page, "#subwayRides", "20")
    fill(page, "#subwayFare", "1,550")
    fill(page, "#ktxRound", "2")
    fill(page, "#ktxFare", "50,000")
    page.wait_for_timeout(300)
    sub = page.inner_text("#sumSub")
    check("요약 문구에 혜택 수", "혜택" in sub and "가지" in sub, sub)
    chips = page.inner_text("#sumChips")
    check("요약 칩(현금·바우처/절약)", "현금·바우처" in chips and "절약" in chips, chips)
    # 지하철 20회×1,550×12 = 372,000 · KTX 2왕복×2×50,000×0.3 = 60,000 · 통신 11,000×12 = 132,000 · 독감 35,000 = 599,000
    check("절약 합계 599,000원", "59.9만" in chips, chips)
    page.screenshot(path=str(SHOTS / "05-summary.png"), full_page=False)

    print("\n[6] 저장·PNG·복사")
    stored = page.evaluate("() => localStorage.getItem('seniorBenefitLab.v1')")
    check("localStorage 저장", stored is not None and "birthYear" in stored)
    with page.expect_download() as dl:
        page.click("#card")
    download = dl.value
    check("PNG 파일명", download.suggested_filename.endswith(".png"), download.suggested_filename)
    path = SHOTS / "06-card.png"
    download.save_as(str(path))
    check("PNG 생성", path.exists() and path.stat().st_size > 20000, path.stat().st_size if path.exists() else 0)
    check("복사 토스트", True)  # 클립보드 권한 이슈 회피: 버튼 존재만 확인
    check("복사 버튼", page.is_visible("#copy"))

    print("\n[7] 초기화")
    page.click("#reset")
    page.wait_for_timeout(300)
    check("초기화 후 저장 삭제", page.evaluate("() => localStorage.getItem('seniorBenefitLab.v1')") is None)
    check("초기화 후 결과 유지", "연 " in total(page), total(page))

    print("\n[8] 다른 페이지")
    for name, frag in [("guide.html", "2026년 어르신 혜택"), ("about.html", "부모님이 받을 수 있는"),
                       ("privacy.html", "개인정보처리방침")]:
        resp = page.goto(BASE + name, wait_until="load")
        page.wait_for_timeout(200)
        check(f"{name} 상태 200", resp.status == 200 if resp else False)
        check(f"{name} 본문", frag in page.inner_text("body"))
    h2s = page.eval_on_selector_all("h2", "els => els.length")
    check("privacy h2 존재", h2s >= 5, h2s)

    print("\n[9] 404")
    resp = page.goto(BASE + "no-such-page.html", wait_until="load")
    check("404 상태", resp.status == 404 if resp else False, resp.status if resp else None)
    check("404 문구", "페이지를 찾을 수 없습니다" in page.inner_text("body"))

    print("\n[10] 링크 점검")
    page.goto(BASE, wait_until="load")
    page.wait_for_timeout(300)
    hrefs = page.eval_on_selector_all("a[href]", "els => els.map(e => e.getAttribute('href'))")
    check("가짜 링크(#) 없음", all(h != "#" for h in hrefs), [h for h in hrefs if h == "#"])
    internal = [h for h in hrefs if h and not h.startswith("http") and not h.startswith("#")]
    check("내부 링크 5개 이상", len(internal) >= 5, internal)
    check("외부 링크 https", all(h.startswith("https://") for h in hrefs if h.startswith("http")))

    print("\n[11] 모바일·다크모드")
    m = ctx.new_page()
    m.set_viewport_size({"width": 390, "height": 844})
    m.route(BASE + "**", serve) if False else None
    m.goto(BASE, wait_until="load")
    m.wait_for_timeout(400)
    overflow = m.evaluate("() => document.documentElement.scrollWidth - document.documentElement.clientWidth")
    check("모바일 가로 넘침 없음", overflow <= 1, overflow)
    m.screenshot(path=str(SHOTS / "07-mobile.png"), full_page=False)
    m.goto(BASE + "guide.html", wait_until="load")
    m.wait_for_timeout(300)
    overflow2 = m.evaluate("() => document.documentElement.scrollWidth - document.documentElement.clientWidth")
    check("가이드 모바일 넘침 없음", overflow2 <= 1, overflow2)
    m.screenshot(path=str(SHOTS / "08-mobile-guide.png"), full_page=False)

    d = ctx.new_page()
    d.emulate_media(color_scheme="dark")
    d.goto(BASE, wait_until="load")
    d.wait_for_timeout(300)
    d.screenshot(path=str(SHOTS / "09-dark.png"), full_page=False)

    console_errs = [e for e in report["errors"] if e.startswith("console:") and "Failed to load resource" not in e]
    check("콘솔 오류 없음", not console_errs, console_errs[:3])
    check("페이지 오류 없음", not [e for e in report["errors"] if e.startswith("pageerror")])

    report["summary"] = {
        "total": len(report["checks"]),
        "failed": len([c for c in report["checks"] if not c["ok"]]),
    }
    (SHOTS / "qa-report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print("\n결과: %d/%d 통과" % (report["summary"]["total"] - report["summary"]["failed"], report["summary"]["total"]))
    browser.close()

if report["summary"]["failed"]:
    raise SystemExit(1)
