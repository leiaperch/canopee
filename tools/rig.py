import bpy,sys,math,json,os
import numpy as np
from mathutils import Vector
from joints import Q
C=json.load(open('animals.json'))
def co(me):
    P=np.empty(len(me.vertices)*3);me.vertices.foreach_get('co',P);return P.reshape(-1,3)
def G(P): return np.stack([P[:,0],P[:,2],-P[:,1]],1) # -> gltf x,y,z
def joints(n,P):
    j=Q[n];J={};par={}
    H=P[:,1].max()
    def add(k,p,x=0,parent=None): J[k]=(x,p[1],p[0]);par[k]=parent
    for i,k in enumerate(['hips','spine','chest']): add(k,j['spine'][i],0,[None,'hips','spine'][i])
    pr='chest'
    for i,p in enumerate(j['neck']): add(f'neck{i+1}',p,0,pr);pr=f'neck{i+1}'
    add('head',j['head'],0,pr);add('nose_end',j['nose'],0,'head')
    if j.get('tail'):
        pr='hips'
        for i,p in enumerate(j['tail']):
            k=f'tail{i+1}' if i<len(j['tail'])-1 else 'tail_end';add(k,p,0,pr);pr=k
    if 'trunk' in j:
        pr='head'
        for i,p in enumerate(j['trunk']):
            k=f'trunk{i+1}' if i<3 else 'trunk_end';add(k,p,0,pr);pr=k
        for s,sg in(('L',1),('R',-1)):
            a,b=j['ears'];J['ear'+s]=(sg*a[0],a[1],a[2]);par['ear'+s]='head';J['ear%s_end'%s]=(sg*b[0],b[1],b[2]);par['ear%s_end'%s]='ear'+s
    if j['kind']=='quad':
        zm=j.get('zmid',(j['FS'][0]+j['HH'][0])/2)
        def band(sg,fr,y,tol):
            m=(np.abs(P[:,1]-y)<tol)&((P[:,2]>zm) if fr else (P[:,2]<zm))
            if j.get('tail') and not fr: m&=~((np.abs(P[:,0])<.02*H)&(P[:,2]<j['tail'][0][0]))
            xm=(P[m][:,0].min()+P[m][:,0].max())/2 if n=='lioness' else 0
            m&=(P[:,0]-xm)*sg>1e-4
            q=P[m]
            if len(q)<3: return None
            return np.median(q,0)
        for s,sg in(('L',1),('R',-1)):
            for fr,a,b,c,pa in((1,'FS','FE','FW','chest'),(0,'HH','HK','HA','hips')):
                w=j[c]
                if isinstance(w,tuple): m=band(sg,fr,w[1],.04*H);W=(m[0],w[1],w[0])
                else: m=band(sg,fr,w,.05*H);W=(m[0],w,m[2])
                lo=P[(P[:,1]<.05*H+(.05*H if n in('polarbear','rhino','macaque') else 0))&(np.abs(P[:,0]-W[0])<.09*H)&((P[:,2]>zm) if fr else (P[:,2]<zm))]
                t=(np.median(lo[:,0]),lo[:,1].min(),np.percentile(lo[:,2],85)) if len(lo)>3 else (W[0],0,W[2]+.1*H)
                E=j[b];S=j[a]
                e=band(sg,fr,E[1],.03*H) if E[1]<j['b'] else None
                ex=sg*E[2] if len(E)>2 else (e[0] if e is not None else W[0]);ez=e[2] if e is not None and len(E)<3 else E[0]+(W[2]-E[0])*(.35 if n in('lioness','lemur','polarbear','rhino') else 0)
                p='f' if fr else 'h'
                J[p+'Up'+s]=(sg*S[2] if len(S)>2 else W[0]*.85,S[1],S[0]);par[p+'Up'+s]=pa
                J[p+'Lo'+s]=(ex,E[1],ez);par[p+'Lo'+s]=p+'Up'+s
                J[p+'Ft'+s]=tuple(W);par[p+'Ft'+s]=p+'Lo'+s
                J[p+'Ft%s_end'%s]=tuple(t);par[p+'Ft%s_end'%s]=p+'Ft'+s
    else:
        for s,sg in(('L',1),('R',-1)):
            L=j.get('leg'+s) or [(-a,b,c) for a,b,c in j['legL']]
            pr='hips'
            for i,k in enumerate(['hUp','hLo','hFt','hFt_end']):
                k=k.replace('Ft_end','Ft%s_end'%s) if 'end' in k else k+s
                x,z,y=L[i];J[k]=(x,y,z);par[k]=pr;pr=k
            if 'arm' in j:
                pr='chest'
                for i,k in enumerate(['wUp'+s,'wLo'+s,'wLo%s_end'%s]):
                    x,z,y=j['arm'][i];J[k]=(sg*x,y,z);par[k]=pr;pr=k
    return {k:tuple(float(x) for x in v) for k,v in J.items()},par
