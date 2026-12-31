import bpy,sys,math,json,os
from mathutils import Matrix,Vector
RB=os.environ.get('ROCKETBOX','microsoft-rocketbox/Assets/')+'Animals/'
# name:(src, rotation about up in deg to face +Z(gltf), real height m (total bbox) or ('L',length), opts)
C=json.load(open('animals.json'))
def run(n):
    c=C[n];bpy.ops.wm.read_factory_settings(use_empty=True)
    if c['src'].endswith('.fbx'):
        bpy.ops.preferences.addon_enable(module='io_scene_fbx');bpy.ops.import_scene.fbx(filepath=RB+c['src'])
    else: bpy.ops.import_scene.gltf(filepath='obj/raw/'+c['src']+'.glb')
    sc=bpy.context.scene;sc.frame_set(c.get('frame',0))
    if c.get('rest'):
        for o in bpy.data.objects:
            if o.type=='ARMATURE': o.data.pose_position='REST'
    dg=bpy.context.evaluated_depsgraph_get();new=[]
    for o in list(sc.objects):
        if o.type!='MESH':continue
        mats=[s.material.name if s.material else '' for s in o.material_slots]
        nm=o.name+'|'+','.join(mats)
        if 'Icosphere' in nm or any(k in nm for k in c.get('drop',[])) or (c.get('keep') and not any(k in nm for k in c['keep'])): continue
        e=o.evaluated_get(dg);me=bpy.data.meshes.new_from_object(e,depsgraph=dg);me.transform(o.matrix_world)
        if o.matrix_world.determinant()<0: me.flip_normals()
        q=bpy.data.objects.new('m_'+o.name,me);new.append((nm,len(me.polygons),q))
    for o in list(sc.objects): bpy.data.objects.remove(o)
    for _,_,q in new: sc.collection.objects.link(q);q.select_set(True)
    bpy.context.view_layer.objects.active=new[0][2]
    if len(new)>1: bpy.ops.object.join()
    o=bpy.context.object;me=o.data;me.transform(Matrix.Rotation(math.radians(c.get('pitch',0)),4,'X'));me.transform(Matrix.Rotation(math.radians(c.get('rot',0)),4,'Z'))
    if c.get('pca',1):
        import numpy as np
        P=np.empty(len(me.vertices)*3);me.vertices.foreach_get('co',P);P=P.reshape(-1,3)[:,:2];P=P-P.mean(0)
        w,V=np.linalg.eigh(P.T@P);d=V[:,1];ang=math.atan2(d[1],d[0]);t=math.pi/2-ang
        t=(t+math.pi/2)%math.pi-math.pi/2;me.transform(Matrix.Rotation(t+math.pi*c.get('flip',0)+math.radians(c.get('yaw',0)),4,'Z'))
    def bb():
        v=[p.co for p in me.vertices];return [min(p[i] for p in v) for i in range(3)],[max(p[i] for p in v) for i in range(3)]
    a,b=bb()
    s=c['L']/(b[1]-a[1]) if 'L' in c else c['H']/(b[2]-a[2])
    me.transform(Matrix.Translation((-(a[0]+b[0])/2,-(a[1]+b[1])/2,-a[2])));me.transform(Matrix.Scale(s,4));me.transform(Matrix.Translation((0,0,c.get('dz',0))));me.update()
    if c.get('mirror'): # keep half x>0 (sign) and mirror
        import bmesh
        bm=bmesh.new();bm.from_mesh(me);sg=c['mirror'];cut=c.get('cut',0);[setattr(v.co,'x',v.co.x-sg*cut) for v in bm.verts]
        bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=(0,0,0),plane_no=(-sg,0,0),clear_outer=True)
        g=bmesh.ops.duplicate(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:])['geom']
        vs=[x for x in g if isinstance(x,bmesh.types.BMVert)];fs=[x for x in g if isinstance(x,bmesh.types.BMFace)]
        for v in vs: v.co.x*=-1
        bmesh.ops.reverse_faces(bm,faces=fs);bmesh.ops.remove_doubles(bm,verts=bm.verts[:],dist=0.004);bm.to_mesh(me);bm.free()
    for m in me.materials:
        if m: m.use_backface_culling=False
    if c['src'].endswith('.fbx'):
        import glob
        d=RB+c['src'].split('/')[0]+'/Textures/';ci=glob.glob(d+'*color.tga')[0];ni=glob.glob(d+'*normal.tga')
        m=bpy.data.materials.new(n);m.use_nodes=True;nt=m.node_tree;b=nt.nodes['Principled BSDF'];t=nt.nodes.new('ShaderNodeTexImage');t.image=bpy.data.images.load(ci);nt.links.new(t.outputs[0],b.inputs['Base Color'])
        if ni:
            t2=nt.nodes.new('ShaderNodeTexImage');t2.image=bpy.data.images.load(ni[0]);t2.image.colorspace_settings.name='Non-Color';q=nt.nodes.new('ShaderNodeNormalMap');nt.links.new(t2.outputs[0],q.inputs['Color']);nt.links.new(q.outputs[0],b.inputs['Normal'])
        me.materials.clear();me.materials.append(m)
        for p in me.polygons:p.material_index=0
    bpy.data.orphans_purge(do_recursive=True)
    bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(f'work/norm/{n}.blend'))
    bpy.ops.export_scene.gltf(filepath=f'work/norm/{n}.glb',export_yup=True,export_animations=False,export_image_format='JPEG')
    a,b=bb();print('OK',n,'size',[round(b[i]-a[i],2) for i in range(3)],'faces',len(me.polygons),[(x[0][:50],x[1]) for x in new[:8]],len(new),'mats',len(me.materials))
for n in sys.argv[1:]:
    try: run(n)
    except Exception as e: print('ERR',n,repr(e))
