# Ладонь спокойной кисти (hub3). Модуль, сам ничего не пишет.
import talon,numpy as np,json,base64
from talon import bake,smin,smax,sph
from scipy.optimize import differential_evolution as de
N3=[(np.cos(a),np.sin(a)) for a in np.radians([90,30,150])]
def hexa(X,Y,r,k):q=[np.abs(X*c+Y*s)-r for c,s in N3];return smax(smax(q[0],q[1],k),q[2],k)
W=.70;JR=.64;L1,L2=1.75,1.70;RR,RZ=1.28,1.55
ramp=lambda Y:.045+.62*np.maximum(0,-Y-.05)
sec=lambda X,Y:hexa(X,Y,W+0*X,.30)
def p1(X,Y,Z):
    d=smax(sec(X,Y),ramp(Y)-Z,.10);d=smax(d,Z-(L1-ramp(Y)),.10);d=smax(d,-sph(X,Y,Z,(0,0,0),JR+.02),.02);return smax(d,-sph(X,Y,Z,(0,0,L1),JR+.02),.02)
def p2(X,Y,Z):d=smax(sec(X,Y),ramp(Y)-Z,.10);d=smax(d,Z-L2,.42);return smax(d,-sph(X,Y,Z,(0,0,0),JR+.02),.02)
def p2p(X,Y,Z):   # мягкая вставка вровень с гранью
    q=np.maximum(np.abs(X)-.30,np.abs(Z-1.02)-.36);r=np.sqrt(np.maximum(np.abs(X)-.14,0)**2+np.maximum(np.abs(Z-1.02)-.22,0)**2)-.16;return smax(smax(p2(X,Y,Z)-.045,r,.04),Y+.55,.03)
def hub(X,Y,Z,n):
    r=np.interp(Z,[0,.5,1.2,2.4],[1.50,1.66,1.70,1.62]);d=hexa(X,Y,r,.45)
    if n==4:u=np.clip((Z-.1)/1.1,0,1);u=u*u*(3-2*u);q=smax(np.abs(X)-r,np.abs(Y)-r,.75);d=d*(1-u)+q*u   # шестигранник плавно становится мягким квадратом
    d=smax(d,Z-2.18,.50)
    for a in range(0,360,360//n):
        c,s=np.cos(np.radians(a)),np.sin(np.radians(a));x,y=X*c+Y*s,-X*s+Y*c
        slot=smax(np.abs(x)-W-.13,-smax(-smax(.93-y,.80-Z,.1),-smax(.52-y,1.42-Z,.1),.1),.05);d=smax(d,-slot,.12)
        d=smax(d,-sph(x,y,Z,(0,RR,RZ),JR+.03),.03)
    d=smax(d,-sph(X,Y,Z,(0,0,-.52),1.02),.06);return smax(d,-Z,.08)
hub3=lambda X,Y,Z:hub(X,Y,Z,3)
hub4=lambda X,Y,Z:hub(X,Y,Z,4)
def hubp(X,Y,Z):return smax(hub(X,Y,Z,4)-.045,smax(np.sqrt(X*X+Y*Y)-.36,1.9-Z,.03),.03)
