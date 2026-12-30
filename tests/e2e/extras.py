# Precio, misiones, cartas secretas, estadísticas, categorías propias y aviso de carga. Capturas en shots/extras/.
import os,sys
from playwright.sync_api import sync_playwright
OUT='tests/e2e/shots/extras/'; os.makedirs(OUT,exist_ok=True); U='http://localhost:8080/'
CHECK=open('tests/e2e/pantallas.py',encoding='utf-8').read().split('CHECK="""')[1].split('"""')[0]
INIT="window.TOL_FIREBASE={databaseURL:'http://127.0.0.1:5000?ns=test'}"; errs=[]; bad=[]
with sync_playwright() as pw:
    b=pw.chromium.launch(channel=os.environ.get('CANAL'))
    def page(u,w,hh):
        p=b.new_context(viewport={'width':w,'height':hh}).new_page(); p.add_init_script(INIT); p.set_default_timeout(8000); p.on('pageerror',lambda e:errs.append(str(e))); p.on('console',lambda m:m.type=='error' and errs.append(m.text)); p.on('dialog',lambda d:d.accept()); p.goto(u); return p
    h=page(U,1440,900); h.wait_for_selector('.st:has-text("En línea")'); h.click('text=Abrir la sala'); code=h.inner_text('.lobby .code'); tv=page(U+f'?mode=tv&room={code}',1280,720); ph={}
    for n,t in (('Ana',0),('Beto',1)):
        p=page(U+f'?mode=player&room={code}',390,844); p.click(f'.tpick >> nth={t}'); p.fill('[name=n]',n); p.click('text=Entrar a la batalla'); p.wait_for_selector('.foes'); ph[n]=p
    a,z=ph['Ana'],ph['Beto']
    def shot(tag,*v):
        for n,p in v:
            for w,hh in (((1440,900),(390,844)) if n=='host' else ((1280,720),) if n=='tv' else ((390,844),)):
                p.set_viewport_size({'width':w,'height':hh}); p.wait_for_timeout(350); r=p.evaluate(CHECK)
                if r: bad.append((tag,n,w,r))
                p.screenshot(path=f'{OUT}{tag}-{n}-{w}.jpg',type='jpeg',quality=70)
            if n=='host': p.set_viewport_size({'width':1440,'height':900})
    def score(i): return h.inner_text(f'#side .banner .pt >> nth={i}')
    h.click('text=Empezar partida'); h.click('text=Ver todas'); h.wait_for_selector('.modal >> text=Mensajero nocturno'); shot('sorpresas',('host',h)); h.click('[aria-label=Cerrar]'); h.click('[data-act=giros]')
    # categoría propia
    h.fill('[data-k=gcat]','Medellín'); h.click('text=Guardar categoría'); h.wait_for_selector('[data-act=useCat]:has-text("Medellín")'); h.click('[data-act=ownCats]'); h.wait_for_selector('text=Usar solo las mías: sí'); shot('categorias',('host',h)); print('OK categoría propia')
    # el precio es correcto
    h.fill('[data-k=gcat]',''); h.select_option('[data-change=gtype]','precio'); h.click('[data-submit=gen] .btn.big'); h.click('.sec .pl[data-act=select]:has-text("Beto")'); tv.wait_for_selector('.first.camp:has-text("Beto")'); shot('campeones',('host',h),('tv',tv)); h.click('.sec .pl[data-act=select]:has-text("Beto")'); tv.wait_for_selector('.first.camp',state='detached'); h.click('text=Revelar pregunta'); a.fill('[name=v]','10'); h.fill('[data-change=setPrice]','20000'); h.press('[data-change=setPrice]','Tab')
    a.fill('[name=v]','19000'); assert a.input_value('[name=v]')=='$19.000'; a.click('text=Enviar precio'); z.fill('[name=v]','20'); tv.wait_for_selector('text=1 precio recibido'); assert z.input_value('[name=v]')=='$20'; z.fill('[name=v]','21000'); z.click('text=Enviar precio'); h.wait_for_selector('text=2 respuestas'); a.wait_for_selector('text=Cambiar mi precio')
    assert '19.000' not in tv.inner_text('body') and '20.000' not in tv.inner_text('body') and '19.000' not in z.inner_text('body'); shot('precio',('host',h),('tv',tv),('ana',a)); h.click('text=Mostrar precio y ganador'); tv.wait_for_selector('.opts .right:has-text("Ana")'); assert score(0)=='2'; tv.wait_for_selector('.goal',state='detached'); shot('precio-fin',('host',h),('tv',tv)); print('OK precio: gana sin pasarse, nadie ve precios ajenos')
    # TV a gusto del host, y velas
    h.click('.top [aria-label=Ajustes]'); h.click('.modal .tabbar >> text=TV'); assert tv.locator('.join').count() and tv.locator('.velas span').count()==17; h.click('.sw2:has-text("QR")'); tv.wait_for_selector('.join',state='detached'); shot('ajustes-tv',('host',h)); tv.screenshot(path=OUT+'tv-sinqr.png'); h.click('.sw2:has-text("Equipos y puntos")'); tv.wait_for_selector('.tv.sola'); tv.screenshot(path=OUT+'tv-sola.png'); h.click('.sw2:has-text("Equipos y puntos")'); h.click('[aria-label=Cerrar]'); print('OK TV por partes')
    # carta secreta
    h.click('[aria-label="Dar carta a Beto"] >> visible=true'); h.click('.modal .mini:has-text("Ladrón Silencioso")'); z.wait_for_selector('text=Es secreta'); shot('secreta',('beto',z)); z.click('text=Entendido'); z.click('.hand .mini:has-text("Ladrón")'); z.click('.modal >> text=Usar carta'); h.wait_for_function("document.querySelector('#side .banner .pt').textContent=='1'"); tv.wait_for_timeout(400); assert not tv.locator('.over').count() and 'Ladrón' not in tv.inner_text('body')+a.inner_text('body'); assert score(1)=='1'; print('OK carta secreta: roba y la TV calla')
    # trampa: el host la escoge de la lista, Ana la activa, Beto cae
    h.click('[aria-label="Dar carta a Ana"] >> visible=true'); h.select_option('.modal [name=m]',label='Un rival se pone de pie.'); h.click('.modal >> text=Asignar'); a.wait_for_selector('.modal >> text=Carta trampa'); shot('trampa',('ana',a)); a.click('.modal .pl:has-text("Beto")'); h.wait_for_selector('text=activa su trampa'); shot('trampa-host',('host',h)); h.click('.warn >> text=Cayó −1'); tv.wait_for_selector('.over:has-text("Carta trampa")'); tv.wait_for_timeout(300); tv.screenshot(path=OUT+'trampa-tv.png'); assert score(1)=='0'; print('OK trampa')
    # misión: la del host y la revelada
    def mision(): h.click('[aria-label="Dar carta a Ana"] >> visible=true'); h.select_option('.modal [name=m]',label='Haz reír al host a carcajadas.'); assert not a.locator('.modal .reto').count(); h.click('.modal >> text=Asignar'); a.wait_for_selector('.modal .reto'); t=a.inner_text('.modal .reto'); return t
    t=mision(); shot('mision',('ana',a),('host',h)); assert t.lower() not in (tv.inner_text('body')+z.inner_text('body')).lower(); a.click('text=Guardar en secreto'); a.click('[data-act=mis]'); a.wait_for_selector('.modal .reto')
    if a.locator('text=¡La cumplí!').count(): a.click('text=¡La cumplí!'); h.wait_for_selector('text=dice que cumplió'); shot('reclamo',('host',h)); h.click('.warn >> text=Cumplida')
    else: a.click('text=Guardar en secreto'); h.click('#dock >> text=Cumplida')
    tv.wait_for_selector('.over:has-text("Misión cumplida")'); assert int(score(0))>=3; tv.wait_for_timeout(300); tv.screenshot(path=OUT+'mision-tv.jpg',type='jpeg'); s=int(score(0)); mision(); a.click('text=Guardar en secreto'); h.click('#dock >> text=La contó'); h.wait_for_function(f"document.querySelector('#side .banner .pt').textContent=='{s-2}'"); a.wait_for_selector('[data-act=mis]',state='detached'); print('OK misión: cumplida suma, contada resta 2')
    assert not h.locator('#dock .misform').count(); h.click('[aria-label="Dar carta a Ana"] >> visible=true'); shot('dar',('host',h)); h.select_option('.modal [name=who]','todos'); h.fill('.modal [name=n]','3'); h.click('.modal >> text=Asignar'); a.wait_for_function("document.querySelectorAll('[data-act=mis]').length===3"); z.wait_for_function("document.querySelectorAll('[data-act=mis]').length===3"); a.wait_for_selector('.modal:has-text("3 misiones secretas")'); shot('varias',('ana',a),('host',h)); a.click('.modal button'); [h.locator('#dock >> text=Quitar').first.click() for _ in range(6)]; a.wait_for_selector('[data-act=mis]',state='detached'); print('OK misiones: tres al azar a todos')
    # aviso de carga: Gemini simulado y lento; se sigue usando la app
    h.evaluate("""()=>{const j=o=>new Response(JSON.stringify(o)); window.fetch=async u=>String(u).includes('models?')?j({models:[{name:'models/gemini-flash-latest',supportedGenerationMethods:['generateContent']}]}):(await new Promise(r=>setTimeout(r,2500)),j({candidates:[{content:{parts:[{text:JSON.stringify({preguntas:[{pregunta:'¿Prueba '+Date.now()+'?',correcta:'V'}]})}]}}]}))}""")
    h.evaluate("localStorage.setItem('gemini_api_key','prueba')"); h.click('text=Cerrar ronda'); h.select_option('[data-change=gtype]','truefalse'); h.click('[data-submit=gen] .btn.big'); h.wait_for_selector('#cargando >> text=Creando 1 reto'); h.click('[data-act=stats]'); h.wait_for_selector('.modal .tabla'); assert h.locator('#cargando >> text=Creando').count(); h.screenshot(path=OUT+'carga-host.jpg',type='jpeg',quality=75); h.wait_for_selector('#cargando >> text=Creando',state='detached'); h.wait_for_selector('#toasts >> text=Reto listo'); shot('stats',('host',h)); h.click('[aria-label=Cerrar]'); h.click('text=Revelar pregunta'); print('OK aviso de carga sin bloquear')
    h.click('summary[data-act=genOpen]'); h.click('[data-act=giros]'); h.click('[data-submit=gen] .btn.big'); h.wait_for_selector('#cargando >> text=Creando',state='detached'); h.click('text=Mostrar respuesta')
    # sorpresa: espera al host, él elige a quién
    h.evaluate("()=>{const r=Math.random; let n=0; Math.random=()=>n++<2?.3:r()}"); h.click('.leaf >> text=Siguiente'); h.wait_for_selector('.prop >> text=Sorpresa'); tv.wait_for_timeout(500); assert not tv.locator('.over').count() and 'Sorpresa' not in tv.inner_text('body'); shot('aprobar',('host',h)); [h.click('.prop [data-act=propNew]') for _ in range(80) if not h.locator('.prop:has-text("El dado llama")').count()]
    h.click('.prop .pl:has-text("Beto")'); tv.wait_for_selector('.over:has-text("Lanza Beto")'); h.wait_for_selector('.modal'); h.screenshot(path=OUT+'dado-host.jpg',type='jpeg'); h.click('.modal [data-act=roll]'); h.click('.modal >> text=Cerrar')
    h.wait_for_selector('.prop',state='detached'); print('OK sorpresa: espera aprobación y destino')
    # misiones propias en ajustes, guardadas tras recargar
    h.click('.top [aria-label=Ajustes]'); h.click('.modal >> text=Misiones'); n=h.locator('.deck details').count(); h.click('text=Agregar misión'); h.fill('.deck details[open] textarea','Baila sin música'); h.press('.deck details[open] textarea','Tab'); h.fill('.deck details[open] [data-f=pts]','6'); h.press('.deck details[open] [data-f=pts]','Tab'); shot('misiones',('host',h)); h.reload(); h.wait_for_selector('.board'); h.click('.top [aria-label=Ajustes]'); h.click('.modal >> text=Misiones'); h.click('.deck summary:has-text("Baila sin música")'); assert '+6' in h.inner_text('.deck details[open] summary'); h.click('.deck details[open] >> text=Borrar misión'); assert h.locator('.deck details').count()==n; h.click('[aria-label=Cerrar]'); print('OK misiones propias')
    h.click('.top [aria-label=Ajustes]'); shot('reinicio',('host',h)); h.click('.modal >> text=Terminar partida'); tv.wait_for_selector('.podium .insights'); shot('final',('host',h),('tv',tv)); b.close()
for x in bad: print('MAL',*x)
print('errores:',errs); sys.exit(bool(bad or errs))
