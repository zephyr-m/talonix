# сцены студии «на спине» и «робот» -> сетки
import http.server,threading,functools,json,base64,re,os,shutil,numpy as np
from playwright.sync_api import sync_playwright
shutil.rmtree('/tmp/st',ignore_errors=True); shutil.copytree('../../studio','/tmp/st')
for f in('back.js','walk.js'): t=open('/tmp/st/'+f).read(); open('/tmp/st/'+f,'w').write(t+f"\n;window.__sc_{f[:4]}=W;window.__T=T;")
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',8161),functools.partial(Q,directory='/tmp/st')); threading.Thread(target=srv.serve_forever,daemon=True).start()
JS='''(k)=>{const W=window['__sc_'+k],T=window.__T,bag={},v=new T.Vector3(),M=new T.Matrix4(),N=new T.Matrix3();W.updateMatrixWorld(true);
const key=m=>'m'+m.color.getHexString()+(m.metalness>.3?'x':''),push=(m,p,n)=>{const q=bag[key(m)]??={p:[],n:[],c:'#'+m.color.getHexString(),r:m.roughness??1,m:m.metalness??0,e:m.isMeshBasicMaterial?3:(m.emissive&&m.emissive.getHex()?.2:0)};q.p.push(p[0],p[1],p[2]);q.n.push(n[0],n[1],n[2])};
W.traverse(o=>{if(!o.isMesh||!o.geometry.attributes.position)return;let u=o;while(u){if(!u.visible)return;u=u.parent}const g=o.geometry;if(g.type=='CircleGeometry'||g.boundingSphere===undefined)return;g.computeBoundingSphere();if(g.boundingSphere.radius>1000)return;const p=g.attributes.position,n=g.attributes.normal,ix=g.index,c=ix?ix.count:p.count,gs=Array.isArray(o.material)?g.groups:[{start:0,count:c,materialIndex:0}],cnt=o.isInstancedMesh?o.count:1;if(!n)return;
for(let i=0;i<cnt;i++){M.copy(o.matrixWorld);if(o.isInstancedMesh){const t=new T.Matrix4();o.getMatrixAt(i,t);M.multiply(t)}if(!o.isSkinnedMesh&&Math.abs(M.determinant())<1e-9)continue;N.getNormalMatrix(M);for(const G of gs){const m=Array.isArray(o.material)?o.material[G.materialIndex]:o.material;if(m.opacity<.5||!m.visible)continue;for(let q=G.start;q<Math.min(c,G.start+G.count);q++){const a=ix?ix.getX(q):q;let MM=M,NN=N;if(o.isSkinnedMesh){const b=o.skeleton.bones[g.attributes.skinIndex.getX(a)];MM=b.matrixWorld;NN=b.__n??=new T.Matrix3().getNormalMatrix(MM)}v.fromBufferAttribute(p,a).applyMatrix4(MM);const A=v.toArray();v.fromBufferAttribute(n,a).applyMatrix3(NN).normalize();push(m,A,v.toArray())}}}});
const out={};for(const k in bag){const q=bag[k],b=a=>{const u=new Uint8Array(new Float32Array(a).buffer);let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(s)};out[k]={...q,p:b(q.p),n:b(q.n)}}return out}'''
with sync_playwright() as pw:
    b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']); pg=b.new_page(viewport={'width':700,'height':500}); pg.route('**/*',lambda r:r.continue_() if '127.0.0.1' in r.request.url else r.abort()); pg.on('pageerror',lambda e:print('ERR',e)); pg.goto('http://127.0.0.1:8161/'); pg.wait_for_timeout(2500)
    for mode,k,name in(('back','back','back'),('walk','walk','walk')):
        pg.click(f'[data-m={mode}]'); pg.wait_for_timeout(2500)
        for sel in(['#panel2 [data-c="0"]','[data-pose=open]'] if k=='back' else ['#panel3 [data-c="0"]']): pg.click(sel); pg.wait_for_timeout(3500)
        if k=='walk': pg.wait_for_timeout(3000)
        d=pg.evaluate(JS,k); o=0; parts={}; mats={}; f=open(f'../geo/{name}.bin','wb'); lo=[9e9]*3; hi=[-9e9]*3
        for q,x in d.items():
            p=base64.b64decode(x['p']); n=base64.b64decode(x['n']); f.write(p); f.write(n); a=np.frombuffer(p,'f4').reshape(-1,3); parts[q]=[o,len(a)]; o+=len(p)*2; mats[q]={i:x[i] for i in 'crme'}; print(name,q,len(a)//3,x['r'],x['m'],a.min(0).round(),a.max(0).round())
        json.dump({'parts':parts,'mats':mats,'info':{}},open(f'../geo/{name}.json','w'))
        pg.screenshot(path=f'/tmp/g_{name}.png')
    b.close()
