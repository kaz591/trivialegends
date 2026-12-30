# cielo encantado: estrellas y nubes, se funde con las bóvedas
import numpy as np
from PIL import Image, ImageFilter
rg=np.random.default_rng(4); W,H=1344,470; n=np.zeros((H,W))
for k,a in ((5,1),(11,.5),(24,.25)): n+=a*np.asarray(Image.fromarray((rg.random((k,k*3))*255).astype('uint8')).resize((W,H),3))/255
n=np.clip((n/1.75-.42)*2.6,0,1); y,x=np.mgrid[0:H,0:W]; f=np.clip(1-y/H,0,1)**1.3*np.clip(1-(np.abs(x-W/2)/(W*.27))**4,0,1)
img=n[...,None]*np.array([26,34,62]); st=np.zeros((H,W))
for _ in range(420): st[rg.integers(H),rg.integers(W)]=rg.random()**3*.9+.12
g=np.asarray(Image.fromarray((st*255).astype('uint8')).filter(ImageFilter.GaussianBlur(.7)))/255*2.6
img=(img+np.clip(g,0,1)[...,None]*np.array([225,228,255])*(1-n[...,None]*.7))*f[...,None]
a=np.clip(img.max(-1,keepdims=True),1,255); Image.fromarray(np.concatenate([np.clip(img/a*255,0,255),a],-1).astype('uint8'),'RGBA').save('img/cielo.webp',quality=82)  # el brillo va en la transparencia: detrás se ve el salón
