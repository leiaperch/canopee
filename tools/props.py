import bpy,sys,os,json,subprocess
from mathutils import Matrix
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../game/public/assets/props/');os.makedirs(OUT,exist_ok=True)
T=lambda u,h,tr=1500,lf=9999,**k:dict(src=f'obj/tree/{u}.glb',H=h,trunk=tr,leaf=lf,**k)
M=lambda n,sel,tri,H=None,**k:dict(src=f'ph/mod/{n}/{n}.gltf',sel=sel,tri=tri,H=H,**k)
C=dict(beech=T('0983d893',11,1100),oak=T('6468dd4d',11,1500),maple=T('b5e945e7',10,1200,2600),spruce=T('a50a5df3',15,1200),fir=T('3f39aa54',13,500,2560),pine=T('d45218a3',15,900),birch=T('aa842dff',11,700,2400),willow=T('422de237',9,700,3200),
datepalm=T('11acf710',9,700,2600),coconut=T('26e787f2',11,700,2800),curlypalm=T('00f2b57d',6,500,2400),banana=T('85695b82',3.6,400,2000),bamboo=T('a02bf0e3',7,420,1760),acacia=T('bb14c2bb',7.5,1600),baobab=T('fd659920',10,2600),joshua=T('cb75d804',4.5,900),cactus=T('d98fcb48',3.2,1200,400),cactus2=T('e7ba6d44',2.8,1300,400),tropical=T('2fa12ba0',1.1,700),tropical2=T('e5afe9e2',1.6,500,1300),fernbig=T('38531afd',.8,560),juniper=T('e74c7156',4,500),
boulder=M('boulder_01',None,700,1.2,nor=1),slab=M('namaqualand_boulder_02',None,700,1.0,nor=1),rockA=M('rock_moss_set_01',['rock01'],650,1.5,nor=1),rockB=M('rock_moss_set_01',['rock04'],650,1.8,nor=1),rockC=M('rock_moss_set_01',['rock05'],650,1.2,nor=1),
fern=M('fern_02',['02_b'],500,.5),shrub=M('shrub_02',['02_b'],900,1.2),shrub2=M('shrub_02',['02_d'],900,1.2),anthurium=M('anthurium_botany_01',['01_b'],700,.6),calathea=M('calathea_orbifolia_01',['01_a'],700,.6),bush=M('wild_rooibos_bush',['bush_b'],900,.7),
log=M('dead_tree_trunk',None,600,None,scale=1.4,nor=1),stump=M('tree_stump_01',None,600,.55,nor=1),bench=M('painted_wooden_bench',None,600,.88,nor=1),trash=M('metal_trash_can',['trash_can','an_handle_left','n_handle_right'],700,.95,skip=['rust','lid']),lamp=M('street_lamp_01',None,900,4.2),picnic=M('wooden_picnic_table',None,900,.76),cart=M('CoffeeCart_01',None,5000,1.9),tableset=M('outdoor_table_chair_set_01',None,2400,.92),crate=M('wooden_crate_01',None,500,.45))
def run(n):
    c=C[n];bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=c['src']);obs=[o for o in bpy.data.objects if o.type=='MESH' and 'Icosphere' not in o.name]
    if c.get('sel'): obs=[o for o in obs if any(s in o.name for s in c['sel']) and not any(s in o.name for s in c.get('skip',[]))]
    tot=sum(len(o.data.polygons) for o in obs);rep=[]
    for o in list(bpy.data.objects):
        if o not in obs and o.type=='MESH': bpy.data.objects.remove(o)
    for o in obs:
        me=o.data.copy();o.data=me;me.transform(o.matrix_world);o.parent=None;o.matrix_world=Matrix.Identity(4)
    for o in obs:
        me=o.data;import bmesh;bm=bmesh.new();bm.from_mesh(me)
        leaf=False
        mt=me.materials[0] if len(me.materials) else None
        if 'trunk' in c:
            img=next((x.image for x in mt.node_tree.nodes if x.type=='TEX_IMAGE' and x.image),None);leaf=mt.surface_render_method=='BLENDED' or any(l.to_socket.name=='Alpha' for l in mt.node_tree.links) or (mt.name!='Tree_0Mat')
            tg=c['leaf'] if leaf else c['trunk']
            nl=sum(len(q.data.polygons) for q in obs if q.data.materials[0].name!='Tree_0Mat')
            ratio=min(1,tg/(nl if leaf else len(me.polygons)))
        else: ratio=min(1,c['tri']/tot)
        if leaf and ratio<1: # retire des cartes entieres
            import random;random.seed(3);bm.faces.ensure_lookup_table();bmesh.ops.remove_doubles(bm,verts=bm.verts[:],dist=1e-5);seen=set();kill=[]
            for f in bm.faces:
                if f.index in seen: continue
                st=[f];seen.add(f.index);isl=[]
                while st:
                    a=st.pop();isl.append(a)
                    for e in a.edges:
                        for g in e.link_faces:
                            if g.index not in seen: seen.add(g.index);st.append(g)
                if random.random()>ratio: kill+=isl
            if len(kill)<len(bm.faces)*.9: bmesh.ops.delete(bm,geom=kill,context='FACES')
            bm.to_mesh(me);bm.free()
        else:
            bmesh.ops.remove_doubles(bm,verts=bm.verts[:],dist=1e-5);bm.to_mesh(me);bm.free()
            if ratio<1:
                bpy.context.view_layer.objects.active=o;d=o.modifiers.new('d','DECIMATE');d.ratio=ratio
                bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.ops.object.modifier_apply(modifier='d')
        if me.has_custom_normals:
            bpy.context.view_layer.objects.active=o;bpy.ops.mesh.customdata_custom_splitnormals_clear()
        for p in o.data.polygons:p.use_smooth=True
        rep.append((mt.name if mt else '',len(o.data.polygons),leaf))
        # materiaux : on retire metal/rough/normal pour les feuilles
        for m in o.data.materials:
            nt=m.node_tree;b=next(x for x in nt.nodes if x.type=='BSDF_PRINCIPLED')
            for l in list(nt.links):
                if l.to_node==b and l.to_socket.name in(['Metallic','Roughness','Emission Color','Coat Weight']+([] if c.get('nor') else ['Normal'])): nt.links.remove(l)
            b.inputs['Metallic'].default_value=0;b.inputs['Roughness'].default_value=.85
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs:o.select_set(True)
    bpy.context.view_layer.objects.active=obs[0]
    if len(obs)>1: bpy.ops.object.join()
    o=bpy.context.view_layer.objects.active;me=o.data;v=[p.co for p in me.vertices];a=[min(p[i] for p in v) for i in range(3)];b=[max(p[i] for p in v) for i in range(3)]
    if 'trunk' in c: # centre sur la base du tronc
        lo=[p for p in v if p[2]<a[2]+.04*(b[2]-a[2])];cx=sum(p[0] for p in lo)/len(lo);cy=sum(p[1] for p in lo)/len(lo)
    else: cx=(a[0]+b[0])/2;cy=(a[1]+b[1])/2
    me.transform(Matrix.Translation((-cx,-cy,-a[2])));s=c['H']/(b[2]-a[2]) if c.get('H') else c.get('scale',1);me.transform(Matrix.Scale(s,4))
    t=f'work/prop/{n}.glb';bpy.ops.export_scene.gltf(filepath=t,export_yup=True,export_animations=False,use_selection=False)
    r=subprocess.run(['node','eval/node_modules/@gltf-transform/cli/bin/cli.js','optimize',t,OUT+n+'.glb','--texture-size',str(c.get('ts',512)),'--texture-compress','webp','--compress','meshopt','--simplify','false','--palette','false','--join','true','--flatten','true','--instance','false','--weld','false'],capture_output=True,text=True)
    print('OK' if r.returncode==0 else 'ERR',n,'size',[round((b[i]-a[i])*s,1) for i in range(3)],rep,os.path.getsize(OUT+n+'.glb')//1000 if r.returncode==0 else (r.stdout+r.stderr)[-300:])
if __name__=='__main__':
    for n in sys.argv[1:]:
        try: run(n)
        except Exception as e:
            import traceback;print('ERR',n,traceback.format_exc()[-400:])
