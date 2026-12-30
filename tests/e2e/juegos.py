# Todos los mini juegos en host, TV y celular: quién ve el reto, puntos, regenerar, cantidad, desbordes. Capturas en shots/juegos/.
import os,sys
from playwright.sync_api import sync_playwright
OUT='tests/e2e/shots/juegos/'; os.makedirs(OUT,exist_ok=True); U='http://localhost:8080/'
src=open('tests/e2e/pantallas.py',encoding='utf-8').read(); CHECK=src.split('CHECK="""')[1].split('"""')[0]
INIT="window.TOL_FIREBASE={databaseURL:'http://127.0.0.1:5000?ns=test'}"; errs=[]; bad=[]
with sync_playwright() as pw:
    b=pw.chromium.launch(channel=os.environ.get('CANAL'))
    def page(u,w,hh):
        p=b.new_context(viewport={'width':w,'height':hh}).new_page(); p.add_init_script(INIT); p.set_default_timeout(8000); p.on('pageerror',lambda e:errs.append(str(e))); p.on('console',lambda m:m.type=='error' and errs.append(m.text)); p.on('dialog',lambda d:d.accept()); p.goto(u); return p
    h=page(U,1440,900); h.wait_for_selector('.st:has-text("En línea")'); h.click('text=Abrir la sala'); code=h.inner_text('.lobby .code'); tv=page(U+f'?mode=tv&room={code}',1280,720)
    ph={}
    for n,t in (('Ana',0),('Leo',0),('Beto',1)):
        p=page(U+f'?mode=player&room={code}',390,844); p.click(f'.tpick >> nth={t}'); p.fill('[name=n]',n); p.click('text=Entrar a la batalla'); p.wait_for_selector('.foes'); ph[n]=p
    def shot(tag):
        for n,p in (('host',h),('tv',tv),('ana',ph['Ana'])):
            for w,hh in (((1440,900),(1280,720),(390,844)) if n!='ana' else ((390,844),)):
                p.set_viewport_size({'width':w,'height':hh}); p.wait_for_timeout(60); r=p.evaluate(CHECK)
                if r: bad.append((tag,n,w,r))
                if w!=1440: p.screenshot(path=f'{OUT}{tag}-{n}-{w}.jpg',type='jpeg',quality=65)
        h.set_viewport_size({'width':1440,'height':900}); tv.set_viewport_size({'width':1280,'height':720})
    h.click('text=Empezar partida'); h.click('[data-act=giros]'); assert h.inner_text('[data-submit=gen] .btn.big').strip()=='Usar 1 de reserva'
    def gen(k): h.wait_for_selector('[data-change=gtype]'); h.select_option('[data-change=gtype]',k); h.click('[data-submit=gen] .btn.big'); h.click('text=Revelar pregunta')
    pts=0
    for k in ('susurro','mime','tabu','tararea','imita','dibujo','tres','sino'):
        gen(k); h.click('[data-act=mgWho][data-ti="0"] >> nth=0'); h.click('.leaf .pl:has-text("Ana")'); tv.wait_for_selector('.first:has-text("Ana")')
        if k=='mime': shot('mime-antes')
        h.click('[data-act=mgStart]'); tv.wait_for_selector('.count'); reto=h.evaluate("document.querySelector('.leaf .ans').firstChild.textContent"); a=ph['Ana']; a.wait_for_selector('.wait.win .count')
        sees=[reto in p.inner_text('body') for p in (a,ph['Leo'],ph['Beto'],tv)]; want={'tres':[0,0,0,1],'sino':[0,0,0,0]}.get(k,[1,0,0,0]); assert sees==[bool(x) for x in want],(k,reto,sees); shot(k)
        h.click('[data-act=mgNext][data-ok]'); h.click('[data-act=mgNext]:not([data-ok])'); h.click('[data-act=mgEnd]'); pts+=1; h.wait_for_selector(f'#side .banner .pt >> nth=0'); tv.wait_for_selector('.ans'); assert h.inner_text('#side .banner .pt >> nth=0')==str(pts),k
        # cruzar 5 puntos da carta: cerrar avisos en el celular
        for p in ph.values():
            while p.locator('.modal >> text=Entendido').count(): p.click('.modal >> text=Entendido'); p.wait_for_timeout(80)
        print('OK',k,'|',reto)
    shot('fin-turno')
    for k in ('emojis','letra','duelo'):
        gen(k); tv.wait_for_selector('.tv .leaf:not(.only)'); shot(k); old=h.inner_text('.leaf .q'); h.click('[data-act=regen]'); h.click('text=Revelar pregunta'); assert h.inner_text('.leaf .q')!=old,k
        h.click('text=Habilitar timbre'); ph['Beto'].click('.dome'); h.click('text=Correcta >> nth=0'); h.wait_for_selector('.leaf .ans')
        for p in ph.values():
            while p.locator('.modal >> text=Entendido').count(): p.click('.modal >> text=Entendido'); p.wait_for_timeout(80)
        print('OK',k,'y regenerar |',old)
    h.click('[data-act=gn][data-n="3"]'); h.select_option('[data-change=gtype]','random'); h.click('[data-submit=gen] .btn.big'); h.wait_for_selector('text=Regenerar las 2 que faltan'); h.click('[data-act=regenRest]'); h.wait_for_selector('text=Regenerar las 2 que faltan'); print('OK cantidad 3 y regenerar las que faltan'); b.close()
for x in bad: print('MAL',*x)
print('errores:',errs); sys.exit(bool(bad or errs))
