from PIL import Image;import numpy as np,os
A=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../game/public/assets/tex/');os.makedirs(A,exist_ok=True)
L=['leafy_grass','sparse_grass','forrest_ground_01','coast_sand_01','sandy_gravel_02','snow_02','brown_mud_leaves_01','rock_ground_02','patterned_brick_floor','pavement_02','concrete_floor_02','weathered_brown_planks']
o=lambda n,k,s:Image.open(f'ph/tex/{n}_{k}.jpg').convert('RGB').resize((s,s),Image.LANCZOS)
S=512;d=Image.new('RGB',(S,S*len(L)));n=Image.new('RGB',(S,S*len(L)))
for i,x in enumerate(L):
    d.paste(o(x,'d',S),(0,S*i));N=np.array(o(x,'n',S));R=np.array(o(x,'a',S));N[...,2]=R[...,1];n.paste(Image.fromarray(N),(0,S*i));print(i,x,np.array(o(x,'d',S)).mean((0,1)).round())
d.save(A+'ground_d.webp',quality=82,method=6);n.save(A+'ground_n.webp',quality=80,method=6)
for x in ['beige_wall_001','wood_planks','weathered_brown_planks','clay_roof_tiles_02','roof_slates_02','thatch_roof_angled','corrugated_iron_02','rock_wall_10','red_brick_03','rock_face_03','pine_bark','concrete_floor_02']:
    o(x,'d',512).save(A+x+'_d.webp',quality=82,method=6);o(x,'n',512).save(A+x+'_n.webp',quality=80,method=6);o(x,'a',256).save(A+x+'_a.webp',quality=75,method=6)
