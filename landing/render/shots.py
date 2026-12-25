# python shots.py кадр выход.png Ш В проб
import bpy,os,sys,math,json,random,numpy as np
from mathutils import Vector,Matrix
SHOT,out,W,H,SP=sys.argv[1],sys.argv[2],*map(int,sys.argv[3:6]); random.seed(4)
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; col=S.collection
lin=lambda h:[((c/255+.055)/1.055)**2.4 if c/255>.04045 else c/255/12.92 for c in bytes.fromhex(h.strip('#'))]+[1]
def mat(name,c,rough=.5,metal=0,coat=0,coatr=.05,emit=0,bump=0,scale=60,sss=0,rvar=0,trans=0,dist=.02,ecol=None):
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree.nodes; b=n['Principled BSDF']; L=m.node_tree.links; I=b.inputs
    I['Base Color'].default_value=lin(c); I['Roughness'].default_value=rough; I['Metallic'].default_value=metal; I['Coat Weight'].default_value=coat; I['Coat Roughness'].default_value=coatr; I['Transmission Weight'].default_value=trans
    if sss: I['Subsurface Weight'].default_value=sss; I['Subsurface Radius'].default_value=(.5,.25,.08)
    if emit: I['Emission Color'].default_value=lin(ecol or c); I['Emission Strength'].default_value=emit
    if bump or rvar:
        t=n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=scale; t.inputs['Detail'].default_value=6; g=n.new('ShaderNodeTexCoord'); L.new(g.outputs['Object'],t.inputs['Vector'])
        if bump: B=n.new('ShaderNodeBump'); B.inputs['Strength'].default_value=bump; B.inputs['Distance'].default_value=dist; L.new(t.outputs['Fac'],B.inputs['Height']); L.new(B.outputs['Normal'],I['Normal'])
        if rvar: r=n.new('ShaderNodeMapRange'); r.inputs['To Min'].default_value=max(.02,rough-rvar); r.inputs['To Max'].default_value=rough+rvar; L.new(t.outputs['Fac'],r.inputs['Value']); L.new(r.outputs['Result'],I['Roughness'])
    return m
