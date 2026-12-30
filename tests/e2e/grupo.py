# Mini juegos de grupo con cuatro celulares. Capturas en shots/grupo/.
import os,sys
from playwright.sync_api import sync_playwright
OUT='tests/e2e/shots/grupo/'; os.makedirs(OUT,exist_ok=True); U='http://localhost:8080/'
CHECK=open('tests/e2e/pantallas.py',encoding='utf-8').read().split('CHECK="""')[1].split('"""')[0]
INIT="window.TOL_FIREBASE={databaseURL:'http://127.0.0.1:5000?ns=test'}"; errs=[]; bad=[]
with sync_playwright() as pw:
    b=pw.chromium.launch(channel=os.environ.get('CANAL'))
    def page(u,w,hh):
        p=b.new_context(viewport={'width':w,'height':hh}).new_page(); p.add_init_script(INIT); p.set_default_timeout(8000); p.on('pageerror',lambda e:errs.append(str(e))); p.on('console',lambda m:m.type=='error' and errs.append(m.text)); p.on('dialog',lambda d:d.accept()); p.goto(u); return p
    h=page(U,1440,900); h.wait_for_selector('.st:has-text("En línea")'); h.click('text=Abrir la sala'); code=h.inner_text('.lobby .code'); tv=page(U+f'?mode=tv&room={code}',1280,720); ph={}
    for n,t in (('Ana',0),('Leo',0),('Beto',1),('Lu',1)):
        p=page(U+f'?mode=player&room={code}',390,844); p.click(f'.tpick >> nth={t}'); p.fill('[name=n]',n); p.click('text=Entrar a la batalla'); p.wait_for_selector('.foes'); ph[n]=p
    def shot(tag,**v):
        for n,p in v.items():
            for w,hh in (((1440,900),(390,844)) if n=='host' else ((1280,720),) if n=='tv' else ((390,844),)):
                p.set_viewport_size({'width':w,'height':hh}); p.wait_for_timeout(300); r=p.evaluate(CHECK)
                if r: bad.append((tag,n,w,r))
                p.screenshot(path=f'{OUT}{tag}-{n}-{w}.jpg',type='jpeg',quality=70)
            if n=='host': p.set_viewport_size({'width':1440,'height':900})
    def pts(): return [int(x) for x in h.locator('#side .banner .pt').all_inner_texts()]
    def gen(k): h.wait_for_selector('[data-change=gtype]'); h.select_option('[data-change=gtype]',k); h.click('[data-submit=gen] .btn.big'); h.click('text=Revelar pregunta')
    def cierra(): h.click('[data-op=cierra]'); h.wait_for_selector('.leaf >> text=Cerrar ronda'); tv.wait_for_selector('.goal',state='detached')
    h.click('text=Empezar partida'); h.click('[data-act=giros]')
    gen('probable'); [ph[n].click('.wait .pl:has-text("Lu")') for n in ('Ana','Beto','Lu')]; ph['Leo'].click('.wait .pl:has-text("Ana")'); h.wait_for_selector('text=4 de 4 votos'); shot('probable',tv=tv,cel=ph['Ana'],host=h); cierra(); assert pts()==[1,2],pts(); shot('probable-fin',tv=tv); print('OK probable')
    # el número va con la tela: mismo reloj, se mueve, y un repintado no reinicia el vaivén
    T="()=>[...document.querySelectorAll('.banner')].map(b=>b.getAnimations({subtree:true}).filter(a=>/^(tela|num)-/.test(a.animationName)).map(a=>a.currentTime+Math.max(0,-a.effect.getTiming().delay)))"
    r=tv.evaluate(T); assert len(r)==2 and all(len(x)==2 and abs(x[0]-x[1])<1 for x in r),r
    fase="()=>{const a=document.querySelector('.tv .banner').getAnimations({subtree:true}).find(a=>/^num-/.test(a.animationName));return a.effect.getComputedTiming().progress*3240-performance.now()%3240}"
    f0=tv.evaluate(fase); h.click('[data-act=adj][data-n="1"] >> nth=0'); tv.wait_for_function("document.querySelector('.tv .banner .pt').textContent=='2'"); f1=tv.evaluate(fase); h.click('[data-act=adj][data-n="-1"] >> nth=0'); d=abs(f0-f1)%3240; assert min(d,3240-d)<70,(f0,f1)
    P="ms=>{for(const a of document.getAnimations())if(/^(tela|num)-/.test(a.animationName)){a.pause();a.currentTime=ms-a.effect.getTiming().delay*-1+3240*1000}}"
    m=set(); tv.wait_for_selector('.goal',state='detached'); tv.wait_for_function("document.querySelector('.tv .banner .pt').textContent=='1'")
    for i in range(6): tv.evaluate(P,i*540+5); m.add(tv.evaluate("getComputedStyle(document.querySelector('.tv .banner .pt')).transform")); tv.screenshot(path=f'{OUT}tela{i}.png',clip={'x':0,'y':0,'width':250,'height':200})
    tv.evaluate("for(const a of document.getAnimations())if(/^(tela|num)-/.test(a.animationName))a.play()"); assert len(m)>3,m; print('OK número pegado a la tela')
    gen('verdades'); h.click('.leaf [data-op=quien][data-ti="0"]'); h.click('.leaf .pl:has-text("Ana")'); a=ph['Ana']; [a.fill(f'[data-k=b{i}]',x) for i,x in enumerate(('Dormí en un aeropuerto','Nadé con tiburones','Perdí un vuelo por comer'))]; a.click('[data-act=miente] >> nth=1'); assert a.input_value('[data-k=b2]')=='Perdí un vuelo por comer'; shot('verdades-escribe',cel=a); a.click('.wait >> text=Enviar'); ph['Beto'].click('.wait [data-act=vota] >> nth=0'); ph['Lu'].click('.wait [data-act=vota] >> nth=1'); h.wait_for_selector('text=2 votos de los rivales'); shot('verdades',tv=tv,cel=ph['Beto'],host=h); cierra(); assert pts()==[2,2],pts(); shot('verdades-fin',tv=tv); print('OK verdades')
    gen('telepatia'); W={'Ana':('Sol','arena','toalla'),'Leo':('toallas','sol','gafas'),'Beto':('agua','silla','radio'),'Lu':('sombrilla','pelota','mar')}
    for n,w in W.items(): [ph[n].fill(f'[data-k=b{i}]',x) for i,x in enumerate(w)]; ph[n].click('.wait >> text=Enviar')
    h.wait_for_function("(document.querySelector('.leaf').textContent.match(/✓/g)||[]).length==4"); assert 'toalla' not in tv.inner_text('body').lower(); shot('telepatia',tv=tv,cel=ph['Lu'],host=h); cierra(); assert pts()==[4,2],pts(); shot('telepatia-fin',tv=tv,host=h); print('OK telepatía')
    gen('cien'); h.click('.leaf [data-op=quien][data-ti="1"]'); top=h.evaluate("document.querySelector('.tab100 .btn').firstChild.textContent.trim()"); assert top not in tv.inner_text('body'); h.click('.tab100 .btn >> nth=0'); tv.wait_for_selector(f'.hit100:has-text("{top}")'); tv.wait_for_timeout(600); tv.screenshot(path=OUT+'cien-acierto.jpg',type='jpeg'); tv.wait_for_selector(f'.cien .right:has-text("{top}")'); tv.wait_for_selector('.hit100',state='detached'); [h.click('[data-op=no]') for _ in range(2)]; tv.wait_for_selector('.hit100.no'); tv.wait_for_selector('.hit100',state='detached'); assert tv.evaluate("(()=>{const r=document.createRange();r.selectNodeContents(document.querySelector('.cien .right>b'));return r.getClientRects().length})()")==1,'el número se parte'; shot('cien',tv=tv,cel=ph['Beto'],host=h); h.click('[data-op=no]'); tv.wait_for_selector('text=¡Roba Los Dragones!'); h.click('.tab100 .btn >> nth=1'); h.wait_for_selector('.leaf >> text=Cerrar ronda'); tv.wait_for_selector('.goal'); tv.wait_for_selector('.goal',state='detached'); assert pts()==[6,2],pts(); shot('cien-fin',tv=tv); print('OK 100 personas')
    if h.locator('.prop').count(): h.click('.prop >> text=Descartar')
    gen('bomba'); h.click('[data-op=inicia]'); tv.wait_for_selector('.bomba.viva')
    for _ in range(3):
        q=tv.inner_text('.leaf .q >> nth=1').replace('La tiene ','').strip(); ph[q].wait_for_timeout(700); ph[q].click('text=¡Pasar la bomba!'); tv.wait_for_function("t=>!document.querySelectorAll('.leaf .q')[1].textContent.includes(t)",arg=q)
    q=tv.inner_text('.leaf .q >> nth=1').replace('La tiene ','').strip(); shot('bomba',tv=tv,cel=ph[q],host=h); antes=pts()
    h.evaluate("()=>{const d=Date.now; Date.now=()=>d()+60000; setTimeout(()=>{Date.now=d},1500)}"); tv.wait_for_selector('.over:has-text("Boom")'); tv.wait_for_timeout(300); tv.screenshot(path=OUT+'boom.jpg',type='jpeg'); h.wait_for_selector('.leaf >> text=Cerrar ronda'); assert sum(pts())==sum(antes)-2,(antes,pts()); print('OK bomba')
    # TV abierta con versión vieja: se actualiza sola
    c=b.new_context(); v2=c.new_page(); v2.add_init_script(INIT); n=[]; import re as rx
    def vieja(r):
        n.append(1); x=r.fetch(); t=x.text(); r.fulfill(response=x,body=rx.sub(r"VER = '[^']*'","VER = '2000-01-01.1'",t) if len(n)==1 else t)
    c.route(rx.compile(r'/js/engine\.js'),vieja); v2.goto(U+f'?mode=tv&room={code}'); al_dia=False
    for _ in range(40): # wait_for_function no espera promesas
        v2.wait_for_timeout(250)
        try: al_dia=v2.evaluate("async()=>!!sessionStorage.tol_ver&&(await import('./js/engine.js')).VER>'2001'&&!!document.querySelector('.tv')")
        except Exception: pass # justo recargando
        if al_dia: break
    assert al_dia and len(n) in (2,3),n; c.close(); print('OK TV se actualiza sola')
    # caché con archivos de dos versiones: el juego se repara solo
    for f,quita in (('ui','alDia'),('engine','VER')):
        c=b.new_context(); v3=c.new_page(); v3.add_init_script(INIT); m3=[]
        def mezcla(r):
            m3.append(1); x=r.fetch(); r.fulfill(response=x,body=x.text().replace('export function '+quita,'function '+quita).replace('export const '+quita,'const '+quita) if len(m3)==1 else x.text())
        c.route(rx.compile(rf'/js/{f}\.js'),mezcla); v3.goto(U+f'?mode=tv&room={code}'); v3.wait_for_selector('.tv',timeout=12000); assert len(m3)>1; c.close()
    print('OK caché mezclada se repara')
    # imagen: la foto ya está cargada cuando sale la pregunta, en host y TV
    for _ in range(2):
        gen('image'); tv.wait_for_selector('.leaf img.pic'); ok="(async()=>{const i=document.querySelector('.leaf img.pic');await i.decode();return i.naturalWidth})()"; assert h.evaluate(ok)>200 and tv.evaluate(ok)>200; shot('imagen',tv=tv); h.click('[data-act=next]')
    print('OK imagen')
    # dos erradas del mismo equipo: rescate con aprobación del host
    for k in range(2):
        h.wait_for_selector('[data-change=gtype]'); h.select_option('[data-change=gtype]','open'); h.click('[data-submit=gen] .btn.big'); h.click('text=Revelar pregunta'); h.click('text=Habilitar timbre'); ph['Beto'].click('.dome'); h.click('[data-act=mark]:not([data-ok])'); h.wait_for_timeout(200)
        if k==0: assert not h.locator('.prop:has-text("Rescate")').count(); h.click('[data-act=next]')
    h.wait_for_selector('.prop:has-text("Rescate para Los Fénix")'); assert 'Rescate' not in tv.inner_text('body'); shot('rescate',host=h); h.click('.prop:has-text("Rescate") >> text=Aprobar'); h.click('[data-act=next]'); tv.wait_for_selector('text=Rescate para Los Fénix'); shot('rescate',tv=tv); h.click('text=Revelar pregunta'); h.wait_for_selector('[data-act=mgStart]'); assert h.locator('[data-act=mgWho][data-ti="1"][aria-pressed=true]').count(); print('OK rescate'); b.close()
for x in bad: print('MAL',*x)
print('errores:',errs); sys.exit(bool(bad or errs))
