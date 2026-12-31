# Textures : dilatation hors ilots UV, reduction, webp, materiaux simplifies -> GLB final + meshopt
import sys,json,io,struct,os,subprocess
import numpy as np
from PIL import Image,ImageDraw
from scipy import ndimage
CS=int(os.environ.get('CS',1024));OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../game/public/assets/animals/')
os.makedirs(OUT,exist_ok=True);os.makedirs('work/tex',exist_ok=True)
FAST=json.load(open('packcfg.json'))
def load(p):
    b=open(p,'rb').read();jl=struct.unpack('<I',b[12:16])[0];return json.loads(b[20:20+jl]),bytearray(b[28+jl:])
def acc(g,B,i):
    a=g['accessors'][i];bv=g['bufferViews'][a['bufferView']];o=bv.get('byteOffset',0)+a.get('byteOffset',0)
    T={5121:np.uint8,5123:np.uint16,5125:np.uint32,5126:np.float32}[a['componentType']];n={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']]
    return np.frombuffer(bytes(B[o:o+a['count']*n*T().nbytes]),T).reshape(-1,n)
def run(n):
    g,B=load(f'work/rig/{n}.glb');cfg=FAST.get(n,{})
    cs=cfg.get('cs',CS);new=[];texs=[]
    used={}
    for m in g['meshes']:
        for p in m['primitives']:
            for k in list(p['attributes']):
                if k.startswith(('TANGENT','TEXCOORD_1','TEXCOORD_2')) or (k.startswith('COLOR') and not (cfg.get('vcol') and k=='COLOR_0')): del p['attributes'][k]
            if 'TEXCOORD_0' in p['attributes']: used.setdefault(p.get('material',0),[]).append(p)
    def img(ti):
        im=g['images'][g['textures'][ti].get('source',g['textures'][ti].get('extensions',{}).get('EXT_texture_webp',{}).get('source'))];bv=g['bufferViews'][im['bufferView']];o=bv.get('byteOffset',0);return Image.open(io.BytesIO(bytes(B[o:o+bv['byteLength']])))
    for mi,m in enumerate(g['materials']):
        pb=m.get('pbrMetallicRoughness',{});r=dict(name=m['name'],roughness=cfg.get('rough',.82),color=pb.get('baseColorFactor',[.8,.8,.8,1])[:3])
        nm=m['name'].lower()
        eye=any(k in nm for k in('eye','iris','pupil','ojos','glass','07_-','material.005','lambert1')) or (n in('lion','gorilla') and nm in('material' if n=='lion' else 'material.001',)) or nm=='material_0'
        if eye: r['roughness']=.12
        alpha=False
        if 'baseColorTexture' in pb:
            I=img(pb['baseColorTexture']['index'])
            alpha=I.mode in('RGBA','LA') and m.get('alphaMode','OPAQUE')!='OPAQUE' and np.asarray(I.convert('RGBA'))[...,3].min()<200
            I=I.convert('RGBA' if alpha else 'RGB');s=min(cs,max(I.size)) if not eye else 256
            I=I.resize((s,s),Image.LANCZOS)
            if not alpha:
                M=Image.new('L',(s,s));d=ImageDraw.Draw(M)
                for p in used.get(mi,[]):
                    uv=acc(g,B,p['attributes']['TEXCOORD_0']);ix=acc(g,B,p['indices']).reshape(-1,3);uv=(uv-np.floor(uv.min(0)) if uv.min()<-.01 or uv.max()>1.01 else uv)*s
                    for t in ix: d.polygon([tuple(uv[q]) for q in t],fill=255)
                k=np.asarray(M)>0
                if .02<k.mean()<.995:
                    er=ndimage.binary_erosion(k,iterations=cfg.get('erode',1));idx=ndimage.distance_transform_edt(~er,return_distances=False,return_indices=True)
                    I=Image.fromarray(np.asarray(I)[idx[0],idx[1]])
            a=np.asarray(I).astype(np.float32)
            if 'gain' in cfg and not eye: a[...,:3]=255*np.clip((a[...,:3]/255*np.array(cfg['gain'])),0,1)**cfg.get('gamma',1)
            if 'sat' in cfg and not eye: l=a[...,:3].mean(-1,keepdims=True);a[...,:3]=np.clip(l+(a[...,:3]-l)*cfg['sat'],0,255)
            I=Image.fromarray(a.astype(np.uint8));f=f'work/tex/{n}_{mi}.webp';I.save(f,quality=86,method=5);r['map']=f
        if 'normalTexture' in m and not eye:
            N=img(m['normalTexture']['index']).convert('RGB');s=min(cs//2,max(N.size));f=f'work/tex/{n}_{mi}n.webp';N.resize((s,s),Image.LANCZOS).save(f,quality=90,method=5);r['normal']=f
        r['alpha']=alpha;new.append(r)
    # reconstruit
    out={'asset':g['asset'],'scene':0,'scenes':g['scenes'],'nodes':g['nodes'],'meshes':g['meshes'],'skins':g['skins'],'accessors':g['accessors'],'materials':[],'textures':[],'images':[],'bufferViews':[],'buffers':[],'samplers':[{'magFilter':9729,'minFilter':9987,'wrapS':10497,'wrapT':10497}],'extensionsUsed':['EXT_texture_webp'],'extensionsRequired':['EXT_texture_webp']}
    data=bytearray();mp={}
    def put(b):
        while len(data)%4:data.append(0)
        out['bufferViews'].append({'buffer':0,'byteOffset':len(data),'byteLength':len(b)});data.extend(b);return len(out['bufferViews'])-1
    for a in out['accessors']:
        i=a['bufferView']
        if i not in mp: bv=g['bufferViews'][i];o=bv.get('byteOffset',0);mp[i]=put(bytes(B[o:o+bv['byteLength']]))
        a['bufferView']=mp[i]
    def tex(f):
        out['images'].append({'mimeType':'image/webp','bufferView':put(open(f,'rb').read())});out['textures'].append({'sampler':0,'extensions':{'EXT_texture_webp':{'source':len(out['images'])-1}}});return len(out['textures'])-1
    for r in new:
        m={'name':r['name'],'pbrMetallicRoughness':{'metallicFactor':0,'roughnessFactor':r['roughness'],'baseColorFactor':([1,1,1,1] if 'map' in r else r['color']+[1])}}
        if 'map' in r: m['pbrMetallicRoughness']['baseColorTexture']={'index':tex(r['map'])}
        if 'normal' in r: m['normalTexture']={'index':tex(r['normal']),'scale':cfg.get('nscale',1)}
        if r['alpha']: m['alphaMode']='MASK';m['alphaCutoff']=.4;m['doubleSided']=True
        if cfg.get('double'): m['doubleSided']=True
        out['materials'].append(m)
    while len(data)%4:data.append(0)
    out['buffers']=[{'byteLength':len(data)}];js=json.dumps(out).encode();js+=b' '*(-len(js)%4)
    t=f'work/tex/{n}.glb';open(t,'wb').write(struct.pack('<III',0x46546C67,2,28+len(js)+len(data))+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(data),0x004E4942)+data)
    r=subprocess.run(['node','eval/node_modules/@gltf-transform/cli/bin/cli.js','meshopt',t,OUT+n+'.glb','--level','medium'],capture_output=True,text=True)
    print('OK',n,os.path.getsize(t)//1000,'->',os.path.getsize(OUT+n+'.glb')//1000 if r.returncode==0 else r.stderr[-300:],[(x['name'],x['roughness'],'map' in x,x['alpha']) for x in new])
for n in sys.argv[1:]:
    try: run(n)
    except Exception as e:
        import traceback;print('ERR',n,traceback.format_exc()[-500:])