def run(n):
    bpy.ops.wm.open_mainfile(filepath=os.path.abspath(f'work/norm/{n}.blend'));bpy.ops.preferences.addon_enable(module='io_scene_gltf2')
    c=C[n];o=[x for x in bpy.context.scene.objects if x.type=='MESH'][0];me=o.data;bpy.context.view_layer.objects.active=o;o.select_set(True)
    H=co(me)[:,2].max()
    import bmesh
    bm=bmesh.new();bm.from_mesh(me)
    if n=='capybara': # cartes de fourrure : on garde une partie des ilots
        import random;random.seed(1)
        mi=[i for i,m in enumerate(me.materials) if m and m.name.startswith('Material_1')]
        seen=set();kill=[]
        for f in bm.faces:
            if f.index in seen or f.material_index not in mi: continue
            st=[f];isl=[];seen.add(f.index)
            while st:
                a=st.pop();isl.append(a)
                for e in a.edges:
                    for g in e.link_faces:
                        if g.index not in seen: seen.add(g.index);st.append(g)
            if random.random()>c.get('keepfur',.2): kill+=isl
        bmesh.ops.delete(bm,geom=kill,context='FACES')
    bmesh.ops.remove_doubles(bm,verts=bm.verts[:],dist=H*2e-4);bmesh.ops.triangulate(bm,faces=bm.faces[:]);bm.to_mesh(me);bm.free()
    o.vertex_groups.clear()
    if me.has_custom_normals: bpy.ops.mesh.customdata_custom_splitnormals_clear()
    for p in me.polygons:p.use_smooth=True
    P=G(co(me));J,par=joints(n,P)
    # proxy voxel -> poids par diffusion de chaleur
    prox=bpy.data.objects.new('prox',me.copy());bpy.context.scene.collection.objects.link(prox)
    bpy.ops.object.select_all(action='DESELECT');bpy.context.view_layer.objects.active=prox;prox.select_set(True)
    dim=max(prox.dimensions)
    r=prox.modifiers.new('r','REMESH');r.mode='VOXEL';r.voxel_size=c.get('vox',dim/110);bpy.ops.object.modifier_apply(modifier='r')
    ad=bpy.data.armatures.new('A');ao=bpy.data.objects.new('A',ad);bpy.context.scene.collection.objects.link(ao)
    bpy.context.view_layer.objects.active=ao;bpy.ops.object.mode_set(mode='EDIT')
    B=lambda k:Vector((J[k][0],-J[k][2],J[k][1]))
    ch={}
    for k,p in par.items(): ch.setdefault(p,[]).append(k)
    pref={'hips':'spine','chest':'neck1','spine':'chest'}
    for k in J:
        if k.endswith('_end'):continue
        e=ad.edit_bones.new(k);e.head=B(k);cs=ch.get(k,[]);t=pref.get(k) or next((x for x in cs if x.startswith(('nose',))),None) or (cs[0] if cs else None)
        e.tail=B(t) if t else e.head+Vector((0,0,.02*H))
        if (e.tail-e.head).length<1e-3: e.tail=e.head+Vector((0,-.01*H,0))
    for k in J:
        if not k.endswith('_end') and par[k]: ad.edit_bones[k].parent=ad.edit_bones[par[k]]
    bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.select_all(action='DESELECT');prox.select_set(True);ao.select_set(True);bpy.context.view_layer.objects.active=ao
    bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    pg=len(prox.vertex_groups);un=sum(1 for v in prox.data.vertices if not v.groups)
    if un: # repli : distance aux os
        segs=[(k,np.array(J[k]),np.array(J[pref.get(k) or (ch.get(k) or [k])[0]])) for k in J if not k.endswith('_end')]
        X=G(co(prox.data));D=[]
        for k,a,b in segs:
            d=b-a;t=np.clip(((X-a)@d)/max(d@d,1e-9),0,1);q=np.linalg.norm(X-(a+t[:,None]*d),axis=1)
            if k[-1]in'LR' and k[0]in'fhw': q=np.where(X[:,0]*(1 if k[-1]=='L' else -1)<-.01*H,q*4,q)
            D.append(q)
        W=1/(np.array(D).T+.004*H)**5;W/=W.sum(1,keepdims=True)
        full=un>len(prox.data.vertices)*.05
        if full: prox.vertex_groups.clear()
        mask=np.array([full or not v.groups for v in prox.data.vertices])
        for i,(k,_,_) in enumerate(segs):
            g=prox.vertex_groups.get(k) or prox.vertex_groups.new(name=k)
            for v in np.nonzero((W[:,i]>.02)&mask)[0]: g.add([int(v)],float(W[v,i]),'REPLACE')
    lods=[]
    N=len(me.polygons)
    for li,tg in enumerate(c.get('lod',[8000,2200])):
        q=o.copy();q.data=me.copy();q.name=f'LOD{li}';bpy.context.scene.collection.objects.link(q)
        bpy.ops.object.select_all(action='DESELECT');q.select_set(True);bpy.context.view_layer.objects.active=q
        if N>tg:
            d=q.modifiers.new('d','DECIMATE');d.ratio=tg/N;bpy.ops.object.modifier_apply(modifier='d')
        for p in q.data.polygons:p.use_smooth=True
        for g in prox.vertex_groups: q.vertex_groups.new(name=g.name)
        dt=q.modifiers.new('t','DATA_TRANSFER');dt.object=prox;dt.use_vert_data=True;dt.data_types_verts={'VGROUP_WEIGHTS'};dt.vert_mapping='POLYINTERP_NEAREST';dt.layers_vgroup_select_src='ALL';dt.layers_vgroup_select_dst='NAME'
        bpy.ops.object.modifier_apply(modifier='t')
        rg=Q[n].get('rigid')
        if rg:
            ids={i for i,m in enumerate(q.data.materials) if m and any(r in m.name for r in rg)}
            vs=sorted({v for p in q.data.polygons if p.material_index in ids for v in p.vertices})
            for g in q.vertex_groups: g.remove(vs)
            q.vertex_groups['spine'].add(vs,1,'REPLACE')
        bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL',limit=4);bpy.ops.object.vertex_group_normalize_all(lock_active=False)
        md=q.modifiers.new('A','ARMATURE');md.object=ao;q.parent=ao;lods.append(len(q.data.polygons))
    bpy.data.objects.remove(prox);bpy.data.objects.remove(o)
    ao['joints']=json.dumps({k:[round(x,4) for x in v] for k,v in J.items()});ao['parents']=json.dumps(par)
    bpy.ops.export_scene.gltf(filepath=f'work/rig/{n}.glb',export_yup=True,export_animations=False,export_skins=True,export_extras=True,export_image_format='AUTO',export_all_influences=False)
    print('OK',n,'unweighted',un,'groups',pg,'lods',lods,'mats',[(m.name) for m in bpy.data.objects['LOD0'].data.materials if m], os.path.getsize(f'work/rig/{n}.glb')//1000,'KB')
for n in sys.argv[1:]:
    try: run(n)
    except Exception as e:
        import traceback;print('ERR',n,repr(e),traceback.format_exc().replace('\n','|')[-400:])
