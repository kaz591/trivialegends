# GIF de los estandartes -> una hoja webp por color y css/estandartes.css, donde el número copia el movimiento de la tela.
# Un GIF no se puede sincronizar con CSS; una hoja de cuadros sí. Uso: python tools/estandartes.py <carpeta con los gif>   (pip install pillow numpy opencv-python-headless)
import sys, re, cv2, numpy as np
from PIL import Image
SRC, COLS = sys.argv[1], 9
PROPIOS = {'e6b54a': 'dragones', 'ee6b52': 'fenix'}  # los demás colores tiñen la tela del fénix
COLORES = re.findall(r"#([0-9a-f]{6})", re.search(r"COLORS = \[(.*?)\]", open('js/engine.js', encoding='utf-8').read())[1])

def cuadros(n):
    im = Image.open(f'{SRC}/estandarte-{n}.gif'); l = []; ms = 0
    for i in range(im.n_frames): im.seek(i); ms += im.info['duration']; l.append(np.array(im.convert('RGBA')))
    f = np.stack(l); f[f[..., 3] == 0, :3] = (40, 25, 12); a = f[..., 3].max(0) > 0; ys, xs = np.where(a); return f[:, ys.min():ys.max() + 1, xs.min():xs.max() + 1], ms

def mueve(f):  # afín de la zona del número en cada cuadro, contra el primero
    g = [cv2.cvtColor(x[..., :3], cv2.COLOR_RGB2GRAY) for x in f]; h, w = g[0].shape; m = np.zeros((h, w), np.uint8); m[int(.25 * h):int(.68 * h), int(.1 * w):int(.75 * w)] = 255
    p = cv2.goodFeaturesToTrack(g[0], 400, .003, 5, mask=m); c = np.array([.35 * w, .5 * h]); out = []
    for x in g:
        q, ok, _ = cv2.calcOpticalFlowPyrLK(g[0], x, p, None, winSize=(31, 31)); s = ok[:, 0] == 1
        A, _ = cv2.estimateAffine2D(p[s, 0] - c, q[s, 0] - c, ransacReprojThreshold=1.5); out.append((A, w))
    return out

def hoja(f, nombre):
    n, h, w, _ = f.shape; s = np.zeros((h * -(-n // COLS), w * COLS, 4), np.uint8)
    for i, x in enumerate(f): y = i // COLS * h; s[y + 2:y + h, i % COLS * w:(i % COLS + 1) * w] = x[2:]  # 2 px libres: que no se asome el cuadro de abajo
    Image.fromarray(s).save(f'img/{nombre}.webp', quality=72, alpha_quality=80, method=6)

def tine(f, hexa):  # cambia solo la tela roja; el ribete dorado se queda
    c = np.array([int(hexa[i:i + 2], 16) for i in (0, 2, 4)]); d = .42 * c + .58 * np.array([22, 10, 4]); o = f.copy()
    for i, x in enumerate(f):
        r = cv2.GaussianBlur(x[..., :3].astype(np.float32), (0, 0), 1.2); k = np.clip((.56 - r[..., 1] / np.maximum(r[..., 0], 1)) / .1, 0, 1)[..., None]
        o[i, ..., :3] = np.clip(x[..., :3] * (1 - k) + x[..., :1] / 113 * d * k, 0, 255)
    return o

css = ['/* Generado por tools/estandartes.py. No editar a mano. */']; telas = {}
for n in PROPIOS.values():
    f, ms = telas[n] = cuadros(n); N = len(f); filas = -(-N // COLS)
    pos = ''.join(f'{100 * i / N:.4f}%{{background-position:{100 * (i % COLS) / (COLS - 1):g}% {100 * (i // COLS) / (filas - 1):g}%}}' for i in range(N))
    num = ''.join(f'{100 * i / N:.4f}%{{transform:translate({100 * A[0, 2] / w:.2f}cqw,{100 * A[1, 2] / w:.2f}cqw) matrix({A[0, 0]:.4f},{A[1, 0]:.4f},{A[0, 1]:.4f},{A[1, 1]:.4f},0,0)}}' for i, (A, w) in enumerate(mueve(f)))
    css += [f'@keyframes tela-{n}{{{pos}}}', f'@keyframes num-{n}{{{num}}}']; print(n, f.shape, ms, 'ms')
css += [f'.banner{{container-type:inline-size;--ms:{ms}ms;--n:num-fenix}}', f'.banner::before{{background:0 0/{COLS * 100}% {filas * 100}% no-repeat;animation:tela-fenix var(--ms) step-end var(--t,0s) infinite}}',
        '.banner .pt{width:fit-content;animation:var(--n) var(--ms) step-end var(--t,0s) infinite}']
for c in COLORES:
    n = PROPIOS.get(c); f = telas[n or 'fenix'][0]; nombre = f'estandarte-{n or c}'; hoja(f if n else tine(f, c), nombre)
    s = f'.banner[style*="#{c}"]'; css.append(f'{s}::before{{background-image:url(../img/{nombre}.webp){";animation-name:tela-dragones" if n == "dragones" else ""}}}' + (f'{s}{{--n:num-dragones}}' if n == 'dragones' else ''))
open('css/estandartes.css', 'w', encoding='utf-8', newline='\n').write('\n'.join(css) + '\n')
