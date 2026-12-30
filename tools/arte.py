# Convierte las imágenes originales (Gemini) en img/*.webp: recorta el fondo negro, achica y comprime.
# Uso: python tools/arte.py CARPETA_ORIGINALES   (pide numpy y pillow)
import os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
SRC, OUT = sys.argv[1], os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'img')
op = lambda n: Image.open(os.path.join(SRC, n + '.png')).convert('RGB')
def save(im, n, q=82): im.save(os.path.join(OUT, n + '.webp'), quality=q, method=6)
def box(im, t=26):  # caja del objeto sobre negro
    a = np.asarray(im.convert('L').filter(ImageFilter.GaussianBlur(2))) > t; ys, xs = np.where(a.sum(1) > 8)[0], np.where(a.sum(0) > 8)[0]; return xs[0], ys[0], xs[-1] + 1, ys[-1] + 1
def cut(im, t=20):  # quita solo el negro conectado al borde
    g = im.convert('L').filter(ImageFilter.GaussianBlur(1)).point(lambda v: 255 if v > t else 0); p = Image.new('L', (g.width + 2, g.height + 2)); p.paste(g, (1, 1)); ImageDraw.floodfill(p, (0, 0), 128)
    m = p.crop((1, 1, g.width + 1, g.height + 1)).point(lambda v: 0 if v == 128 else 255).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(.8)); im = im.copy(); im.putalpha(m); return im
def disc(im, pad=.004):
    s = 4; m = Image.new('L', (im.width * s, im.height * s)); d = pad * im.width * s; ImageDraw.Draw(m).ellipse((d, d, m.width - d, m.height - d), fill=255); im = im.copy(); im.putalpha(m.resize(im.size, Image.LANCZOS)); return im
fit = lambda im, w: im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)

