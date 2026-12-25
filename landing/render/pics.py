# рендеры -> webp: свечение вокруг ярких мест и чуть светлее тени
import cv2,numpy as np,os
for n,w in dict(hero=1920,tall=1000,orange=1400,kit=1400,macro=1920,sort=1400,blow=1920,ready=1000,back=1500,walk=1400).items():
    f=f'../raw/{n}.tmp.png'
    if not os.path.exists(f): continue
    a=cv2.imread(f)[...,:3].astype('f4')/255
    if n in('hero','tall'):
        q=cv2.resize(a,None,fx=.25,fy=.25,interpolation=cv2.INTER_AREA); m=np.clip((q.min(2)-.62)/.3,0,1)[...,None]; m*=(q[...,2:]>q[...,:1]+.02); g=m*np.array([.38,.68,1.],'f4'); g=sum(k*cv2.GaussianBlur(g,(0,0),s) for k,s in((.35,4),(.55,16),(1.0,60))); g=cv2.resize(g,(a.shape[1],a.shape[0]),interpolation=cv2.INTER_LINEAR); a=1-(1-a)*(1-np.clip(g,0,1))
    a=np.clip(a,0,1)**(.9 if n not in('kit',) else .86); a=a+(cv2.randn(np.empty(a.shape,'f4'),0,1/420))
    a=np.clip(a*255+.5,0,255).astype('u1')
    if a.shape[1]>w: a=cv2.resize(a,(w,round(a.shape[0]*w/a.shape[1])),interpolation=cv2.INTER_AREA)
    cv2.imwrite(f'../site/{n}.webp',a,[cv2.IMWRITE_WEBP_QUALITY,86]); print(n,a.shape,os.path.getsize(f'../site/{n}.webp')//1024,'KB',a[20,20][::-1],a[-20,20][::-1])
