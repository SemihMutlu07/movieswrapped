"""Play the wrapped demo from cover to end and save a contact sheet of every screen.

    pip install playwright pillow && playwright install chromium
    python tools/wrapped-2026/playthrough.py en 844
    python tools/wrapped-2026/playthrough.py tr 667
Fails if a screen is out of order; prints ERR for page errors.
"""
import sys,http.server,threading,functools
from playwright.sync_api import sync_playwright
from PIL import Image
from pathlib import Path
import os,tempfile
SITE=str(Path(__file__).resolve().parents[2]/'frontend/public/lab/2026/wrapped');TMP=tempfile.mkdtemp()
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a):pass
sv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Q,directory=SITE));threading.Thread(target=sv.serve_forever,daemon=True).start()
L,HH=sys.argv[1],int(sys.argv[2])
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CHROME'),args=['--no-sandbox']);g=b.new_context(viewport={'width':390,'height':HH},has_touch=True).new_page();g.on('pageerror',lambda e:print('ERR',e))
    g.goto(f'http://127.0.0.1:{sv.server_port}/');g.evaluate(f"__mw.lang('{L}')");n=[]
    def sh(x,w=1700):
        g.wait_for_timeout(w);g.screenshot(path=f'{TMP}/{x}.png');n.append(x)
        o=g.evaluate("""()=>{const r=document.querySelector('#ph').getBoundingClientRect(),out=[];for(const e of document.querySelectorAll('.s h2,.s h3,.s p,.s .row,.s button,.s .bl,.s .qt')){const q=e.getBoundingClientRect();if(e.textContent.trim()&&q.width&&(q.right>r.right+3||q.bottom>r.bottom+3))out.push('OUT '+e.textContent.slice(0,25))}
        const k=[...document.querySelectorAll('.s>*')].filter(e=>getComputedStyle(e).position!=='absolute'&&e.textContent.trim()).map(e=>[e.getBoundingClientRect(),e.textContent.slice(0,20)]);for(let j=1;j<k.length;j++)if(k[j][0].top<k[j-1][0].bottom-14)out.push('LAP '+k[j-1][1]+'/'+k[j][1]);return out}""")
        if o:print(x,o)
    T=lambda:(g.touchscreen.tap(375,HH-6),g.wait_for_timeout(250))
    at=lambda:g.evaluate("__mw.ID[+document.querySelectorAll('#bars b').length-[...document.querySelectorAll('#bars b')].filter(e=>e.style.width==='0%').length-1]")
    g.tap('.cta');g.wait_for_selector('#story:not([hidden])',timeout=9000);sh('cover');T();sh('g1');g.tap('#gb');sh('g2',2300)
    T();assert at()=='club';sh('c1');g.tap('#club');sh('c2');T();assert at()=='month';g.evaluate("(()=>{const e=document.querySelector('.mb input');e.value=1;e.dispatchEvent(new Event('input'))})()");sh('mo');T();sh('w');T();assert at()=='time';sh('t1');g.evaluate("(()=>{const e=document.querySelector('.rng input');e.value=1;e.dispatchEvent(new Event('input'))})()");sh('t2');T();g.tap('[data-d="1"]');sh('d')
    T();
    for k in range(3):
        sh(f'q{k}');g.tap('[data-a="1"]');g.wait_for_timeout(300);T()
    assert at()=='only';sh('o');T();g.tap('[data-o="1"]');sh('a');T();assert at()=='rev'
    for k in range(4):g.tap(f'[data-r="{k}"]');sh(f'r{k}')
    T();g.tap('[data-f="1"]');sh('v');T();sh('p0');T();sh('p1',2200);T();assert at()=='end';sh('e')
    W=8;o=Image.new('RGB',(W*400,((len(n)+W-1)//W)*(HH+16)),'#777')
    for k,x in enumerate(n):o.paste(Image.open(f'{TMP}/{x}.png'),((k%W)*400,(k//W)*(HH+16)))
    o.resize((1840,round(o.height*1840/o.width))).save(f'wrapped-{L}.png');b.close()