save(op('fondo'), 'fondo', 84); save(op('pergamino'), 'pergamino', 78)
p = np.asarray(fit(op('panel').crop((20, 20, 1004, 1004)), 480)); p = np.concatenate([p, p[:, ::-1]], 1); save(Image.fromarray(np.concatenate([p, p[::-1]], 0)), 'panel', 74)  # espejo: repite sin costura
for n in ('carta', 'carta-reverso'): im = op(n); save(fit(cut(im.crop(box(im))), 480), n, 80)
im = op('timbre'); save(disc(im.crop(box(im))).resize((620, 620), Image.LANCZOS), 'timbre', 84)
im = op('vela'); save(fit(cut(im.crop(box(im)), 16), 200), 'vela', 82)
im = op('emblemas')
for n, x, y in (('dragon', 0, 0), ('fenix', 1, 0), ('grifo', 0, 1), ('basilisco', 1, 1)): q = im.crop((x * 512, y * 512, x * 512 + 512, y * 512 + 512)); save(disc(q.crop(box(q, 34)), .01).resize((160, 160), Image.LANCZOS), n, 84)
# dado: silueta hexagonal
im = op('dado'); a = np.asarray(im.convert('L').filter(ImageFilter.GaussianBlur(1.5))) > 14; ys, xs = np.nonzero(a); pts = [tuple(map(int, (xs[i], ys[i]))) for i in {int(np.argmax(xs * np.cos(t) + ys * np.sin(t))) for t in np.linspace(0, 2 * np.pi, 240)}]
cx, cy = np.mean(pts, 0); pts.sort(key=lambda q: np.arctan2(q[1] - cy, q[0] - cx)); m = Image.new('L', im.size); ImageDraw.Draw(m).polygon(pts, fill=255); im.putalpha(m.filter(ImageFilter.GaussianBlur(1))); x0, y0, x1, y1 = m.getbbox(); c = ((x0 + x1) // 2, (y0 + y1) // 2); r = max(x1 - x0, y1 - y0) // 2 + 6
d = im.crop((c[0] - r, c[1] - r, c[0] + r, c[1] + r)).resize((480, 480), Image.LANCZOS); save(d, 'dado', 86)
f = np.asarray(d).astype(float) / 255; f[..., :3] *= f[..., 3:]; pre = Image.fromarray((f * 255).astype('uint8'), 'RGBA'); acc = np.zeros((480, 480, 4))
for k in range(25): acc += np.asarray(pre.rotate(k * 1.7 - 20, Image.BICUBIC)).astype(float)
acc /= 25; acc[..., :3] = np.clip(acc[..., :3] / np.maximum(acc[..., 3:] / 255, .004), 0, 255); save(Image.fromarray(acc.astype('uint8'), 'RGBA').resize((300, 300), Image.LANCZOS), 'dado-giro', 78)
# marco: la transparencia sale del brillo
im = op('marco'); im = im.crop(box(im)).resize((600, 600), Image.LANCZOS); a = np.asarray(im).astype(float); al = np.clip((a.max(2) - 12) / 46, 0, 1); a = np.clip(a * 1.25, 0, 255); save(Image.fromarray(np.dstack([a, al * 255]).astype('uint8'), 'RGBA'), 'marco', 86)
# estandarte: quito el tramo medio para que sea ancho; tela gris (toma color del equipo) y ribete dorado aparte
im = op('estandarte'); g = np.asarray(im.convert('L').filter(ImageFilter.GaussianBlur(2))).astype(float); W, H = im.size; mid = np.where(g[H // 2] > 45)[0]; x0, x1 = mid[0], mid[-1]; col = np.where(g[:, x0 + 40] > 45)[0]; y0, y1 = col[0], col[-1]
c = im.crop((x0, y0 + 8, x1, y1)); t = round(c.height * .22); b = round(c.height * .34); up, lo = np.asarray(c.crop((0, 0, c.width, t + 130))).astype(float), np.asarray(c.crop((0, c.height - b, c.width, c.height))).astype(float); k = np.linspace(0, 1, 130)[:, None, None]; k = k * k * (3 - 2 * k)
a = np.concatenate([up[:-130], up[-130:] * (1 - k) + lo[:130] * k, lo[130:]]); im = Image.fromarray(a.astype('uint8')); im = cut(im, 24).resize((560, 360), Image.LANCZOS); lo = im.crop((0, 216, 560, 360)).resize((560, 80), Image.LANCZOS); im = im.crop((0, 0, 560, 296)); im.paste(lo, (0, 216)); im = im.resize((560, 360), Image.LANCZOS)  # pico menos hondo: deja sitio al texto
a = np.asarray(im).astype(float); sat = a[..., :3].max(2) - a[..., :3].min(2); yy, xx = np.mgrid[0:360, 0:560]
gold = np.clip((sat - 34) / 26, 0, 1); gold[(xx > 46) & (xx < 514) & (yy < 255)] = 0; gold = np.asarray(Image.fromarray((gold * 255).astype('uint8')).filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.GaussianBlur(.8))) / 255.
L = a[..., :3].mean(2); wide = np.asarray(Image.fromarray(L.astype('uint8')).filter(ImageFilter.GaussianBlur(60))).astype(float); L = L * (.45 + .55 * wide.mean() / np.maximum(wide, 30)); L = np.clip(L / np.percentile(L[a[..., 3] > 200], 90), 0, 1.05) ** .9 * 240; save(Image.fromarray(np.dstack([L, L, L, a[..., 3]]).clip(0, 255).astype('uint8'), 'RGBA'), 'tela', 80); rgb = np.clip(a[..., :3] * [1.35, 1.12, .72], 0, 255); save(Image.fromarray(np.dstack([rgb, a[..., 3] * gold]).astype('uint8'), 'RGBA'), 'ribete', 82)
# llama: 24 cuadros en bucle; brasas: capa que sube despacio
w, h, n = 96, 176, 24; y, x = np.mgrid[0:h, 0:w]; u = (x + .5) / w * 2 - 1; v = 1 - (y + .5) / h; fr = []
for i in range(n):
    q = 2 * np.pi * i / n; tall = .80 + .05 * np.sin(q) + .03 * np.sin(3 * q + 1); z = np.clip((v - .05) / tall, 0, 1); sway = z ** 1.7 * (.13 * np.sin(q - 2.2 * z) + .06 * np.sin(2 * q - 5 * z + 1.3) + .025 * np.sin(4 * q - 9 * z)); X = u - sway
    wid = .40 * np.sin(np.pi * z ** .62) ** .85 * (1 - .25 * z) + 1e-3; e = np.abs(X) / wid; body = np.clip((1 - e) * 2.4, 0, 1) * (z > 0) * (z < 1); body = body * body * (3 - 2 * body); core = np.clip(1 - e * 1.25, 0, 1) * np.clip((z - .10) / .28, 0, 1) * np.clip((1.02 - z) / .45, 0, 1)
    wick = np.exp(-((X / .13) ** 2 + ((z - .10) / .11) ** 2)); blue = np.exp(-((z - .05) / .085) ** 2) * body; heat = np.clip(.35 + .9 * core, 0, 1)[..., None]
    rgb = np.array([1, .42, .06]) * (1 - heat) + np.array([1, .93, .66]) * heat; rgb = rgb * (1 - .85 * blue[..., None]) + np.array([.18, .32, .95]) * blue[..., None] * .85; al = body * (.40 + .62 * np.clip(z * 3, 0, 1)) * (1 - .45 * wick); fr.append(np.dstack([rgb, np.clip(al, 0, 1)]))
s = Image.fromarray((np.clip(np.concatenate(fr, 1), 0, 1) * 255).astype('uint8'), 'RGBA'); save(s, 'llama', 84)
r = np.random.default_rng(4); e = np.zeros((600, 800)); yy, xx = np.mgrid[0:600, 0:800]
for _ in range(20): px, py, sz, st = r.random() * 800, r.random() * 600, r.uniform(.7, 1.9), r.uniform(.25, .85); dy = np.abs(yy - py); e = np.maximum(e, st * np.exp(-((xx - px) ** 2 + np.minimum(dy, 600 - dy) ** 2) / (2 * sz * sz)))
save(Image.fromarray(np.dstack([np.full_like(e, 255), np.full_like(e, 176), np.full_like(e, 88), e * 255]).astype('uint8'), 'RGBA'), 'brasas', 80)
for f in sorted(os.listdir(OUT)): print(f, Image.open(os.path.join(OUT, f)).size, os.path.getsize(os.path.join(OUT, f)) // 1024, 'KB')