GR=dict(rvar=.07,bump=.05,scale=6)
M=dict(graphite=mat('graphite','#4a4f57',.36,.75,**GR),trim=mat('trim','#a9b0b8',.24,.95),dark=mat('dark','#121316',.5,.1,bump=.05,scale=30),ball=mat('ball','#00b9d8',.2,0,coat=1,emit=.22,ecol='#00c8e6'),ink0=mat('ink0','#8f969d',.4,.6),ink1=mat('ink1','#bcc2c8',.35,.6),ink2=mat('ink2','#eceff1',.35,.3),rope=mat('rope','#08080a',.6),calm=mat('calm','#525962',.38,.7,**GR),pad=mat('pad','#0c0d0e',.7),tendon=mat('tendon','#b4bbc2',.3,.9))
def tri(name,p,n,m,parent=None):
    me=bpy.data.meshes.new(name); p=np.stack([p[:,0],-p[:,2],p[:,1]],1); n=np.stack([n[:,0],-n[:,2],n[:,1]],1); a=np.linalg.norm(np.cross(p[1::3]-p[::3],p[2::3]-p[::3]),axis=1)>1e-9; k=np.repeat(a,3); p,n=p[k],n[k]; N=len(p)
    me.vertices.add(N); me.vertices.foreach_set('co',p.astype('f4').ravel()); me.loops.add(N); me.loops.foreach_set('vertex_index',np.arange(N,dtype='i4')); me.polygons.add(N//3); me.polygons.foreach_set('loop_start',np.arange(0,N,3,dtype='i4')); me.update(calc_edges=True); me.polygons.foreach_set('use_smooth',np.ones(N//3,bool)); me.normals_split_custom_set_from_vertices(n.astype('f4').tolist())
    o=bpy.data.objects.new(name,me); me.materials.append(m); col.objects.link(o); o.parent=parent; return o
def geo(name,parent=None,over={}):
    j=json.load(open(f'../geo/{name}.json')); d=np.fromfile(f'../geo/{name}.bin','f4')
    for k,(o,n) in j['parts'].items():
        o//=4; m=over.get(k) or M.get(k) or mat(k,'#888888')
        if k in j.get('mats',{}): q=j['mats'][k]; m=mat(k,q['c'],q['r'],q['m'],emit=q.get('e',0))
        tri(k,d[o:o+n*3].reshape(-1,3),d[o+n*3:o+n*6].reshape(-1,3),m,parent)
    return j['info']
B3=lambda p:Vector((p[0],-p[2],p[1]))
def empty(at=(0,0,0),yaw=0): e=bpy.data.objects.new('e',None); col.objects.link(e); e.location=at; e.rotation_euler=(0,0,math.radians(yaw)); return e
def smooth(o,m,parent=None): o.data.materials.append(m); o.parent=parent; [setattr(p,'use_smooth',True) for p in o.data.polygons]; return o
def ball(at,r,m,parent=None,seg=64): bpy.ops.mesh.primitive_uv_sphere_add(segments=seg,ring_count=seg//2,radius=r,location=at); return smooth(bpy.context.object,m,parent)
def tube(c,r,h,m,parent=None,rot=(0,0,0),n=64,bev=.05): bpy.ops.mesh.primitive_cylinder_add(radius=r,depth=h,vertices=n); o=smooth(bpy.context.object,m,parent); o.location=c; o.rotation_euler=rot; b=o.modifiers.new('b','BEVEL'); b.width=min(bev,r*.3,h*.3); b.segments=3; b.limit_method='ANGLE'; return o
def cube(c,s,m,parent=None,rot=(0,0,0),bev=.05): bpy.ops.mesh.primitive_cube_add(size=1); o=bpy.context.object; o.scale=s; bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); o.location=c; o.rotation_euler=rot; smooth(o,m,parent); b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=4; o.modifiers.new('w','WEIGHTED_NORMAL'); return o
def lathe(prof,m,parent=None,seg=96,at=(0,0,0)):
    a=np.linspace(0,2*np.pi,seg,endpoint=False); v=[(r*math.cos(t),r*math.sin(t),z) for r,z in prof for t in a]; f=[(i*seg+j,i*seg+(j+1)%seg,(i+1)*seg+(j+1)%seg,(i+1)*seg+j) for i in range(len(prof)-1) for j in range(seg)]; me=bpy.data.meshes.new('l'); me.from_pydata(v,[],f); me.update(); o=bpy.data.objects.new('l',me); col.objects.link(o); o.location=at; return smooth(o,m,parent)
def curve(pts,r,m,parent=None): cu=bpy.data.curves.new('c','CURVE'); cu.dimensions='3D'; cu.bevel_depth=r; cu.bevel_resolution=5; s=cu.splines.new('NURBS'); s.points.add(len(pts)-1); s.order_u=4; s.use_endpoint_u=True; [setattr(s.points[i],'co',(*p,1)) for i,p in enumerate(pts)]; o=bpy.data.objects.new('c',cu); cu.materials.append(m); col.objects.link(o); o.parent=parent; return o
def sweep(c='#1b1c1f',back=90,rough=.5,R=60):
    m=mat('sweep',c,rough,bump=.03,scale=2,rvar=.06); v=[];f=[]; n=140
    for i in range(n+1):
        s=i/n*1700-500; q=(s,0) if s<back else (back+R*math.sin(min((s-back)/R,math.pi/2)),R*(1-math.cos(min((s-back)/R,math.pi/2)))+max(0,s-back-R*math.pi/2)); v+=[(-1500,*q),(1500,*q)]
    f=[(2*i,2*i+1,2*i+3,2*i+2) for i in range(n)]; me=bpy.data.meshes.new('s'); me.from_pydata(v,[],f); o=bpy.data.objects.new('s',me); col.objects.link(o); return smooth(o,m)
def world(k=.25,c='#8c97a3',env=True):
    w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; n=w.node_tree.nodes; L=w.node_tree.links
    if env: e=n.new('ShaderNodeTexEnvironment'); e.image=bpy.data.images.load(os.environ['ROOM_EXR']); e.image.colorspace_settings.name='Linear Rec.709'; h=n.new('ShaderNodeHueSaturation'); h.inputs['Saturation'].default_value=.25; L.new(e.outputs['Color'],h.inputs['Color']); L.new(h.outputs['Color'],n['Background'].inputs['Color'])
    else: n['Background'].inputs['Color'].default_value=lin(c)
    n['Background'].inputs['Strength'].default_value=k
def area(at,to,sx,sy,p,c=(1,1,1),spread=180):
    l=bpy.data.lights.new('a','AREA'); l.shape='RECTANGLE'; l.size,l.size_y=sx,sy; l.energy=p; l.color=c; l.spread=math.radians(spread); o=bpy.data.objects.new('a',l); col.objects.link(o); o.location=at; o.rotation_euler=(Vector(to)-Vector(at)).to_track_quat('-Z','Y').to_euler(); o.visible_camera=False; return o
def shoot(at,to,lens,fstop=0,focus=None,exposure=0,shift=(0,0)):
    cd=bpy.data.cameras.new('c'); cam=bpy.data.objects.new('c',cd); col.objects.link(cam); S.camera=cam; cam.location=at; cam.rotation_euler=(Vector(to)-Vector(at)).to_track_quat('-Z','Y').to_euler(); cd.lens=lens; cd.sensor_width=36; cd.sensor_fit='HORIZONTAL'; cd.clip_end=5000; cd.shift_x,cd.shift_y=shift
    if fstop: cd.dof.use_dof=True; cd.dof.focus_distance=(Vector(focus or to)-Vector(at)).length; cd.dof.aperture_fstop=fstop; cd.dof.aperture_blades=9
    R=S.render; R.engine='CYCLES'; C=S.cycles; C.device='CPU'; C.samples=SP; C.use_adaptive_sampling=True; C.adaptive_threshold=.035; C.use_denoising=True; C.denoiser='OPENIMAGEDENOISE'; C.max_bounces=8; C.sample_clamp_indirect=6; C.caustics_reflective=False; C.caustics_refractive=False
    R.resolution_x,R.resolution_y=W,H; R.filepath=out; R.image_settings.file_format='PNG'; S.view_settings.view_transform='AgX'; S.view_settings.look='AgX - Medium High Contrast'; S.view_settings.exposure=exposure; bpy.ops.render.render(write_still=True)
WARM,COOL=(1,.66,.34),(.72,.88,1)
def orange(at,r,seed=0,leaf=True,rot=None):
    m=mat('orange','#f58410',.44,coat=.3,coatr=.32,bump=.55,scale=3.2,sss=.12,dist=.14); o=ball(at,r,m,seg=96); o.scale=(1,1,.88); R=rot or (random.uniform(-.5,.5),random.uniform(-.5,.5),random.uniform(0,6)); o.rotation_euler=R; e=empty(at); e.rotation_euler=R
    tube((0,0,r*.9),.16,.5,mat('stem','#5a6b2c',.8),e,bev=.04)
    if leaf:
        lm=mat('leaf','#2f6b22',.4,coat=.3,bump=.15,scale=5); v=[];f=[]; n,k=16,6
        for i in range(n+1):
            t=i/n; wd=1.0*math.sin(math.pi*t**.8)**.9
            for j in range(k+1): u=(j/k-.5)*2; v.append((.1+t*3.6,u*wd,r*.95+.9*math.sin(t*2.4)*.6+.22*abs(u)))
        f=[(i*(k+1)+j,i*(k+1)+j+1,(i+1)*(k+1)+j+1,(i+1)*(k+1)+j) for i in range(n) for j in range(k)]; me=bpy.data.meshes.new('lf'); me.from_pydata(v,[],f); q=bpy.data.objects.new('lf',me); col.objects.link(q); smooth(q,lm,e); q.modifiers.new('s','SUBSURF').levels=1
    return o
if SHOT in('hero','tall'):
    I=geo('hero'); c=B3(I['goal']); d=B3(I['dir']); e=empty(c); e.rotation_euler=d.to_track_quat('Z','Y').to_euler()
    pr=[(3*math.sin(t),-3*math.cos(t)) for t in np.linspace(.02,2.0,40)]+[(2.52,1.75),(2.2,2.4),(1.88,3.05),(1.62,3.7),(1.46,4.4),(1.42,4.6)]
    b=lathe(pr,mat('bulb','#fff1dc',.35,emit=5.5,ecol='#ffa94d'),e)
    th=[(1.42,4.4)]+[(1.36+.1*math.sin(k*1.5),4.6+k*.07) for k in range(34)]+[(1.0,7.2),(.5,7.6),(0,7.62)]; lathe(th,mat('screw','#c9b68c',.25,1),e)
    # патрон на проводе чуть выше
    so=lathe([(1.6,4.75),(1.95,4.75),(1.95,9.2),(1.7,9.9),(.7,10.6),(.5,11.6),(.32,11.8)],mat('socket','#17181a',.35,.2),e); so.modifiers.new('s','SOLIDIFY').thickness=.12; lathe([(1.97,5.5),(2.02,5.55),(2.02,5.9),(1.97,5.95)],M['trim'],e)
    top=e.matrix_basis@Vector((0,0,11.6)); curve([tuple(top),tuple(e.matrix_basis@Vector((0,0,15))),tuple(e.matrix_basis@Vector((0,0,20))),(top.x-1.5,top.y,top.z+20),(top.x-1.5,top.y,top.z+60),(top.x-1.5,top.y,top.z+140)],.28,mat('wire','#0d0d0f',.6))
    l=bpy.data.lights.new('p','POINT'); l.energy=150000; l.color=WARM; l.shadow_soft_size=3; o=bpy.data.objects.new('p',l); col.objects.link(o); o.location=c+d*.2; b.visible_shadow=False
    sweep('#33363c',70,.8); world(.3)
    area((75,40,70),(0,0,40),30,90,170000,COOL); area((-70,70,60),(0,0,40),20,90,70000,COOL); area((40,-110,100),(0,0,35),70,50,90000)
    if SHOT=='hero': shoot((-10,-190,52),(-37,0,44),51,.35,tuple(c))
    else: shoot((-10,-215,56),(-6,0,47),74,.35,tuple(c))
if SHOT=='orange':
    I=geo('orange'); c=B3(I['goal']); orange(c,3.3,rot=(.2,-.5,2.2)); sweep('#33363c',80,.75); world(.35)
    area((-80,-30,80),c,40,40,42000,(1,.93,.85)); area((60,60,60),c,20,80,60000,COOL); area((-20,-100,30),c,60,30,9000)
    for i,(x,y) in enumerate(((-62,2),(-55.6,4.6),(-60,8.6),(-51,-3),(-68.5,6))): orange((c.x*0+x,y,2.95),3.3,leaf=i%2==0)
    shoot((-60,-108,33),(-28,-8,17),58,.16,tuple(c))
if SHOT=='sort':
    I=geo('sort'); c=B3(I['goal']); sweep('#33363c',80,.75); world(.35); area((-70,-50,90),c,40,40,50000); area((70,60,60),(0,0,20),20,80,60000,COOL); cs=[M['ball'],mat('cap','#dfe3e6',.35,.1),mat('cg','#5a616b',.4,.6)]
    lathe([(0,-1.3),(2.35,-1.3),(2.55,-1.1),(2.55,1.1),(2.35,1.3),(0,1.3)],cs[0],at=c)
    for a in range(6):
        for k in range(5):
            x,y=c.x-24+a*6.6,c.y-17+k*6.6
            if (a,k) in((5,0),(4,4),(5,4),(5,3)) or math.hypot(x-c.x,y-c.y)<7.5 or math.hypot(x,y)<24: continue
            lathe([(0,0),(2.35,0),(2.55,.2),(2.55,2.4),(2.35,2.6),(0,2.6)],cs[0 if k==0 else 1 if k<3 else 2],at=(x,y,0))
    shoot((-92,-104,56),(-27,-9,10),56,.2,tuple(c))
if SHOT=='ready':
    geo('ready'); sweep('#33363c',130,.8,90); world(.35); area((-150,-80,190),(0,0,80),80,110,330000); area((130,90,150),(0,0,80),40,190,360000,COOL); area((-110,110,90),(0,0,70),30,150,130000,COOL)
    shoot((40,-400,92),(-4,0,76),88,.8,(0,0,90))
if SHOT=='macro':
    geo('macro'); world(.3); sweep('#25272b',120,.7); area((-10,-60,120),(20,0,45),60,40,130000); area((70,80,90),(20,0,45),20,90,150000,COOL); area((-60,40,30),(10,0,40),20,60,40000,COOL)
    shoot((-14,-66,72),(19,4,42),60,.11,(18,-8,47))
if SHOT=='blow':
    e=empty((0,0,0)); e.rotation_euler=(0,math.radians(90),0); f=empty(); e.parent=f; e2=empty(); e2.parent=e; e2.rotation_euler=(math.radians(-90),0,math.radians(0)); geo('blow',e2); f.rotation_euler=(math.radians(4),0,math.radians(-30))
    curve([(x,.0,0) for x in(-38,-20,0,20,38)],1.05,mat('tpu','#e8ecef',.35,coat=.4),f)
    for a in(0,120,240):
        r=6.7; y,z=r*math.cos(math.radians(a+30)),r*math.sin(math.radians(a+30)); curve([(x,y,z) for x in(-40,-20,0,20,40)],.13,M['ink2'],f)
    world(.35); w=sweep('#2a2c30',90,.8); w.location.z=-26; area((-40,-60,70),(0,0,0),50,40,110000); area((60,60,50),(0,0,0),20,80,140000,COOL); area((-70,50,10),(0,0,0),20,60,50000,COOL)
    shoot((0,-96,24),(1,0,-.5),50,.35,(0,-6,0))
if SHOT=='kit':
    I=geo('kit'); zz=I['zz']; m=mat('table','#8d939a',.55,bump=.04,scale=2); cube((0,-40,-2),(700,700,4),m); world(.2); area((-70,60,110),(0,-35,0),60,60,170000); area((80,-90,90),(0,-35,0),50,50,60000,COOL)
    y=-(zz+6); st=mat('steel','#b9bfc5',.25,1); blk=M['dark']
    for i in range(12): # моторы
        x=-13+(i%4)*7.2; yy=y+6-(i//4)*6; cube((x,yy,1.9),(4.0,2.0,3.8),blk,bev=.12); cube((x,yy,2.75),(5.5,2.0,.25),blk,bev=.05); tube((x+1,yy,3.95),.56,.35,blk); tube((x+1,yy,4.25),.29,.4,M['trim'],n=24); cube((x,yy-1.01,1.7),(3.2,.04,1.9),mat('lab','#0a96ad',.5),bev=.01)
    for i in range(3): # катушки троса
        x=16.5; yy=y+6.6-i*6.4; tube((x,yy,.25),2.6,.4,M['trim']); tube((x,yy,2.6),2.6,.4,M['trim']); 
        for k in range(12): bpy.ops.mesh.primitive_torus_add(major_radius=1.9+.07*(k%2),minor_radius=.13,location=(x,yy,.55+k*.165)); smooth(bpy.context.object,(M['ink2'],M['rope'],M['ink0'])[i])
        tube((x,yy,1.4),1.8,2.4,blk)
    shoot((0,-33.6,190),(0,-33.5,0),71,0)
if SHOT in('back','walk'):
    geo(SHOT); 
    if SHOT=='back': sweep('#33363c',200,.8,120); world(.35); area((-190,-150,260),(0,0,110),110,110,650000); area((220,170,190),(0,0,110),50,220,900000,COOL); area((-220,150,150),(0,0,100),40,200,300000,COOL); shoot((60,-620,150),(0,0,122),54,0)
    else: sweep('#33363c',160,.8,90); world(.35); area((-140,-90,170),(0,0,20),80,80,260000); area((150,110,120),(0,0,30),40,150,360000,COOL); shoot((-62,-120,34),(1,-4,12),62,.4,(-6,-14,17))
