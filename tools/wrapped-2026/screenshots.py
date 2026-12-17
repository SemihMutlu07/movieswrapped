"""Take the pictures used in docs/wrapped-2026.md and on the tldraw map.

Build the site first (cd frontend && npm run build), then from the repo root:
    python tools/wrapped-2026/screenshots.py
Server answers are faked, so nobody is signed up and nothing is sent.
"""
import functools, http.server, io, os, threading
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
SITE = str(ROOT / "frontend/out")
OUT = ROOT / "docs/wrapped-2026"
OUT.mkdir(exist_ok=True)


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def translate_path(self, path):
        found = super().translate_path(path)
        return found if os.path.isfile(found) else found.rstrip("/") + ".html"


server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=SITE))
threading.Thread(target=server.serve_forever, daemon=True).start()
BASE = f"http://127.0.0.1:{server.server_port}"
CORS = {"access-control-allow-origin": "*", "access-control-allow-headers": "*"}
PERSON = {"ok": True, "username": "semihmutsuz", "film_count": 166, "capped": False}


def route(r):
    url = r.request.url
    if url.startswith((BASE, "data:", "blob:")):
        return r.continue_()
    if r.request.method == "OPTIONS":
        return r.fulfill(status=204, headers=CORS)
    if "year-teaser" in url:
        return r.fulfill(json={**PERSON, "year": 2026, "source": "rss"}, headers=CORS)
    if "api/waitlist" in url:
        return r.fulfill(json={**PERSON, "on_list": True, "already_joined": False, "position": 143}, headers=CORS)
    if r.request.resource_type == "image":  # posters from other sites: plain grey stand-ins
        return r.fulfill(body='<svg xmlns="http://www.w3.org/2000/svg" width="2" height="3"><rect width="2" height="3" fill="#39424c"/></svg>', content_type="image/svg+xml")
    if "year" in url and "/api/" in url:
        saved = ROOT / "backend/data/year_wrapped/2026/semihmutsuz.json"
        return r.fulfill(body=saved.read_bytes(), content_type="application/json", headers=CORS)
    if "127.0.0.1:8123" in url or "onrender.com" in url:
        return r.fulfill(json={"status": "healthy", "ok": True}, headers=CORS)
    return r.abort()


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get("CHROME"), args=["--no-sandbox"])
    page = browser.new_context(viewport={"width": 390, "height": 844}, locale="en-US").new_page()
    page.route("**/*", route)

    def shot(name, wait=1800, target=None):
        page.wait_for_timeout(wait)
        raw = target.screenshot() if target else page.screenshot()
        image = Image.open(io.BytesIO(raw)).convert("RGB")
        image.crop((0, 0, 390, 844)).save(OUT / f"{name}.jpg", quality=84)

    # Join
    page.goto(BASE + "/join"); page.fill("#join-username", "semihmutsuz"); shot("join-1-username")
    page.click("form button[type=submit]"); page.wait_for_selector("#join-email"); shot("join-2-email")
    page.fill("#join-email", "fan@example.com"); page.check(".mwj-check"); page.click("form button[type=submit]")
    page.wait_for_selector(".mwj-ticket"); shot("join-3-ticket")
    page.click("section .mwj-button"); page.wait_for_selector("#invite-link")
    page.evaluate("document.querySelector('#invite-link').value='movieswrapped.com/join'"); shot("join-4-invite", 600)
    page.goto(BASE + "/es"); shot("landing-es")

    # Emails
    page.goto(BASE + "/lab/2026/emails/index.html")
    for label, name in (("Waitlist", "email-1-waitlist"), ("Dec 31 wrap", "email-2-wrap"), ("Unsubscribe", "email-3-unsubscribe")):
        page.get_by_role("button", name=label, exact=True).click(); shot(name, 500, page.locator("#m"))

    # Wrapped: every screen in its most telling state
    page.goto(BASE + "/lab/2026/wrapped/index.html"); page.evaluate("__mw.lang('en')"); shot("wrapped-00-start")
    ids = page.evaluate("__mw.ID")
    page.evaluate("__mw.show('story')")
    answers = {"count": {"gd": 1}, "dec": {"d": 1}, "who": {"who": 1}, "crown": {"win": 1}, "paper": {"p": 1}}
    for number, screen in enumerate(ids):
        page.evaluate("([a, n]) => { Object.assign(__mw.A(), a); __mw.go(n); }", [answers.get(screen, {}), number])
        shot(f"wrapped-{number + 1:02d}-{screen}", 2600)
    page.evaluate("__mw.show('share')"); shot("wrapped-15-share", 2500)
    page.evaluate("__mw.show('dash')"); shot("wrapped-16-dashboard")

    # Pages still in the old look
    for path, name in (("/year?u=semihmutsuz", "old-year"), ("/privacy", "old-privacy"), ("/upload", "old-upload")):
        page.goto(BASE + path); shot(name, 3000)
    browser.close()
