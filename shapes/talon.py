# Орлиная лапа и общий инструмент bake: форма → сетка → упакованные данные для студии.
import os,numpy as np,json,base64,fast_simplification as fs
from skimage.measure import marching_cubes
smin=lambda a,b,k:(lambda h:b+(a-b)*h-k*h*(1-h))(np.clip(.5+.5*(b-a)/k,0,1));smax=lambda a,b,k:-smin(-a,-b,k)
OUT=lambda n:os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','studio',n)
buf=bytearray();idx=[]
def bake(n,f,lo,hi,s,T):
    global buf
    ax=[np.arange(l,h+s,s,dtype=np.float32) for l,h in zip(lo,hi)];d=f(*np.meshgrid(*ax,indexing='ij')).astype(np.float32)
    v,t,_,_=marching_cubes(d,0,spacing=(s,)*3);v=v+np.array(lo);v2,t2=fs.simplify(v.astype(np.float32),t.astype(np.int32),target_count=T)
    e=s*.8;G=np.stack([f(*(v2+e*np.eye(3)[i]).T)-f(*(v2-e*np.eye(3)[i]).T) for i in range(3)],1);G/=np.linalg.norm(G,axis=1,keepdims=True)+1e-9
    fn=np.cross(v2[t2[:,1]]-v2[t2[:,0]],v2[t2[:,2]]-v2[t2[:,0]]);fn/=np.linalg.norm(fn,axis=1,keepdims=True)+1e-9
    if (fn*G[t2[:,0]]).sum()<0:t2=t2[:,::-1];fn=-fn
    # острые кромки чешуи: вершину раздваиваем по нормали грани
    c=(fn[:,None]*G[t2]).sum(2)<.55;V=list(v2);N=list(G);Q=t2.copy()
    for i,j in zip(*np.where(c)):V.append(v2[t2[i,j]]);N.append(fn[i]);Q[i,j]=len(V)-1
    V=np.array(V,float);N=np.array(N);lo,hi=V.min(0),V.max(0);assert len(V)<65536
    idx.append(dict(n=n,v=len(V),t=len(Q),lo=[round(float(x),5) for x in lo],hi=[round(float(x),5) for x in hi],o=len(buf)))
    buf+=np.round((V-lo)/(hi-lo)*65535).astype('<u2').tobytes()+Q.astype('<u2').tobytes()+np.round(N*127).astype('i1').tobytes()
    while len(buf)%2:buf+=b'\0'
    print(n,len(V),len(Q))
tube=lambda X,Y,rx,ry,n=2.3:((np.abs(X/rx)**n+np.abs(Y/ry)**n+1e-9)**(1/n)-1)*np.minimum(rx,ry)
sph=lambda X,Y,Z,c,r:np.sqrt((X-c[0])**2+(Y-c[1])**2+(Z-c[2])**2)-r
SEG=dict(a=(1.45,.47,.41),b=(1.15,.42,.36),c=(1.0,.37,.33));HR=lambda w:w*.86
wid=lambda z,L,w0,w1:np.interp(z/L,[-.2,.05,.45,.8,1],[w0*.96,w0,(w0+w1)*.43,w1*1.02,w1*.94])
def shaft(L,w0,w1):
    def f(X,Y,Z):
        w=wid(Z,L,w0,w1);d=tube(X,Y,w,w*.94);d=smax(d,Z-(L-HR(w1)*.45),.10);d=smax(d,-.02-.10*np.abs(X/w0)-Z,.08)
        e=smax(np.sqrt(Y*Y+Z*Z)-w0*.56,np.abs(np.abs(X)-w0*.98)-.075,.05);d=smin(d,e,.10);return smax(d,-sph(X,Y,Z,(0,0,0),HR(w0)+.03),.025)
    return f
def scute(L,w0,w1,n):   # чешуя: каждая пластина приподнята к своему дальнему краю и находит на следующую
    z0,z1=.10,L-.20;p=(z1-z0)/n
    def f(X,Y,Z):
        w=wid(Z,L,w0,w1);k=np.clip((Z-.10*(X/w)**2-z0)/p,0,n-1e-4);h=.035+.085*(k%1);d=tube(X,Y,w,w*.94)-h
        d=smax(d,.16*w-Y+.16*w*np.abs((k%1)-.5)*2,.03);return smax(d,np.abs(Z-(z0+z1)/2)-(z1-z0)/2-.0,.03)
    return f
def pad(L,w0,w1):
    w=(w0+w1)/2
    def f(X,Y,Z):
        d=(np.sqrt((X/(w*.74))**2+((Y+w*.72)/(w*.52))**2+((Z-L*.47)/(L*.33))**2)-1)*w*.52;return d+.022*np.cos(Z*2*np.pi/.17)*(Y<-w*.7)
    return f
AR=1.25;AA=np.radians(78)   # коготь: дуга
def claw(X,Y,Z):
    a=np.clip(np.arctan2(Z,Y+AR),0,AA);u=a/AA;r=.33*(1-u)**.75+.075;cy,cz=-AR+AR*np.cos(a),AR*np.sin(a);ny=np.sqrt((Y+AR)**2+Z**2)-AR
    q=np.sqrt((X/(.80-.12*u))**2+(Y-cy)**2+(Z-cz)**2)-r;q=smax(q,-(np.abs(X)*0+ny+r*.80),.05)
    base=smax(tube(X,Y,.335+0*Z,.33+0*Z),np.abs(Z-.17)-.21,.10);d=smin(q,base,.12);e=smax(np.sqrt(Y*Y+Z*Z)-.19,np.abs(np.abs(X)-.325)-.07,.05);d=smin(d,e,.08);return smax(d,-sph(X,Y,Z,(0,0,0),HR(.33)+.03),.025)
