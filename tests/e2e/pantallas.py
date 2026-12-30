# Host, TV y celular a 1440, 1280x720 y 390: sin desborde, sin texto cortado, sin errores de consola. Capturas en shots/pant/.
import os,sys
from playwright.sync_api import sync_playwright
OUT='tests/e2e/shots/pant/'; os.makedirs(OUT,exist_ok=True); U='http://localhost:8080/'
INIT="window.TOL_FIREBASE={databaseURL:'http://127.0.0.1:5000?ns=test'}"
SIZES=[(1440,900),(1280,720),(390,844)]; errs=[]; bad=[]; views=[]
CHECK="""()=>{const o=[],W=innerWidth; if(document.documentElement.scrollWidth>W+1)o.push('desborde '+document.documentElement.scrollWidth);
for(const e of document.querySelectorAll('button,h1,h2,h3,p,li,label,input,select,.pt,.code,.qr')){const r=e.getBoundingClientRect(),s=getComputedStyle(e);if(!r.width||s.visibility=='hidden'||e.closest('[role=tooltip]')||e.closest('.top'))continue;
if(r.right>W+1||r.left<-1)o.push('fuera '+e.tagName+' '+(e.textContent||'').trim().slice(0,30));if(!/INPUT|SELECT/.test(e.tagName)&&e.scrollWidth>e.clientWidth+2&&e.clientWidth&&s.display!='inline'&&!e.classList.contains('dome'))o.push('cortado '+e.tagName+' '+e.textContent.trim().slice(0,30))}
for(const c of document.querySelectorAll('.card')){const f=c.querySelector('footer')||c.querySelector('p'),a=c.getBoundingClientRect(),b=f.getBoundingClientRect();if(b.bottom>a.bottom)o.push('texto fuera de carta')}
const t=document.querySelector('.top');if(t&&t.scrollWidth>t.clientWidth+1)o.push('barra '+t.scrollWidth);
if(document.body.dataset.mode=='tv'&&W>800)for(const e of document.querySelectorAll('.tv .leaf,.tv .foot,.tv .first,.tv .tm,.tvlobby>*,.podium,.over>*')){const r=e.getBoundingClientRect();if(r.bottom>innerHeight+1||r.top<-1)o.push('fuera de alto '+e.className)}return [...new Set(o)]}"""
def page(b,url,w,h):
    c=b.new_context(viewport={'width':w,'height':h},reduced_motion='reduce' if os.environ.get('QUIETO') else 'no-preference'); c.add_init_script(INIT); p=c.new_page(); p.set_default_timeout(8000)
    p.on('pageerror',lambda e:errs.append(str(e))); p.on('console',lambda m: m.type=='error' and errs.append(m.text)); p.on('requestfailed',lambda r:errs.append('no cargó '+r.url)); p.on('dialog',lambda d:d.accept()); p.goto(url); return p
def shot(tag,only=None):
    for n,p in views:
        if only and n not in only: continue
        for w,hh in SIZES:
            p.set_viewport_size({'width':w,'height':hh}); p.wait_for_timeout(100); r=p.evaluate(CHECK)
            if r: bad.append((tag,n,w,r))
            p.screenshot(path=f'{OUT}{tag}-{n}-{w}.jpg',type='jpeg',quality=70)
        if n=='host': p.set_viewport_size({'width':1440,'height':900})
def recorrido(b):
    h=page(b,U,1440,900); views.append(('host',h)); h.wait_for_selector('.st:has-text("En línea")')
    for i,n in enumerate(('Caballeros del Alba Gr','Magos de la Torre Alta')): h.fill(f'[data-k=tn{i}]',n)
    shot('setup'); 
    for _ in range(2): h.click('[aria-label="Más Equipos"]')
    h.click('text=Abrir la sala'); code=h.inner_text('.lobby .code')
    tv=page(b,U+f'?mode=tv&room={code}',1280,720); c=page(b,U+f'?mode=player&room={code}',390,844); views.extend([('tv',tv),('cel',c)])
    c.wait_for_selector('.tpick'); shot('sala'); c.click('.tpick >> nth=0'); c.fill('[name=n]','Maximiliano Alejandr'); shot('nombre',['cel']); c.click('text=Entrar a la batalla'); c.wait_for_selector('.foes')
    h.click('text=Empezar partida'); h.select_option('[data-change=gtype]','quiz'); h.click('[data-act=giros]'); h.click('[data-act=gn][data-n="5"]'); h.click('text=Usar 5 de reserva'); h.wait_for_selector('text=Revelar pregunta'); shot('categoria',['host','tv']); h.click('text=Revelar pregunta'); tv.wait_for_selector('.tv .leaf:not(.only)')
    def give(card): h.click('[aria-label="Dar carta a Maximiliano Alejandr"] >> visible=true'); h.click(f'.modal .mini:has-text("{card}")'); c.wait_for_selector('.modal:has-text("Carta nueva")'); c.wait_for_timeout(950)
    give('Doble Individual'); shot('carta',['host','cel']); c.click('text=Entendido'); give('Palmada Ritual'); c.click('text=Entendido'); c.click('.hand .mini:has-text("Palmada")'); c.click('.modal >> text=Usar carta'); c.wait_for_selector('text=¿A quién'); shot('objetivo',['host','cel'])
    c.click('.modal .pl[data-act=hit]:not([data-id]) >> nth=0'); c.wait_for_selector('text=Lanzar D20'); tv.set_viewport_size({'width':1280,'height':720}); c.click('text=Lanzar D20'); tv.wait_for_timeout(500); tv.screenshot(path=OUT+'girando.jpg',type='jpeg'); tv.wait_for_selector('.dice-msg.on:has-text("dura")'); tv.wait_for_timeout(700); shot('dado'); h.click('.modal >> text=Cerrar'); shot('evento',['tv'])
    h.click('text=Habilitar timbre'); c.wait_for_selector('.dome'); shot('timbre'); c.click('.dome'); h.wait_for_selector('.first'); shot('palabra'); tv.set_viewport_size({'width':1280,'height':720}); h.click('.first >> text=Correcta >> nth=0'); tv.wait_for_selector('.goal'); tv.wait_for_timeout(600); tv.screenshot(path=OUT+'gol.jpg',type='jpeg'); tv.wait_for_selector('.goal',state='detached'); shot('respuesta',['host','tv'])
    h.click('[aria-label=Ajustes]'); shot('ajustes',['host']); h.click('.modal >> text=Problemas'); h.click('.deck summary >> nth=0'); shot('editor',['host']); h.click('[aria-label=Cerrar]'); h.click('[aria-label^=Registro]'); h.wait_for_selector('.modal >> text=Preguntas jugadas'); shot('registro',['host']); h.click('[aria-label=Cerrar]')
    h.click('.top [aria-label=Reiniciar]'); h.click('.modal >> text=Terminar partida'); tv.wait_for_selector('.podium'); shot('final')
with sync_playwright() as pw:
    b=pw.chromium.launch(channel=os.environ.get('CANAL'))
    try: recorrido(b)
    except Exception as e:
        errs.append(str(e)[:400])
        for n,p in views: print('--',n,p.inner_text('body')[:250].replace('\n',' | ')); p.screenshot(path=f'{OUT}fallo-{n}.png')
    b.close()
for x in bad: print('MAL',*x)
print('errores:',errs); sys.exit(bool(bad or errs))
