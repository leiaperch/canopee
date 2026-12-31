import bpy,sys,os,glob,json,math
import numpy as np
from PIL import Image
RB=os.environ.get('ROCKETBOX','microsoft-rocketbox/Assets/')
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../game/public/assets/people/');os.makedirs(OUT,exist_ok=True)
A=RB+'Animations/'
WM,WF=A+'all_animations_max_motextr_xy/m_walk_neutral.max.fbx',A+'all_animations_max_motextr_xy/f_walk_neutral.max.fbx'
IM,IF=A+'all_animations_max_motextr_static/m_idle_neutral_01.max.fbx',A+'all_animations_max_motextr_static/f_idle_neutral_01.max.fbx'
P={'m1':'Adults/Male_Adult_01','m2':'Adults/Male_Adult_05','m3':'Adults/Male_Adult_09','f1':'Adults/Female_Adult_01','f2':'Adults/Female_Adult_04','f3':'Adults/Female_Adult_08','c1':'Children/Male_Child_01','c2':'Children/Female_Child_01',
'keeper':'Professions/Gardener_Male_01','ranger':'Professions/Wood_Male_01','vet':'Professions/Medical_Female_01','guard':'Professions/Security_Male_01','tech':'Professions/Construction_Male_01'}
NW,NI=20,12
def run(k):
    bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.preferences.addon_enable(module='io_scene_fbx')
    d=RB+'Avatars/'+P[k]; f=[x for x in glob.glob(d+'/Export/*.fbx') if 'facial' not in x][0]
    bpy.ops.import_scene.fbx(filepath=f)
    arm=[o for o in bpy.data.objects if o.type=='ARMATURE'][0];ms=[o for o in bpy.data.objects if o.type=='MESH']
    info=[(m.name,len(m.data.polygons)) for m in ms]
    body=max(ms,key=lambda m:len(m.data.polygons))
    for m in ms:
        if m is not body: bpy.data.objects.remove(m)
    # atlas textures : corps | tete | cheveux(opacity)
    T=d+'/Textures/';col={}
    for t in glob.glob(T+'*color.tga'):
        n=os.path.basename(t);col['body' if '_body' in n else 'head' if '_head' in n else 'opacity']=t
    slots=[(s.material.name.lower() if s.material else '') for s in body.material_slots]
    keys=['body' if 'body' in s else 'head' if 'head' in s else 'opacity' for s in slots]
    W=1024;at=Image.new('RGBA',(W,W//2),(90,70,55,255));reg={'body':(0,0,.5,1),'head':(.5,0,.5,.62) ,'opacity':(.5,.62,.5,.38)}
    for q,t in col.items():
        x,y,w,h=reg[q];im=Image.open(t).convert('RGBA');im=im.resize((int(w*W),int(h*W//2)),Image.LANCZOS)
        if q!='opacity': im.putalpha(255)
        at.paste(im,(int(x*W),int(y*W//2)))
    at.save(OUT+k+'.webp',quality=84,method=5)
    me=body.data;uv=me.uv_layers[0].data
    for p in me.polygons:
        x,y,w,h=reg[keys[p.material_index]] if keys else reg['body']
        for l in p.loop_indices:
            u,v=uv[l].uv;u-=math.floor(u) if (u<0 or u>1) else 0;v-=math.floor(v) if (v<0 or v>1) else 0
            uv[l].uv=(x+u*w,1-(y+(1-v)*h))
    lods=[]
    for li,tg in enumerate((1500,380)):
        q=body.copy();q.data=body.data.copy();bpy.context.scene.collection.objects.link(q)
        bpy.ops.object.select_all(action='DESELECT');bpy.context.view_layer.objects.active=q;q.select_set(True)
        n=len(q.data.polygons)
        if n>tg:
            dm=q.modifiers.new('d','DECIMATE');dm.ratio=tg/n;bpy.ops.object.modifier_move_to_index(modifier='d',index=0);bpy.ops.object.modifier_apply(modifier='d')
        tr=q.modifiers.new('t','TRIANGULATE');bpy.ops.object.modifier_move_to_index(modifier='t',index=0);bpy.ops.object.modifier_apply(modifier='t')
        for p in q.data.polygons:p.use_smooth=True
        lods.append(q)
    female=k[0]=='f' or k in('c2','vet')
    frames=[]
    for src,N in((WF if female else WM,NW),(IF if female else IM,NI)):
        before=set(bpy.data.objects)
        bpy.ops.import_scene.fbx(filepath=src)
        new=[o for o in bpy.data.objects if o not in before]
        sa=[o for o in new if o.type=='ARMATURE'][0];fr=sa.animation_data.action.frame_range;frames.append((sa,fr[0],fr[1],N))
    data=[[] for _ in lods];nor=[[] for _ in lods]
    # sommets uniques (v,uv)
    idx=[];uvs=[];vm=[]
    for q in lods:
        m=q.data;mp={};ii=[];u=m.uv_layers[0].data
        for p in m.polygons:
            for l in p.loop_indices:
                key=(m.loops[l].vertex_index,round(u[l].uv[0],4),round(u[l].uv[1],4));ii.append(mp.setdefault(key,len(mp)))
        idx.append(ii);vm.append([x[0] for x in mp]);uvs.append([(x[1],1-x[2]) for x in mp])
    rng=[]
    pre=next((b.name.split(' ')[0] for b in arm.pose.bones if b.name.startswith('Bip')),'Bip01')
    for act,a,b,N in frames:
        for pb in arm.pose.bones:
            for c in list(pb.constraints): pb.constraints.remove(c)
            sn=pb.name.replace(pre,'Bip01')
            if sn in act.pose.bones:
                c=pb.constraints.new('COPY_ROTATION');c.target=act;c.subtarget=sn
        # cycle de marche : detecte la periode par la hauteur relative des pieds
        if N==NW:
            zs=[]
            for f in range(int(a),int(b)+1):
                bpy.context.scene.frame_set(f);L=arm.pose.bones[pre+' L Foot'].matrix.translation;R=arm.pose.bones[pre+' R Foot'].matrix.translation;w=arm.matrix_world;zs.append((w@L-w@R)[1])
            zs=np.array(zs);zc=[i for i in range(1,len(zs)) if zs[i-1]<0<=zs[i]]
            s,e=(a+zc[0],a+zc[1]) if len(zc)>1 else (a,b)
            rng.append((len(zs),len(zc),e-s))
        else: s,e=a,min(b,a+90)
        for i in range(N):
            f=s+(e-s)*i/N if N==NW else s+(e-s)*i/(N-1);bpy.context.scene.frame_set(int(f),subframe=f-int(f));dg=bpy.context.evaluated_depsgraph_get()
            for li,q in enumerate(lods):
                ev=q.evaluated_get(dg);m=ev.to_mesh();M=np.array(ev.matrix_world);C=np.empty(len(m.vertices)*3);m.vertices.foreach_get('co',C);Nn=np.empty(len(m.vertices)*3);m.vertices.foreach_get('normal',Nn)
                C=C.reshape(-1,3)@M[:3,:3].T+M[:3,3];Nn=Nn.reshape(-1,3)@M[:3,:3].T;Nn/=np.linalg.norm(Nn,axis=1,keepdims=True)+1e-9
                data[li].append(np.stack([C[:,0],C[:,2],-C[:,1]],1)[vm[li]]);nor[li].append(np.stack([Nn[:,0],Nn[:,2],-Nn[:,1]],1)[vm[li]]);ev.to_mesh_clear()
    out=bytearray();hd=dict(walk=NW,idle=NI,lods=[])
    for li in range(2):
        D=np.array(data[li]);ctr=D[:,:,[0,2]].mean(axis=(0,1));D[:,:,0]-=ctr[0]
        for f in range(D.shape[0]): D[f,:,2]-=D[f,:,2].mean()
        D[:,:,1]-=D[:,:,1].min(axis=1,keepdims=True);mx=float(np.abs(D).max());nv=D.shape[1]
        e=dict(nv=nv,ni=len(idx[li]),scale=mx,off=len(out))
        out+=np.array(idx[li],np.uint16).tobytes();out+=b'\0'*(-len(out)%4)
        out+=(np.clip(np.array(uvs[li]),0,1)*65535).astype(np.uint16).tobytes()
        out+=(np.concatenate([D,np.zeros(D.shape[:2]+(1,))],2)/mx*32767).astype(np.int16).tobytes()
        out+=(np.concatenate([np.array(nor[li]),np.zeros(D.shape[:2]+(1,))],2)*127).astype(np.int8).tobytes()
        out+=b'\0'*(-len(out)%4);hd['lods'].append(e)
    hd['h']=float(D[:,:,1].max());j=json.dumps(hd).encode();j+=b' '*(-len(j)%4)
    open(OUT+k+'.bin','wb').write(len(j).to_bytes(4,'little')+j+bytes(out))
    print('OK',k,info,rng,'h',round(hd['h'],2),[l['nv'] for l in hd['lods']],os.path.getsize(OUT+k+'.bin')//1000)
for k in sys.argv[1:]:
    try: run(k)
    except Exception as e:
        import traceback;print('ERR',k,traceback.format_exc()[-700:])
