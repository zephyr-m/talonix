# Человек, пластина, ремни и облегчённая кисть. Пишет studio/body-data.js и studio/calm-lite.js
import talon,numpy as np,json,base64
from talon import bake,smin,smax
def cap(X,Y,Z,a,b,ra,rb):
    d=[q-p for p,q in zip(a,b)];t=np.clip(((X-a[0])*d[0]+(Y-a[1])*d[1]+(Z-a[2])*d[2])/sum(q*q for q in d),0,1);return np.sqrt((X-a[0]-t*d[0])**2+(Y-a[1]-t*d[1])**2+(Z-a[2]-t*d[2])**2)-(ra+(rb-ra)*t)
def el(X,Y,Z,c,r):k=np.sqrt(((X-c[0])/r[0])**2+((Y-c[1])/r[1])**2+((Z-c[2])/r[2])**2);g=np.sqrt(((X-c[0])/r[0]**2)**2+((Y-c[1])/r[1]**2)**2+((Z-c[2])/r[2]**2)**2);return k*(k-1)/(g+1e-9)
# человек лицом в −Z, спиной к зрителю
def man(X,Y,Z):
    x=np.abs(X);S=[(el(x,Y,Z,(0,129,0),(15.6,20,10.8)),0),(el(x,Y,Z,(0,108,-.3),(12.9,15,9)),7),(el(x,Y,Z,(0,95.5,0),(16,11.5,10.2)),6),(cap(x,Y,Z,(2,147.5,1),(15.5,142.5,1),4.6,4.9),6),(el(x,Y,Z,(18.2,140.6,.8),(6.4,7.2,6.3)),4),(el(x,Y,Z,(7.8,133,8.4),(6.2,9,3.4)),4),(el(x,Y,Z,(7.4,134,-7.6),(8,6.5,4.4)),4),(el(x,Y,Z,(6.8,90.5,5.2),(7.7,8,7.4)),4),
       (cap(x,Y,Z,(0,145,1.2),(0,158,-.8),5.9,5.6),4),(el(x,Y,Z,(0,167.2,-1.2),(7.5,10.4,9.3)),2.5),(el(x,Y,Z,(0,160.2,-4),(5.5,6.2,5.8)),3),
       (cap(x,Y,Z,(8.2,90,0),(9.1,51,-.8),8.5,5.7),4),(cap(x,Y,Z,(9.1,51,-.8),(9.5,10,1.4),5.4,3.4),3),(el(x,Y,Z,(9.4,37,3),(4.7,10.5,4.5)),3),(cap(x,Y,Z,(9.6,4.4,3),(11.4,3.2,-14),3.9,3.3),3),
       (cap(x,Y,Z,(19.6,139,1),(25.2,112,2),5.1,4.1),3),(cap(x,Y,Z,(25.2,112,2),(29,88,-4),4.2,2.7),2.5),(el(x,Y,Z,(30,80.5,-5.6),(2.3,7.4,4)),2),(cap(x,Y,Z,(28.8,85,-7),(27.6,77.5,-10),1.5,1.1),1.4)]
    d=S[0][0]
    for q,k in S[1:]:d=smin(d,q,k)
    d=smax(d,-(np.sqrt(X**2+(Z-13.2)**2)-2.2+.05*np.maximum(0,np.abs(Y-122)-16)),2.4);return smax(d,.4-Y,1)
rr=lambda a,b,ha,hb,r:np.sqrt(np.maximum(np.abs(a)-ha+r,0)**2+np.maximum(np.abs(b)-hb+r,0)**2)+np.minimum(np.maximum(np.abs(a)-ha+r,np.abs(b)-hb+r),0)-r
def pad(X,Y,Z):return smax(smax(np.abs(man(X,Y,Z)-1.1)-.9,rr(X,Y-127,15,19,6),.7),-Z,.6)
def strap(X,Y,Z):
    x=np.abs(X);m=np.abs(man(X,Y,Z)-.65)-.5;c=9.6+.035*(142-Y)*(Z<0);a=smax(np.abs(x-c)-2.3,112-Y,1);a=np.where(Z>4,smax(a,Y-200,1),a);b=np.abs(Y-101.5-.0*Z)-2.4;h=smax(smax(np.abs(Y-133)-1.3,x-11.5,.4),Z,.4);return smax(m,np.minimum(np.minimum(a,b),h),.4)
if __name__=='__main__':
    bake('man',man,(-35,-1,-20),(35,180,17),.75,26000);bake('padb',pad,(-19,104,-2),(19,150,20),.42,7000);bake('strap',strap,(-21,94,-17),(21,156,17),.38,14000)
    open(talon.OUT('body-data.js'),'w').write('// Человек и ремни. Собрано из shapes/body.py.\nexport const PARTS='+json.dumps(talon.idx,separators=(',',':'))+';\nexport const DATA="'+base64.b64encode(bytes(talon.buf)).decode()+'";\n')
    import blunt,taper as t
    blunt.W=.74;talon.buf=bytearray();talon.idx.clear()
    bake('hub3',blunt.hub3,(-2.1,-2,-.1),(2.1,2,2.5),.03,4200);bake('hubp',lambda X,Y,Z:smax(blunt.hub3(X,Y,Z)-.045,smax(np.sqrt(X*X+Y*Y)-.36,1.9-Z,.03),.03),(-.5,-.5,1.8),(.5,.5,2.4),.015,260)
    for i in range(3):bake('p%d'%(i+1),t.P[i],(-1,-.9,-.1),(1,.9,t.LS[i]+.1),.02,1300)
    bake('pad',t.pad,(-.4,-.75,.3),(.4,-.3,1.1),.013,240)
    open(talon.OUT('calm-lite.js'),'w').write('// Та же кисть, но легче: на спине их несколько сразу.\nexport const PARTS='+json.dumps(talon.idx,separators=(',',':'))+';\nexport const DATA="'+base64.b64encode(bytes(talon.buf)).decode()+'";\n')
