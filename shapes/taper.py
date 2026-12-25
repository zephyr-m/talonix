# Три пальца по три фаланги и поиск углов хвата. Пишет studio/calm-data.js
import talon,numpy as np,json,base64
from talon import bake,smin,smax,sph
from scipy.optimize import differential_evolution as de
import blunt
from blunt import hexa
RR,RZ=1.28,1.55;LS=(1.42,1.18,1.12);WS=(.72,.655,.595,.50);blunt.W=.74;J=lambda w:w*.915
def seg(i):
    L,w0,w1=LS[i],WS[i],WS[i+1];last=i==2
    def f(X,Y,Z):
        u=np.clip(Z/L,0,1);w=w0+(w1-w0)*u;ra=.045+.60*np.maximum(0,-Y-.05);d=smax(hexa(X,Y,w,.30),ra-Z,.10);d=smax(d,Z-(L-(0 if last else ra)),.36 if last else .10);d=smax(d,-sph(X,Y,Z,(0,0,0),J(w0)+.02),.02);return d if last else smax(d,-sph(X,Y,Z,(0,0,L),J(w1)+.02),.02)
    return f
P=[seg(0),seg(1),seg(2)]
def pad(X,Y,Z):r=np.sqrt(np.maximum(np.abs(X)-.13,0)**2+np.maximum(np.abs(Z-.70)-.13,0)**2)-.14;return smax(smax(P[2](X,Y,Z)-.04,r,.04),Y+.40,.03)
if __name__=='__main__':
    bake('hub3',blunt.hub3,(-2.1,-2,-.1),(2.1,2,2.5),.02,15000);bake('hubp',lambda X,Y,Z:smax(blunt.hub3(X,Y,Z)-.045,smax(np.sqrt(X*X+Y*Y)-.36,1.9-Z,.03),.03),(-.5,-.5,1.8),(.5,.5,2.4),.012,900)
    for i in range(3):bake('p%d'%(i+1),P[i],(-1,-.9,-.1),(1,.9,LS[i]+.1),.014,4800)
    bake('pad',pad,(-.4,-.75,.3),(.4,-.3,1.1),.010,900)
    open(talon.OUT('calm-data.js'),'w').write('// Формы спокойной кисти. Собрано из shapes/taper.py.\nexport const PARTS='+json.dumps(talon.idx,separators=(',',':'))+';\nexport const DATA="'+base64.b64encode(bytes(talon.buf)).decode()+'";\n')
    r=np.radians;IDX={q['n']:q for q in talon.idx};B=bytes(talon.buf)
    def verts(n):q=IDX[n];v=np.frombuffer(B[q['o']:q['o']+q['v']*6],'<u2').reshape(-1,3)/65535;return (np.array(q['lo'])+v*(np.array(q['hi'])-np.array(q['lo'])))[::2]
    VV=[verts('p%d'%i) for i in(1,2,3)]
    Rx=lambda v,a:np.c_[v[:,0],v[:,1]*np.cos(r(a))-v[:,2]*np.sin(r(a)),v[:,1]*np.sin(r(a))+v[:,2]*np.cos(r(a))];Rz=lambda v,a:np.c_[v[:,0]*np.cos(r(a))-v[:,1]*np.sin(r(a)),v[:,0]*np.sin(r(a))+v[:,1]*np.cos(r(a)),v[:,2]]
    def frames(b):
        t=0;p=np.array([RR,RZ]);F=[]
        for L,q in zip(LS,b):t+=q;F.append((p.copy(),t));p=p+L*np.array([-np.sin(r(t)),np.cos(r(t))])
        return F
    def bite(b):
        F=frames(b);W=[Rx(v,t)+[0,*p] for v,(p,t) in zip(VV,F)];o=-9
        for a in(120,):
            for w in W:
                q=Rz(w,a)
                for f,(p,t) in zip(P,F):o=max(o,-f(*Rx(q-[0,*p],-t).T).min())
        h=max(-blunt.hub3(*w.T).min() for w in W[1:]);p,t=F[0];s=-P[0](*Rx(W[2]-[0,*p],-t).T).min();return max(o,h,s)
    def tip(b,z):p,t=frames(b)[2];w=np.interp(z/LS[2],[0,1],WS[2:]);return p+np.array([-z*np.sin(r(t))-w*np.cos(r(t)),z*np.cos(r(t))-w*np.sin(r(t))]),t
    for n,R,Z,z,g,lo in(('шайба',1.975,None,.70,(-52,26,24),(-90,0,0)),('открыта',2.65,None,.70,(-74,30,24),(-95,0,0))):
        s=de(lambda q:300*(tip(q,z)[0][0]-R)**2+((tip(q,z)[1]+2)/25)**2*(n=='шайба')+sum(((q-np.array(g))/40)**2),[(lo[0],20),(0,80),(0,70)],seed=1,tol=1e-10).x;print(n,s.round(1).tolist(),np.round(tip(s,z)[0],2),'касание',round(bite(s),3))
    best={}
    for A in range(-56,12,4):
        for b in range(0,92,4):
            for k in(.6,.9):
                q=(A,b,round(b*k))
                (x,z),t=tip(q,.95)
                if x<-.1 or x>.9:continue
                e=bite(q)
                if e>.015:continue
                for nm,c in(('щепоть',max(0,x)*3+abs(t-26)/60+abs(z-4.8)*.25),('кулак',z+.6*x)):
                    if nm not in best or c<best[nm][0]:best[nm]=(round(float(c),2),q,round(float(x),2),round(float(z),2),round(float(e),3))
    print(best)
    O=(-86,8,8);a,c=best['щепоть'][1],best['кулак'][1];path=lambda p,q:[round(float(bite([p[i]+(q[i]-p[i])*u for i in range(3)])),3) for u in np.linspace(0,1,9)];print(path(O,a),path(a,c))
