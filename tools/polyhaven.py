import json,urllib.request,os
from concurrent.futures import ThreadPoolExecutor
def J(u): return json.load(urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'zoo-build'}),timeout=60))
def D(u,p):
    os.makedirs(os.path.dirname(p),exist_ok=True)
    if not os.path.exists(p): open(p,'wb').write(urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'zoo-build'}),timeout=100).read())
T='leafy_grass sparse_grass forrest_ground_01 coast_sand_01 sandy_gravel_02 snow_02 brown_mud_leaves_01 rock_ground_02 patterned_brick_floor pavement_02 concrete_floor_02 weathered_brown_planks wood_planks clay_roof_tiles_02 roof_slates_02 thatch_roof_angled beige_wall_001 corrugated_iron_02 rock_wall_10 red_brick_03 rock_face_03 pine_bark'.split()
M='boulder_01 rock_moss_set_01 namaqualand_boulder_02 fern_02 shrub_02 shrub_03 shrub_04 wooden_picnic_table metal_trash_can street_lamp_01 painted_wooden_bench CoffeeCart_01 wooden_crate_01 outdoor_table_chair_set_01 weed_plant_02 dead_tree_trunk tree_stump_01 anthurium_botany_01 calathea_orbifolia_01 potted_plant_04 wild_rooibos_bush quiver_tree_02 pachira_aquatica_01'.split()
def tex(n):
    try:
        f=J('https://api.polyhaven.com/files/'+n)
        for k,s in(('Diffuse','d'),('nor_gl','n'),('arm','a')):
            if k in f: D(f[k]['1k']['jpg']['url'],f'tex/{n}_{s}.jpg')
        return n,'ok',[k for k in f][:12] if 'arm' not in f else ''
    except Exception as e: return n,str(e)
def mod(n):
    try:
        f=J('https://api.polyhaven.com/files/'+n)['gltf']['1k']['gltf']
        D(f['url'],f'mod/{n}/{n}.gltf')
        for p,i in f['include'].items(): D(i['url'],f'mod/{n}/{p}')
        return n,'ok'
    except Exception as e: return n,str(e)
with ThreadPoolExecutor(12) as p:
    a=[p.submit(tex,n) for n in T]+[p.submit(mod,n) for n in M]
    for x in a: print(*x.result(),end='; ')