ROOT=[(-52,.86,2.72),(0,.96,2.80),(52,.86,2.72),(180,.86,2.55)]
def rp(i):a,r,z=ROOT[i];a=np.radians(a);return np.array([-np.sin(a)*r,np.cos(a)*r,z])
def cap(X,Y,Z,a,b,ra,rb):
    d=b-a;t=np.clip(((X-a[0])*d[0]+(Y-a[1])*d[1]+(Z-a[2])*d[2])/(d@d),0,1);return np.sqrt((X-a[0]-t*d[0])**2+(Y-a[1]-t*d[1])**2+(Z-a[2]-t*d[2])**2)-(ra+(rb-ra)*t)
def col(X,Y,Z):
    r=np.interp(Z,[0,.25,.7,1.3,1.9,2.4,2.8,3.05],[1.10,1.02,.78,.66,.72,.88,.80,.5]);return smax(tube(X,Y,r,r*.94,2.4),Z-3.0,.35)
def foot(X,Y,Z):
    d=col(X,Y,Z)
    for i in range(4):d=smin(d,cap(X,Y,Z,np.array([0,0,1.9]),rp(i)*[.93,.93,1],.5,.50),.22)
    for i in range(4):d=smax(d,-sph(X,Y,Z,rp(i),HR(.47)+.035),.03)
    d=smax(d,-sph(X,Y,Z,(0,0,-.52),1.02),.04);return smax(d,-Z-.0,.05)
def fscute(X,Y,Z):
    z0,z1,n=.42,2.12,6;p=(z1-z0)/n;y=np.abs(Y);k=np.clip((Z-.22*X*X-z0)/p,0,n-1e-4);d=col(X,Y,Z)-(.03+.10*(k%1));return smax(smax(d,.16-y+.08*np.abs((k%1)-.5)*2,.03),np.abs(Z-(z0+z1)/2)-(z1-z0)/2,.03)
fring=lambda X,Y,Z:smax(np.abs(col(X,Y,Z)-.03)-.05,np.abs(Z-.21)-.085,.04)
fpad=lambda X,Y,Z:(np.sqrt((X/.62)**2+(Y/.60)**2+((Z-2.86)/.34)**2)-1)*.34+.018*np.cos(np.sqrt(X*X+Y*Y)*2*np.pi/.19)*(Z>2.9)
if __name__=='__main__':
    bake('foot',foot,(-1.5,-1.6,-.1),(1.5,1.7,3.5),.02,9000);bake('fscute',fscute,(-1.2,-1.2,.3),(1.2,1.2,2.3),.0165,6500);bake('fring',fring,(-1.3,-1.3,0),(1.3,1.3,.45),.02,1400);bake('fpad',fpad,(-.8,-.8,2.4),(.8,.8,3.3),.018,1500)
    for k,(L,a,b) in SEG.items():
        m=a+.25;bake(k,shaft(L,a,b),(-m,-m,-.45),(m,m,L+.1),.0135,2200);bake(k+'s',scute(L,a,b,{'a':5,'b':4,'c':4}[k]),(-m,-.1,0),(m,m,L),.0115,3000);bake(k+'p',pad(L,a,b),(-m,-m-.1,0),(m,.1,L),.0125,900)
    bake('claw',claw,(-.5,-1.5,-.4),(.5,.5,1.5),.0125,3000)
    open(OUT('hand-data.js'),'w').write('// Формы лапы: положения, грани, нормали. Собрано из shapes/talon.py.\nexport const PARTS='+json.dumps(idx,separators=(',',':'))+';\nexport const DATA="'+base64.b64encode(bytes(buf)).decode()+'";\n');print(len(buf))
    from scipy.optimize import differential_evolution as de
    r=np.radians
    def fk(i,b):   # кончик когтя: вылет от оси и высота
        L=[SEG[k][0] for k in('abc' if i<3 else 'bc')];p=np.array([ROOT[i][1],ROOT[i][2]]);t=0
        for l,q in zip(L,b):t+=q;p=p+l*np.array([-np.sin(r(t)),np.cos(r(t))])
        t+=b[len(L)];y,z=-AR+AR*np.cos(AA)-.0,AR*np.sin(AA);return p+np.array([y*np.cos(r(t))-z*np.sin(r(t)),y*np.sin(r(t))+z*np.cos(r(t))]),t
    for name,R,Z in(('щепоть',.16,5.35),('шайба',4.4/2.24+.06,5.0),('шайба-открыта',4.4/2.24+1.0,4.9),('шайба',4.4/2.24+.06,5.3)):
        for i in(1,0,3):
            n=4 if i<3 else 3;g=[-55,38,30,18] if i<3 else [-50,45,25]
            c=lambda q:(200*((fk(i,q)[0]-[R,Z])**2).sum()+sum(((q-np.array(g))/40)**2)+(max(0,abs(fk(i,q)[1]-20)-25)/15)**2)
            s=de(c,[(-105,0)]+[(0,85)]*(n-1),seed=1,tol=1e-9,maxiter=500);print(name,Z,i,s.x.round(1).tolist(),fk(i,s.x)[0].round(2),round(s.fun,2))
