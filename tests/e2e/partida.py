import re,sys
from playwright.sync_api import sync_playwright
OUT='tests/e2e/shots/'; import os; os.makedirs(OUT,exist_ok=True)
INIT="window.TOL_FIREBASE={databaseURL:'http://127.0.0.1:5000?ns=test'}"
errs=[]
def ctx(b,**k):
    c=b.new_context(**k); c.add_init_script(INIT); p=c.new_page()
    p.on('pageerror',lambda e:errs.append(str(e))); p.on('console',lambda m: m.type=='error' and errs.append(m.text)); p.on('dialog',lambda d:d.accept()); return p
with sync_playwright() as pw:
    b=pw.chromium.launch(channel=os.environ.get('CANAL')); U='http://localhost:8080/'
    h=ctx(b,viewport={'width':1440,'height':900}); h.goto(U); h.wait_for_selector('text=Arma la mesa'); h.wait_for_selector('.st:has-text("En línea")',timeout=8000); h.screenshot(path=OUT+'1setup.png')
    h.click('text=Abrir la sala'); code=h.inner_text('.lobby .code'); print('sala',code)
    tv=ctx(b,viewport={'width':1280,'height':720}); tv.goto(U+f'?mode=tv&room={code}'); tv.wait_for_selector('.tvlobby')
    ph={}
    for n,t in (('Chago',0),('Isa',1),('Toto',0)):
        p=ctx(b,viewport={'width':390,'height':844},is_mobile=True,has_touch=True,device_scale_factor=2); p.goto(U+f'?mode=player&room={code}'); p.wait_for_selector('.tpick')
        if n=='Chago': p.screenshot(path=OUT+'p1team.png')
        p.click(f'.tpick >> nth={t}'); p.fill('[name=n]',n)
        if n=='Chago': p.screenshot(path=OUT+'p2name.png')
        p.click('text=Entrar a la batalla'); p.wait_for_selector('.foes',timeout=8000); ph[n]=p
    h.wait_for_selector('text=3 en la mesa'); assert h.locator('text=Jugador').count()>=1
    h.wait_for_timeout(500); h.screenshot(path=OUT+'2lobby.png'); tv.wait_for_selector('text=Toto'); tv.screenshot(path=OUT+'t1lobby.png')
    h.click('text=Empezar partida'); h.select_option('[data-change=gtype]','quiz'); h.click('[data-act=giros]'); h.click('[data-act=gn][data-n="5"]'); h.click('text=Usar 5 de reserva'); h.wait_for_selector('text=Revelar pregunta'); tv.wait_for_selector('text=Próxima categoría'); tv.screenshot(path=OUT+'t2cat.png')
    h.click('text=Revelar pregunta'); tv.wait_for_selector('.tv .leaf:not(.only)')
    # fila: ordenar, sacar y leer lo que viene
    fl=lambda: [x.split('\n')[-1] for x in h.locator('.fila .ver').all_inner_texts()]
    a0=fl(); assert len(a0)==4; h.click('[aria-label="Poner de primera la 4"]'); h.wait_for_function("t=>document.querySelector('.fila .ver').innerText.endsWith(t)",arg=a0[3]); assert fl()==[a0[3],*a0[:3]]
    h.click('[aria-label="Bajar la 1"]'); h.wait_for_function("t=>document.querySelector('.fila .ver').innerText.endsWith(t)",arg=a0[0]); h.click('.fila .ver >> nth=0'); h.wait_for_selector('.fila .det .ans'); h.wait_for_timeout(400); h.locator('.fila').scroll_into_view_if_needed(); h.screenshot(path=OUT+'fila.png',full_page=True); assert not any(t in tv.inner_text('body') for t in a0)
    h.set_viewport_size({'width':390,'height':844}); h.locator('.fila').scroll_into_view_if_needed(); h.wait_for_timeout(300); h.screenshot(path=OUT+'fila-390.png'); h.set_viewport_size({'width':1440,'height':900}); h.click('.fila .ver >> nth=0')
    print('OK fila')
    # carta en vivo: dock abierto + celular, sin tocar nada
    def give(name,card):
        h.click(f'[aria-label="Dar carta a {name}"] >> visible=true'); h.click(f'.modal .mini:has-text("{card}")')
    give('Chago','Doble Individual'); h.wait_for_selector('#dock .mini:has-text("Doble Individual")'); c=ph['Chago']; c.wait_for_selector('.modal:has-text("Carta nueva")',timeout=4000); c.wait_for_timeout(300); c.screenshot(path=OUT+'p3card.png'); c.click('text=Entendido'); c.wait_for_selector('.hand .mini:has-text("Doble Individual")')
    print('OK carta aparece en host y celular'); h.screenshot(path=OUT+'3game.png')
    c.click('.hand .mini:has-text("Doble")'); c.click('.modal >> text=Usar carta'); h.wait_for_selector('#dock .mini:has-text("Doble Individual")',state='detached',timeout=4000); c.wait_for_selector('.hand .mini:has-text("Doble")',state='detached',timeout=4000); h.wait_for_selector('#dock .chip:has-text("Doble Individual")'); print('OK carta desaparece al usarla'); tv.wait_for_selector('.over .card'); tv.screenshot(path=OUT+'t3event.png')
    c.wait_for_selector('.modal'); c.click('text=Entendido')
    # maldicion D20 a jugador rival elegida en celular
    give('Chago','Palmada Ritual'); c.click('text=Entendido'); c.click('.hand .mini:has-text("Palmada")'); c.click('.modal >> text=Usar carta'); c.wait_for_selector('text=¿A quién'); h.wait_for_selector('text=elige a quién le cae'); c.screenshot(path=OUT+'p4pick.png'); c.click('.modal .pl:has-text("Isa")')
    tv.wait_for_selector('.over',state='detached'); c.wait_for_selector('text=Lanzar D20'); c.click('text=Lanzar D20'); i=ph['Isa']; i.wait_for_selector('.modal:has-text("Te cayó")',timeout=5000); i.wait_for_timeout(300); i.screenshot(path=OUT+'p5curse.png'); i.click('text=Entendido'); i.wait_for_selector('.chip.bad'); h.screenshot(path=OUT+'4dice.png'); tv.wait_for_timeout(300); assert not tv.locator('.over').count() and 'Palmada' not in tv.inner_text('body') and 'Palmada' not in ph['Toto'].inner_text('body'),'carta secreta se vio'; h.click('.modal >> text=Cerrar'); print('OK carta a una persona: ni TV ni los demás se enteran'); h.click('text=Lanzar D20'); h.click('text=Lo lanzo yo'); tv.wait_for_selector('.over .d20'); h.click('.modal >> text=Lanzar'); tv.wait_for_selector('.dice-msg.on',timeout=5000); tv.screenshot(path=OUT+'t4dice.png'); h.click('.modal >> text=Cerrar'); tv.wait_for_selector('.over .d20',state='detached')
    if h.locator('text=Descartar').count(): h.click('text=Descartar')
    print('OK carta problema: TV, celular, host, D20')
    # equipo completo
    give('Los Fénix','Bloqueo'); [ph[n].wait_for_selector('.x',timeout=1) if 0 else None for n in ph]; i.wait_for_selector('.modal:has-text("Carta para tu equipo")'); i.click('text=Entendido')
    # timbre solo Isa y Toto
    h.click('.sec .pl[data-act=select]:has-text("Toto")'); h.click('text=Habilitar timbre'); i.wait_for_selector('.dome'); ph['Toto'].wait_for_selector('.dome'); c.wait_for_selector('text=no participas'); i.screenshot(path=OUT+'p6buzz.png'); tv.wait_for_timeout(300); tv.screenshot(path=OUT+'t5buzz.png')
    h.click('.sec .pl[data-act=select]:has-text("Toto")'); c.wait_for_selector('.dome'); c.click('.dome'); h.wait_for_selector('.first:has-text("Chago")'); i.wait_for_selector('text=timbró primero'); tv.wait_for_selector('.first:has-text("Chago")'); h.hover('text=Mostrar respuesta'); h.wait_for_timeout(200); h.screenshot(path=OUT+'5first.png'); tv.screenshot(path=OUT+'t6q.png')
    assert '4 pt' in h.inner_text('.first'); h.click('.first >> text=Correcta >> nth=0'); tv.wait_for_selector('.goal'); tv.screenshot(path=OUT+'t7goal.png'); h.wait_for_selector('.banner .pt:has-text("4")'); print('OK doble puntos = 4')
    tv.wait_for_selector('.goal',state='detached'); tv.screenshot(path=OUT+'t8rev.png'); h.click('text=Siguiente'); h.click('text=Revelar pregunta'); h.click('text=Habilitar timbre'); i.wait_for_selector('.dome'); print('OK timbre se reinicia')
    h.click('text=Pista >> nth=0'); tv.wait_for_selector('.hint'); print('pista:',tv.inner_text('.hint')); h.click('text=Timbre abierto')
    # todas las preguntas caben en TV
    for _ in range(9):
        r=tv.evaluate("()=>{const l=document.querySelector('.tv .leaf');const b=[...document.querySelectorAll('.tv .opts li')].every(x=>{const r=x.getBoundingClientRect(),q=l.getBoundingClientRect();return r.bottom<=q.bottom+1});return [l.scrollHeight-l.clientHeight,b,l.style.getPropertyValue('--s'),document.documentElement.scrollHeight-innerHeight, l.querySelector('.q').textContent.slice(0,40)]}"); print(' ',r); assert r[0]<=1 and r[1]
        if h.locator('text=Mostrar respuesta').count(): h.click('text=Mostrar respuesta')
        h.click('main .leaf .btn.pri:has-text("Siguiente"), main .leaf .btn.pri:has-text("Cerrar")')
        if h.locator('text=Usar 5 de reserva >> visible=true').count(): h.click('text=Usar 5 de reserva')
        h.click('text=Revelar pregunta'); tv.wait_for_selector('.tv .leaf:not(.only)'); tv.wait_for_timeout(150)
        if tv.locator('.opts.one').count(): tv.screenshot(path=OUT+'t9order.png')
    # recarga host y celular: nada se pierde
    s=h.inner_text('.banner .pt >> nth=0'); h.reload(); h.wait_for_selector('.board'); assert h.inner_text('.banner .pt >> nth=0')==s; c.reload(); c.wait_for_selector('.foes'); h.wait_for_selector('.led.on'); print('OK recargar no pierde partida')
    # partida guardada con un mini juego que ya no existe: abre como pregunta abierta
    viejo=h.evaluate("()=>{const k='tol_game_v10',s=localStorage[k],o=JSON.parse(s);Object.assign(o.queue[o.qi],{type:'sino',options:null,answer:null});localStorage[k]=JSON.stringify(o);return s}"); h.reload(); h.wait_for_selector('.leaf >> text=Abierta'); h.evaluate("s=>{localStorage.tol_game_v10=s}",viejo); h.reload(); h.wait_for_selector('.led.on'); print('OK mini juego retirado')
    # celular bloqueado / kick
    h.click('#side >> text=Toto'); h.click('text=Sacar de la partida'); ph['Toto'].wait_for_selector('text=Elige tu equipo'); print('OK kick')
    c.screenshot(path=OUT+'p7game.png',full_page=True); h.set_viewport_size({'width':390,'height':844}); h.wait_for_timeout(200); h.screenshot(path=OUT+'6hmob.png'); h.click('.tabs [aria-label=Cartas]'); h.screenshot(path=OUT+'7hmob.png')
    for pg,n in ((h,'host'),(c,'cel')): assert pg.evaluate("document.documentElement.scrollWidth<=innerWidth"),n+' overflow'
    h.set_viewport_size({'width':1440,'height':900}); h.click('[aria-label=Ajustes]'); h.click('.modal >> text=Problemas'); h.click('.deck summary >> nth=0'); h.screenshot(path=OUT+'8set.png'); h.click('[aria-label=Cerrar]')
    h.click('.top [aria-label=Ajustes]'); h.click('.modal >> text=Terminar partida'); tv.wait_for_selector('text=/Victoria|Empate/'); tv.wait_for_timeout(300); tv.screenshot(path=OUT+'t10end.png'); h.click('text=Revancha'); h.wait_for_selector('text=2 en la mesa'); assert not h.locator('.board').count(); h.click('[aria-label="Cambiar nombre de Isa"]'); h.fill('.modal [name=n]','Isabel'); h.screenshot(path=OUT+'9rename.png'); h.click('.modal >> text=Cambiar nombre'); i.wait_for_selector('text=Isabel'); tv.wait_for_selector('text=Isabel'); c.wait_for_selector('.foes'); print('OK revancha con los mismos y renombrar'); h.click('text=Empezar partida'); assert h.inner_text('#side .banner .pt >> nth=0')=='0'; h.screenshot(path=OUT+'10again.png'); h.click('.top [aria-label=Ajustes]'); h.click('.modal >> text=Reiniciar partida'); h.wait_for_selector('text=2 en la mesa'); h.click('text=Cambiar equipos'); h.click('text=Abrir la sala'); h.wait_for_selector('text=Esperando jugadores'); c.wait_for_selector('text=Elige tu equipo'); print('OK juego nuevo limpio')
    print('errores:',errs); b.close()
