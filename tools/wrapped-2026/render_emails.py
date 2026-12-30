"""Rebuild frontend/public/lab/2026/emails/index.html from the real templates in mailer.py.

Run from the repo root with the backend's Python environment:
    python tools/wrapped-2026/render_emails.py
Sends nothing. Uses the saved @semihmutsuz year as sample data.
"""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "backend"))
from app.services import mailer as m
W=json.load(open(ROOT / 'backend/data/year_wrapped/2026/semihmutsuz.json', encoding='utf-8'))
E={}
for l in('en','tr','es','pt-br','id','zh-tw'):
    c=m.build_confirmation('semihmutsuz',l,166,False,'#');w=m.build_wrap('semihmutsuz',l,W,'#');e=m.build_wrap('semihmutsuz',l,{'stats':{'entry_count':0}},'#')
    E[l]={'join':[c['subject'],c['html'],c['text']],'wrap':[w['subject'],w['html'],w['text']],'empty':[e['subject'],e['html'],e['text']],'ask':['',m.build_leave_page(l,'ask','semihmutsuz','#'),''],'done':['',m.build_leave_page(l,'done'),'']}
def body(h):
    m=re.search(r'<body([^>]*)>(.*)</body>',h,re.S)
    attrs,inn=m.group(1),m.group(2)
    st=re.search(r'style="([^"]*)"',attrs).group(1)
    cls=re.search(r'class="([^"]*)"',attrs)
    klass=f' class="{cls.group(1)}"' if cls else ''
    return f'<div{klass} style="{st}">{inn}</div>'
for l in E:
    for k in E[l]:E[l][k][1]=body(E[l][k][1])
data=json.dumps(E,ensure_ascii=False).replace('</','<\\/')
U='unicode-range:U+100-2BA,U+1E00-1EFF,U+20A0-20C0'
F=''.join("@font-face{font-family:Figtree;font-weight:300 900;font-style:%s;src:url(../wrapped/figtree-%s-wght-%s.woff2);%s}"%(s,x,s,u) for s in('normal','italic') for x,u in(('latin',''),('latin-ext',U)))
(ROOT / 'frontend/public/lab/2026/emails/index.html').open('w', encoding='utf-8').write('''<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>MoviesWrapped emails</title>
<meta name="robots" content="noindex"><link rel="icon" href="/icon.svg" type="image/svg+xml">
<style>'''+F+'''*{box-sizing:border-box}[hidden]{display:none!important}body{margin:0;background:#14181c;color:#fff;font-family:Figtree,sans-serif;min-height:100vh}
header{position:sticky;top:0;z-index:2;display:flex;flex-wrap:wrap;gap:10px 22px;align-items:center;justify-content:center;padding:12px 16px;background:#14181c}
[role=group]{display:flex;flex-wrap:wrap;gap:4px}button{font:700 15px Figtree,sans-serif;color:#fff;background:none;border:0;border-radius:99px;min-height:44px;padding:0 15px;cursor:pointer}button:hover{background:rgba(255,255,255,.1)}button[aria-pressed=true]{background:#00e054;color:#14181c}button:focus-visible{outline:3px solid #fff;outline-offset:2px}
main{max-width:800px;margin:0 auto;padding:8px 0 60px}#su{margin:10px 16px 16px;text-align:center;font-size:17px;min-height:24px}#su b{font-weight:800}
#m{margin:0 auto;overflow:clip;background:#14181c;max-width:100%}#m.p{width:390px;border-radius:28px}#m.d{width:760px;border-radius:14px}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:500 15px/1.550 Figtree,sans-serif;padding:26px 24px;margin:0}
@media(max-width:800px){#w{display:none}#m.p,#m.d{width:100%;border-radius:0}header{position:static}}</style></head><body>
<header><div role="group" aria-label="Email" id="k"></div><div role="group" aria-label="Language" id="l"></div><div role="group" aria-label="Width" id="w"></div></header>
<main><p id="su"></p><div id="m" class="p"></div></main>
<script id="data" type="application/json">'''+data+'''</script><script>
const E=JSON.parse(document.getElementById('data').textContent),$=(i)=>document.getElementById(i);let st={k:'join',l:'en',w:'p'};
const O={k:[['join','Waitlist'],['wrap','Jan 1 wrap'],['empty','No films'],['ask','Unsubscribe'],['done','Unsubscribed']],l:[['en','English'],['tr','Türkçe'],['es','Español'],['pt-br','Português'],['id','Indonesia'],['zh-tw','繁中']],w:[['p','Phone'],['d','Desktop'],['t','Plain text']]};
const root=$('m').attachShadow({mode:'open'});root.addEventListener('click',(e)=>e.preventDefault());root.addEventListener('submit',(e)=>e.preventDefault());
function draw(){for(const g in O){$(g).innerHTML='';for(const [v,t] of O[g]){const b=document.createElement('button');b.type='button';b.textContent=t;b.setAttribute('aria-pressed',st[g]===v);b.onclick=()=>{st[g]=v;draw();$(g).querySelector('[aria-pressed=true]').focus({preventScroll:true})};$(g).append(b)}}
const [s,h,x]=E[st.l][st.k];$('su').innerHTML='';if(s){const b=document.createElement('b');b.textContent=s;$('su').append('Subject: ',b)}else $('su').textContent='Web page opened from the unsubscribe link';
$('m').className=st.w==='d'?'d':'p';if(st.w==='t'){root.innerHTML='<style>pre{white-space:pre-wrap;overflow-wrap:anywhere;font:500 15px/1.550 Figtree,sans-serif;padding:26px 24px;margin:0;color:#e8eef2}</style><pre></pre>';root.querySelector('pre').textContent=x||'Web page, so there is no plain text version.'}else root.innerHTML=h;window.claude?.hot?.snapshot?.(()=>st)}
draw();window.claude?.hot?.ready?.((d)=>{if(d?.k){st=d;draw()}});
</script></body></html>''')
