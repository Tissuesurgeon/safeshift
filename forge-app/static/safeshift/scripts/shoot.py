"""Screenshot every SafeShift screen/state at 1440x900 with Playwright.
Usage: pnpm preview --port 4173 &  then  python3 scripts/shoot.py [base_url]
Fails (exit 1) if any console error or page error is seen."""
import os, sys, pathlib
from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:4173/"
OUT = pathlib.Path(__file__).resolve().parent.parent / "screenshots"
OUT.mkdir(exist_ok=True)

SHOTS = [
    ("01-overview", "#overview", 1600),
    ("02-notes-flags", "#notes", 1200),
    ("03-incident-sheet", "#notes?sheet=1", 1200),
    ("04-handover-generating", "#handover?gen=0.36", 1000),
    ("05-handover-published", "#published", 1200),
    ("06-safety-lead", "#lead", 1800),
    ("07-command-bar", "#overview?cmd=1", 1400),
    ("08-agent-panel", "#notes?panel=1", 1400),
    ("09-light-overview", "#overview?theme=light", 1600),
    # extras (beyond the brief): light theme on the busiest screens
    ("11-light-safety-lead", "#lead?theme=light", 1800),
    ("12-light-incident-sheet", "#notes?sheet=1&theme=light", 1200),
]

errors = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("CHROME_PATH", "/usr/bin/google-chrome"))
    for name, hash_, wait in SHOTS:
        ctx = b.new_context(viewport={"width": 1440, "height": 900}, device_scale_factor=1)
        page = ctx.new_page()
        page.on("console", lambda m, n=name: m.type == "error" and errors.append(f"{n}: {m.text}"))
        page.on("pageerror", lambda e, n=name: errors.append(f"{n}: {e}"))
        page.goto(BASE + hash_)
        page.wait_for_load_state("networkidle")
        page.evaluate("document.fonts.ready")
        page.wait_for_timeout(wait)
        page.mouse.move(5, 895)
        page.screenshot(path=str(OUT / f"{name}.png"))
        if name in ("01-overview", "06-safety-lead", "05-handover-published"):
            page.screenshot(path=str(OUT / f"{name}-fullpage.png"), full_page=True)
        print("shot", name)
        ctx.close()

    # Interaction check: N key walks the flow, Ctrl+K opens the command bar, Send report shows a toast
    ctx = b.new_context(viewport={"width": 1440, "height": 900})
    page = ctx.new_page()
    page.on("console", lambda m: m.type == "error" and errors.append(f"flow: {m.text}"))
    page.on("pageerror", lambda e: errors.append(f"flow: {e}"))
    page.goto(BASE + "#overview"); page.wait_for_timeout(600)
    page.keyboard.press("n"); page.wait_for_timeout(400)
    assert "#notes" in page.url, page.url
    page.get_by_role("button", name="Report in one tap").first.click(); page.wait_for_timeout(600)
    page.get_by_role("button", name="Send report").click(); page.wait_for_timeout(900)
    page.screenshot(path=str(OUT / "10-report-sent-toast.png"))
    page.keyboard.press("Control+k"); page.wait_for_timeout(400)
    assert page.get_by_placeholder("Ask SafeShift or jump to…").is_visible()
    page.keyboard.press("Escape"); page.wait_for_timeout(600)
    page.keyboard.press("n"); page.wait_for_timeout(400)
    assert "#handover" in page.url, page.url
    print("flow ok")
    ctx.close()
    b.close()

if errors:
    print("CONSOLE ERRORS:\n" + "\n".join(errors))
    sys.exit(1)
print("no console errors")
