// Terrain : matières mélangées par pixel, bassins creusés, allées, herbe animée, eau.
import * as THREE from 'three';
import { U, NOISE, SKYF, hash, clamp, smooth, lerp } from './common.js';
import { N, CELL, SUBS, PATHS } from '../sim/data.js';
import { D4, ix, inb } from '../sim/build.js';
export const SIZE = N * CELL; const WM = N * 2, HM = SIZE;
export const WATER_Y = -0.16;
const vn2 = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, h = (a, b) => hash(a * 57.31 + b * 131.7), u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return lerp(lerp(h(i, j), h(i + 1, j), u), lerp(h(i, j + 1), h(i + 1, j + 1), u), v); };
export const hill = (x, z) => { const dx = Math.max(-x, 0, x - SIZE), dn = Math.max(-z, 0), ds = Math.max(z - SIZE - 44, 0); const d = Math.hypot(dx, dn, ds); const k = smooth(14, 170, d); return k * (6 + 26 * vn2(x * 0.011 + 3, z * 0.011 + 8)) + smooth(6, 60, d) * 1.6 * vn2(x * 0.05, z * 0.05); };

const LAY = `
uniform highp sampler2DArray tGd; uniform highp sampler2DArray tGn; uniform float uSnow; uniform float uWet; uniform vec3 uSeason;
const vec3 LT[12]=vec3[12](vec3(.50,.80,.36),vec3(1.15,1.35,1.1),vec3(.62,.60,.50),vec3(1.55,1.45,1.25),vec3(1.05,1.05,1.05),vec3(1.9,1.95,2.05),vec3(.75,.7,.68),vec3(1.,.98,.95),vec3(1.25,1.2,1.12),vec3(1.15,1.12,1.08),vec3(1.),vec3(1.05,1.,.95));
const float LS[12]=float[12](.34,.30,.24,.30,.34,.22,.28,.20,.36,.30,.25,.34);
float macro(vec2 p){ return vn(p*.043)*.6+vn(p*.13+7.)*.3+vn(p*.41)*.1; }
void lay(float l,vec2 p,out vec3 c,out vec3 n,float s){ int i=int(l+.5); vec2 uv=p*LS[i]*s; c=texture(tGd,vec3(uv,l)).rgb*LT[i]; n=texture(tGn,vec3(uv,l)).rgb; if(i==0) c*=uSeason; }`;
export class Ground {
  constructor(scene, assets) {
    this.scene = scene; this.a = assets;
    this.w0 = new Uint8Array(WM * WM * 4); this.w1 = new Uint8Array(WM * WM * 4); this.hg = new Float32Array(HM * HM * 2); const hf = new Uint16Array(HM * HM * 4); this.hf = hf;
    const T = (d, n, ty) => { const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat, ty); t.minFilter = t.magFilter = THREE.LinearFilter; return t; };
    this.tW0 = T(this.w0, WM, THREE.UnsignedByteType); this.tW1 = T(this.w1, WM, THREE.UnsignedByteType); this.tH = T(hf, HM, THREE.HalfFloatType);
    this.gu = { tGd: { value: assets.gd }, tGn: { value: assets.gn }, tW0: { value: this.tW0 }, tW1: { value: this.tW1 }, tH: { value: this.tH }, ...U };
    const l = []; for (let x = -340; x < 0; x += 17) l.push(x); const seg = 152; for (let i = 0; i <= seg; i++) l.push((i / seg) * SIZE); for (let x = SIZE + 17; x <= SIZE + 340; x += 17) l.push(x); const n = l.length, pos = new Float32Array(n * n * 3), idx = [];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = (j * n + i) * 3; pos[k] = l[i]; pos[k + 2] = l[j]; pos[k + 1] = hill(l[i], l[j]); if (i < n - 1 && j < n - 1) { const a = j * n + i; idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }); m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.gu);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vGN; uniform sampler2D tH;').replace('#include <begin_vertex>', `vec3 transformed=position; vGN=normal; if(position.x>=0.&&position.z>=0.&&position.x<=${SIZE}.&&position.z<=${SIZE}.) transformed.y+=textureLod(tH,position.xz/${SIZE}.,0.).r; vW=transformed;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; varying vec3 vGN; uniform sampler2D tW0,tW1,tH; uniform float uTime; uniform vec3 uSun; vec3 gN; float gR; float gC; ${NOISE}${LAY}
float caus(vec2 p){ float t=uTime*.55; mat2 m=mat2(-.7,.71,-.71,-.7); vec2 q=p*1.15; float a=1.; for(int i=0;i<3;i++){ q=m*q*1.12; a=min(a,length(.5-fract(q+vec2(t*.31,t*.23)*float(i+1)*.6))); } return pow(a*2.,3.)*2.6; }`)
        .replace('#include <map_fragment>', `
 vec2 P=vW.xz; float nn=vn(P*.9)*.6+vn(P*3.1)*.4; vec2 wp=(P+(vec2(vn(P*.55+3.),vn(P*.55+41.))-.5)*1.9)/${SIZE}.; vec4 a=texture2D(tW0,wp), b=texture2D(tW1,wp); float w[8]; w[0]=a.r; w[1]=a.g; w[2]=a.b; w[3]=a.a; w[4]=b.r; w[5]=b.g; w[6]=b.b; w[7]=b.a;
 float mc=macro(P); float out0=step(0.,min(min(P.x,P.y),min(${SIZE}.-P.x,${SIZE}.-P.y))); w[1]+=w[0]*smoothstep(.56,.78,mc)*.75*(1.-w[2]); w[2]+=(1.-out0)*smoothstep(.42,.6,vn(P*.02+5.))*1.2;
 vec4 hg=texture2D(tH,P/${SIZE}.); float hh=out0*hg.r; float under=smoothstep(-.06,-.34,hh); vec2 e=vec2(1./${HM}.,0.); vec3 bn=normalize(vec3(texture2D(tH,P/${SIZE}.-e.xy).r-texture2D(tH,P/${SIZE}.+e.xy).r,2.,texture2D(tH,P/${SIZE}.-e.yx).r-texture2D(tH,P/${SIZE}.+e.yx).r)*vec3(out0,1.,out0)+vec3(vGN.x,0.,vGN.z)*(1.-out0)*2.);
 w[6]+=smoothstep(.02,-.12,hh)*.9*(1.-w[5])*(1.-w[3]); w[4]+=under*.7; w[7]+=smoothstep(.93,.80,bn.y)*1.1*(1.-under*.5);
 int i0=0,i1=1; float m0=-1.,m1=-1.; for(int i=0;i<8;i++){ float v=w[i]; if(v>m0){ m1=m0; i1=i0; m0=v; i0=i; } else if(v>m1){ m1=v; i1=i; } }
 vec3 c0,c1,n0,n1; lay(float(i0),P,c0,n0,1.); { vec3 cc,nc; lay(float(i0),P.yx,cc,nc,.31); c0=mix(c0,cc,.38); } vec3 col=c0, nm=n0; if(m1>.04){ lay(float(i1),P,c1,n1,1.); float k=clamp((m1-m0)*2.2+.5+(dot(c1-c0,vec3(.33)))*1.2+(nn-.5)*.5,0.,1.); col=mix(c0,c1,k); nm=mix(n0,n1,k); }
 col*=.80+.42*mc; 
 float sn=uSnow*smoothstep(.22,.55,nn*.5+bn.y*.45)*(1.-under); col=mix(col,vec3(.80,.84,.90),sn); nm=mix(nm,vec3(.5,.5,.95),sn*.75);
 float wet=max(uWet*.75,smoothstep(.10,-.1,hh)*out0); col*=mix(1.,.55,wet*(1.-sn)); gR=mix(nm.b,.42,wet*.8*(1.-sn)); float pud=uWet*smoothstep(.62,.72,vn(P*.33+9.))*(1.-sn)*(1.-w[0]*.8); gR=mix(gR,.06,pud); nm=mix(nm,vec3(.5,.5,0.),pud);
 gC=under*caus(P)*smoothstep(-.1,.25,uSun.y); vec2 t2=(nm.rg*2.-1.)*1.05; gN=normalize(bn+vec3(t2.x,0.,-t2.y)); diffuseColor.rgb=col; `)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR<.5&&uWet>.05?clamp(gR,.05,1.):max(gR,.78);').replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(gN,0.)).xyz);')
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n#if NUM_DIR_LIGHTS>0\n reflectedLight.directDiffuse*=1.+gC;\n#endif');
    }; this.mesh = new THREE.Mesh(g, m); this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; scene.add(this.mesh);
    // allées
    const pm = new THREE.MeshStandardMaterial({ roughness: 1 }); pm.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.gu); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aL; attribute float aE; varying float vL; varying float vE; varying vec3 vW;').replace('#include <begin_vertex>', 'vec3 transformed=position; vL=aL; vE=aE; vW=position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vL; varying float vE; varying vec3 vW; float gR; vec3 gN; ${NOISE}${LAY}`).replace('#include <map_fragment>', `vec3 c,n; vec2 P=vW.xz; lay(vL,P,c,n,1.); c*=.82+.36*macro(P); float ed=smoothstep(.45,1.,vE); c*=1.-ed*.22*(.6+vn(P*3.)); float sn=uSnow*smoothstep(.25,.6,vn(P*.9)+ed*.3)*.8; c=mix(c,vec3(.78,.82,.88),sn); c*=mix(1.,.6,uWet*(1.-sn)); float pud=uWet*smoothstep(.6,.72,vn(P*.45+2.))*(1.-sn); gR=mix(mix(n.b,.4,uWet*.7),.05,pud); vec2 t2=(n.rg*2.-1.)*(1.-pud); gN=normalize(vec3(t2.x,1.,-t2.y)); diffuseColor.rgb=c;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(gR,.05,1.);').replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(gN,0.)).xyz);');
    }; this.path = new THREE.Mesh(new THREE.BufferGeometry(), pm); this.path.receiveShadow = true; this.path.frustumCulled = false; scene.add(this.path);
    this.curb = new THREE.InstancedMesh(new THREE.BoxGeometry(CELL + 0.14, 0.16, 0.14), assets.std('concrete_floor_02', { color: 0xd8d4ca, k: 0.5 }), 5000); this.curb.receiveShadow = true; this.curb.frustumCulled = false; this.curb.count = 0; scene.add(this.curb);
    this.makeGrass(); this.water = new Water(this); this.basins = new Map();
  }
  makeGrass() {
    const B = 6, S = 3, v = [], id = [], h = []; let k = 0; for (let b = 0; b < B; b++) { const a = b * 2.4 + 0.3, r = 0.06 + 0.2 * hash(b + 3), bx = Math.cos(a * 1.7) * r, bz = Math.sin(a * 1.7) * r, w = 0.026 + 0.014 * hash(b), H = 0.6 + 0.4 * hash(b + 9), le = 0.18 + 0.28 * hash(b + 5); for (let i = 0; i <= S; i++) { const t = i / S, ww = w * (1 - t * t), y = H * t, o = le * t * t; for (const q of i === S ? [0] : [-1, 1]) { v.push(bx + Math.cos(a) * o - Math.sin(a) * ww * q, y, bz + Math.sin(a) * o + Math.cos(a) * ww * q); h.push(b); } } for (let i = 0; i < S - 1; i++) id.push(k, k + 1, k + 2, k + 2, k + 1, k + 3), k += 2; id.push(k, k + 1, k + 2); k += 3; }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(v.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(id); this.gg = g;
    const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.75 }); this.gTile = { value: 60 }; m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.gu, { uTile: this.gTile }); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aO; uniform sampler2D tH,tW0; uniform float uTile,uTime,uWind; uniform vec3 uFoc; uniform vec3 uCam; varying float vT; varying vec2 vP; varying float vDry; ${NOISE}`)
        .replace('#include <begin_vertex>', `vec2 o=aO.xy*uTile; vec2 c0=uFoc.xz-uTile*.5; vec2 P=c0+mod(o-c0,uTile); vec4 hg=textureLod(tH,P/${SIZE}.,0.); vec4 w=textureLod(tW0,P/${SIZE}.,0.); float inz=step(0.,min(min(P.x,P.y),min(${SIZE}.-P.x,${SIZE}.-P.y))); vDry=w.g/(w.r+w.g+.01);
 float L=mix(0.,hg.g,inz)*(.55+.75*vn(P*.21))*(.75+.5*aO.z); vec2 dd=abs(P-uFoc.xz)/uTile*2.; L*=smoothstep(1.,.72,max(dd.x,dd.y)); L*=step(.10,L);
 float ca=cos(aO.w),sa=sin(aO.w); vec3 q=vec3(position.x*ca-position.z*sa,position.y,position.x*sa+position.z*ca); vT=position.y; vP=P; float gu=sin(uTime*1.5+P.x*.22+P.y*.17)+.5*sin(uTime*3.3+P.x*.7); q.x+=gu*uWind*.11*position.y*position.y; q.z+=gu*uWind*.05*position.y*position.y; vec3 transformed=vec3(P.x,hg.r,P.y)+q*vec3(.75+L*.5,L,.75+L*.5)*step(.001,L);`)
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normalize(vec3(position.x*.5,1.,position.z*.5));');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vT; varying vec2 vP; varying float vDry; uniform vec3 uSun; ${NOISE}${LAY}`).replace('#include <map_fragment>', `float mc=macro(vP); vec3 g=mix(vec3(.060,.098,.022),vec3(.235,.315,.075),vT*(.6+.5*vn(vP*1.7)))*uSeason; vec3 dr=mix(vec3(.12,.10,.04),vec3(.40,.33,.15),vT); g=mix(g,dr,clamp(vDry*.8+smoothstep(.56,.8,mc)*.55,0.,.9)); g*=.8+.42*mc; g=mix(g,vec3(.82,.86,.92),uSnow*smoothstep(.2,.9,vT)*.85); diffuseColor.rgb=g*mix(1.,.75,uWet);`)
        .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz+normal*.35);').replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n#if NUM_DIR_LIGHTS>0\n reflectedLight.directDiffuse+=diffuseColor.rgb*directionalLights[0].color*pow(max(dot(-directionalLights[0].direction,geometryViewDir),0.),4.)*.35*vT;\n reflectedLight.directDiffuse*=.45+.6*vT; reflectedLight.indirectDiffuse*=.5+.55*vT;\n#endif`);
    }; this.grass = new THREE.Mesh(g, m); this.grass.frustumCulled = false; this.grass.receiveShadow = true; this.scene.add(this.grass);
  }
  setGrass(n, tile) { const a = new Float32Array(n * 4); for (let i = 0; i < n; i++) { a[i * 4] = hash(i * 1.37); a[i * 4 + 1] = hash(i * 2.91 + 5); a[i * 4 + 2] = hash(i + 0.7); a[i * 4 + 3] = hash(i * 3.3) * 6.28; } this.gg.setAttribute('aO', new THREE.InstancedBufferAttribute(a, 4)); this.gg.instanceCount = n; this.gTile.value = tile; this.grass.visible = n > 0; }
  h(x, z) { const i = clamp(x - 0.5, 0, HM - 1.01), j = clamp(z - 0.5, 0, HM - 1.01), a = i | 0, b = j | 0, f = i - a, g = j - b, H = this.hg, q = (u, v) => H[(v * HM + u) * 2]; return lerp(lerp(q(a, b), q(a + 1, b), f), lerp(q(a, b + 1), q(a + 1, b + 1), f), g); }
  // creuse un bassin de forme naturelle couvrant la fraction demandée de l'enclos
  basin(e) {
    const key = e.cells.length + '|' + e.cells[0] + '|' + e.cells.at(-1) + '|' + e.water; const o = this.basins.get(e.id); if (o && o.key === key) return o; const set = new Set(e.cells), pts = []; let bd = -1, cx = 0, cz = 0; const dist = (x, z) => { let m = 9; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const X = Math.floor(x / 4) + i, Z = Math.floor(z / 4) + j; if (inb(X, Z) && set.has(ix(X, Z))) continue; const dx = Math.max(X * 4 - x, 0, x - X * 4 - 4), dz = Math.max(Z * 4 - z, 0, z - Z * 4 - 4); m = Math.min(m, Math.hypot(dx, dz)); } return m; };
    for (const c of e.cells) for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const x = (c % N) * 4 + i + 0.5, z = ((c / N) | 0) * 4 + j + 0.5, d = dist(x, z); pts.push([x, z, d]); }
    let sx = 0, sz = 0; for (const p of pts) { sx += p[0]; sz += p[1]; } sx /= pts.length; sz /= pts.length; for (const p of pts) { const s = Math.min(p[2], 7) * 1.3 - Math.hypot(p[0] - sx, p[1] - sz) * 0.22 + hash(e.id) * 0; if (s > bd) { bd = s; cx = p[0]; cz = p[1]; } }
    const ref = Math.sqrt(pts.length), f = pts.map((p) => { const dx = p[0] - cx, dz = p[1] - cz, a = Math.atan2(dz, dx); return Math.hypot(dx, dz) / ref * (1 + 0.16 * Math.sin(a * 2 + e.id) + 0.09 * Math.sin(a * 3 + e.id * 2.1)) + (p[2] < 1.6 ? 4 : 0) + Math.max(0, 3 - p[2]) * 0.05; });
    const srt = f.filter((v) => v < 3).sort((a, b) => a - b), n = Math.min(srt.length - 1, Math.round(e.water * pts.length)), th = e.water > 0.004 && n > 3 ? srt[n] : -1, wet = new Map(); let area = 0;
    pts.forEach((p, i) => { const k = (th - f[i]) * ref; if (th > 0 && k > -1.6) { const dp = k < 0 ? -0.10 * smooth(-1.6, 0, k) - 0.02 : -0.12 - smooth(0, 5.5, k) * 1.55; wet.set((Math.floor(p[1])) * HM + Math.floor(p[0]), dp); if (k > 0.2) area++; } });
    const r = { key, wet, cx, cz, r: Math.sqrt(area / Math.PI), dist }; this.basins.set(e.id, r); return r;
  }
  rebuild(G) {
    const S = G.S, w0 = this.w0, w1 = this.w1, H = this.hg; const own = (x, z) => S.land[Math.floor(z / 14) * 4 + Math.floor(x / 14)];
    for (let j = 0; j < WM; j++) for (let i = 0; i < WM; i++) { const x = i >> 1, z = j >> 1, c = ix(x, z), k = (j * WM + i) * 4, e = G.encA[c]; const v = [0, 0, 0, 0, 0, 0, 0, 0]; if (e) { const E = G.enc(e), l = SUBS[E.sub].layer; v[l] = 230; v[2] += E.veg * 60; v[1] += l === 0 ? 40 : 0; v[4] += E.rock * 40; } else if (G.bldA[c]) v[4] = 200; else if (own(x, z)) { v[0] = 235; v[1] = 25; } else { v[0] = 170; v[1] = 60; v[2] = 110 * hash(Math.floor(i / 9) + Math.floor(j / 9) * 31); } for (let q = 0; q < 4; q++) { w0[k + q] = Math.min(255, v[q]); w1[k + q] = Math.min(255, v[q + 4]); } }
    H.fill(0); for (let j = 0; j < HM; j++) for (let i = 0; i < HM; i++) { const c = ix(i >> 2, j >> 2), k = (j * HM + i) * 2, e = G.encA[c]; let g = 0; if (G.pathA[c] || G.bldA[c]) g = 0; else if (e) { const E = G.enc(e); g = { herbe: 0.3, terre: 0.1, sable: 0.02, gravier: 0.03, neige: 0 }[E.sub] * (0.7 + E.veg * 0.9); } else g = own(i >> 2, j >> 2) ? 0.17 : 0.42; if (g) for (let q = 0; q < 4; q++) { const [a, b] = D4[q], d = [j & 3, 3 - (i & 3), 3 - (j & 3), i & 3][q]; const X = (i >> 2) + a, Z = (j >> 2) + b; if (d === 0 && inb(X, Z) && (G.pathA[ix(X, Z)] || G.bldA[ix(X, Z)])) g *= 0.4; } H[k + 1] = g; }
    const live = new Set(); let any = false; for (const e of S.enc) { live.add(e.id); const b = this.basin(e); for (const [k, d] of b.wet) { H[k * 2] = d; if (d < -0.05) H[k * 2 + 1] = 0; any = true; } } for (const k of this.basins.keys()) if (!live.has(k)) this.basins.delete(k);
    for (let i = 0; i < HM * HM; i++) { this.hf[i * 4] = THREE.DataUtils.toHalfFloat(H[i * 2]); this.hf[i * 4 + 1] = THREE.DataUtils.toHalfFloat(H[i * 2 + 1]); } this.tW0.needsUpdate = this.tW1.needsUpdate = this.tH.needsUpdate = true;
    // allées et bordures
    const ps = [], ls = [], es = [], id = []; const M = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0); let cu = 0; const isP = (x, z) => inb(x, z) && G.pathA[ix(x, z)];
    for (const c in S.path) { const x = c % N, z = (c / N) | 0, l = PATHS[S.path[c]].layer, k = ps.length / 3; const pt = [[0, 0], [2, 0], [4, 0], [0, 2], [2, 2], [4, 2], [0, 4], [2, 4], [4, 4]]; const nb = D4.map(([a, b]) => isP(x + a, z + b)); for (const [u, v] of pt) { ps.push(x * 4 + u, 0.055, z * 4 + v); ls.push(l); const edge = (v === 0 && !nb[0]) || (u === 4 && !nb[1]) || (v === 4 && !nb[2]) || (u === 0 && !nb[3]); es.push(edge ? 1 : 0); } for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const o = k + b * 3 + a; id.push(o, o + 3, o + 1, o + 1, o + 3, o + 4); }
      D4.forEach(([a, b], s) => { if (nb[s] || (inb(x + a, z + b) && G.bldA[ix(x + a, z + b)])) return; if (cu >= 5000) return; q.setFromAxisAngle(Y, s % 2 ? Math.PI / 2 : 0); this.curb.setMatrixAt(cu++, M.compose(new THREE.Vector3(x * 4 + 2 + a * 1.97, 0.035, z * 4 + 2 + b * 1.97), q, new THREE.Vector3(1, 1, 1))); }); }
    // parvis et route devant l'entrée
    const pave = (x0, z0, x1, z1, l, y) => { const k = ps.length / 3; for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) { ps.push(x, y, z); ls.push(l); es.push(0); } id.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }; pave(84, SIZE - 1, 140, SIZE + 16, 9, 0.05); pave(-340, SIZE + 16, SIZE + 340, SIZE + 27, 10, 0.045);
    const g = this.path.geometry; g.setAttribute('position', new THREE.Float32BufferAttribute(ps, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(ps.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('aL', new THREE.Float32BufferAttribute(ls, 1)); g.setAttribute('aE', new THREE.Float32BufferAttribute(es, 1)); g.setIndex(id); this.curb.count = cu; this.curb.instanceMatrix.needsUpdate = true;
    this.water.rebuild(G);
  }
}
function waveTex() { const n = 256, H = new Float32Array(n * n), W = []; for (let i = 0; i < 46; i++) { const f = 1 + Math.floor(Math.pow(hash(i * 3.1), 1.4) * 15), a = hash(i * 7.7) * 6.283; W.push([Math.round(Math.cos(a) * f), Math.round(Math.sin(a) * f), hash(i * 1.9) * 6.283, 1 / Math.pow(Math.max(1, f), 1.05)]); } for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let s = 0; for (const w of W) s += (1 - Math.abs(Math.sin(((w[0] * x + w[1] * y) / n) * 3.14159 * 2 + w[2]))) * w[3]; H[y * n + x] = s; } const d = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const dx = H[y * n + ((x + 1) % n)] - H[y * n + ((x + n - 1) % n)], dy = H[((y + 1) % n) * n + x] - H[((y + n - 1) % n) * n + x], k = (y * n + x) * 4; d[k] = clamp(128 + dx * 160, 0, 255); d[k + 1] = clamp(128 + dy * 160, 0, 255); d[k + 2] = clamp(H[y * n + x] * 60, 0, 255); d[k + 3] = 255; } const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; }
class Water {
  constructor(g) {
    this.g = g; this.scene = new THREE.Scene(); this.rip = Array.from({ length: 10 }, () => new THREE.Vector4(0, 0, 0, 0)); const v = (x) => ({ value: x });
    this.u = { tN: v(waveTex()), tC: v(null), tD: v(null), uRes: v(new THREE.Vector2(1, 1)), uIP: v(new THREE.Matrix4()), uP: v(new THREE.Matrix4()), uIV: v(new THREE.Matrix4()), uV: v(new THREE.Matrix4()), uRip: v(this.rip), uLight: v(1), tR: v(null), uRM: v(new THREE.Matrix4()), uFogD: v(0.002), tH: v(g.tH), ...U };
    this.mat = new THREE.ShaderMaterial({ uniforms: this.u, transparent: false, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'attribute float aQ; varying float vQ; varying vec3 vW; void main(){ vW=position; vQ=aQ; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 vW; varying float vQ; uniform sampler2D tN,tC,tD,tH; uniform vec2 uRes; uniform mat4 uIP,uP,uV,uIV,uRM; uniform sampler2D tR; uniform vec4 uRip[10]; uniform vec3 uCam; uniform float uWind,uWet,uLight,uFogD; ${NOISE}${SKYF}
float vz(vec2 uv){ float d=texture2D(tD,uv).x; vec4 p=uIP*vec4(vec3(uv,d)*2.-1.,1.); return -p.z/p.w; }
void main(){ vec2 P=vW.xz; vec3 V=uCam-vW; float D=length(V); V/=D; vec4 vp=uV*vec4(vW,1.); float mz=-vp.z;
#ifdef FULL
 vec2 uv=gl_FragCoord.xy/uRes; float sz=vz(uv); if(sz<mz-.01) discard;
#endif
 float t=uTime; vec2 s=(texture2D(tN,P*.055+vec2(t*.011,t*.007)).rg-.5)*1.1+(texture2D(tN,P*.13-vec2(t*.017,-t*.012)).rg-.5)*.9+(texture2D(tN,P.yx*.34+vec2(-t*.03,t*.026)).rg-.5)*.5; s+=(texture2D(tN,P*.021+vec2(-t*.006,t*.009)).rg-.5)*1.3; s*=(.30+uWind*.34)*mix(1.,.38,smoothstep(25.,140.,D)); float foamR=0.;
 for(int i=0;i<10;i++){ vec4 r=uRip[i]; if(r.w<=0.) continue; vec2 q=P-r.xy; float l=length(q); if(l>r.z*7.+2.) continue; float w=sin(l*5.-t*7.)*exp(-l/(r.z*2.2+.6))*r.w; s+=q/max(l,.05)*w*.42; foamR+=smoothstep(r.z*1.25,r.z*.7,l)*r.w*.35; }
 if(uWet>.05){ vec2 c=floor(P*3.),f=fract(P*3.)-.5; float h=h12(c); float a=fract(t*1.3+h); float l=length(f+vec2(h12(c+3.),h12(c+7.))*.5-.25); s+=normalize(f+.001)*sin((l-a*.5)*50.)*smoothstep(.09,0.,abs(l-a*.5))*(1.-a)*.55*uWet; }
 vec3 n=normalize(vec3(-s.x,1.,-s.y)); float F=clamp(.07+.93*pow(1.-max(dot(n,V),0.),3.4),0.,1.);
 vec3 R=reflect(-V,n); R.y=abs(R.y); vec3 refl=skyBase(R); vec3 amb=(uZen*.5+uHor*.6)*uLight;
#ifdef MIRROR
 { vec4 q=uRM*vec4(vW,1.); vec2 mu=q.xy/q.w+s*vec2(.085,.12)*clamp(9./D+.25,.3,1.); vec3 a=texture2D(tR,mu).rgb; a+=texture2D(tR,mu+vec2(0.,.006)).rgb+texture2D(tR,mu-vec2(0.,.006)).rgb; refl=a/3.; }
#elif defined(FULL)
 { vec3 rv=(uV*vec4(R,0.)).xyz; vec3 p=vp.xyz; float st=.35; float hit=0.; vec2 hu; for(int i=0;i<18;i++){ p+=rv*st; st*=1.28; vec4 c=uP*vec4(p,1.); hu=c.xy/c.w*.5+.5; if(hu.x<0.||hu.x>1.||hu.y<0.||hu.y>1.||c.w<=0.) break; float z=vz(hu); if(z<-p.z&&-p.z-z<st*2.2+.6){ vec3 a=p-rv*st/1.28,b=p; for(int k=0;k<4;k++){ vec3 m=(a+b)*.5; vec4 e=uP*vec4(m,1.); hu=e.xy/e.w*.5+.5; if(vz(hu)<-m.z) b=m; else a=m; } float hd=texture2D(tD,hu).x; vec4 hv=uIP*vec4(vec3(hu,hd)*2.-1.,1.); hit=(uIV*vec4(hv.xyz/hv.w,1.)).y>vW.y+.04?1.:0.; break; } } vec2 ed=smoothstep(vec2(0.),vec2(.12),hu)*smoothstep(vec2(1.),vec2(.88),hu); hit*=ed.x*ed.y; refl=mix(refl,texture2D(tC,hu).rgb,hit*.92); }
#endif
#ifdef FULL
 float dep=max(sz-mz,0.); vec2 ru=uv+s*.055*clamp(dep,0.,1.)*clamp(14./D,.2,1.); float z2=vz(ru); if(z2<mz) { ru=uv; z2=sz; } dep=(z2-mz)*D/mz; float vd=dep*max(V.y,.12); vec3 bed=texture2D(tC,ru).rgb;
#else
 float vd=max(-.16-texture2D(tH,P/${SIZE}.).r,0.); float dep=vd/max(V.y,.25); vec3 bed=vec3(.10,.09,.06)*(amb+uSunCol*max(uSun.y,0.)*uLight*1.4);
#endif
 float mk=1.-vQ; vec3 ab=mix(vec3(.85,.36,.33),vec3(1.1,.75,1.3),mk); vec3 sc=mix(vec3(.020,.052,.050),vec3(.055,.066,.022),mk); vec3 lit=amb+uSunCol*max(uSun.y,0.)*1.7*uLight; vec3 T=exp(-ab*dep*(1.+mk*1.6)); vec3 body=bed*T+sc*lit*(1.-T.g*.9)*1.5;
 vec3 H=normalize(V+uSun); float gl=pow(max(dot(n,H),0.),520.)*46.+pow(max(dot(n,H),0.),70.)*.55; vec3 c=mix(body,refl,F)+uSunCol*gl*(1.-uCloud*.92)*smoothstep(-.02,.1,uSun.y)*(1.-uNight);
 float fo=vn(P*2.3+t*.25)*.6+vn(P*6.1-t*.4)*.4; float edge=smoothstep(.12,.0,vd-.05*sin(t*1.1+P.x*.7+P.y*.5)); float foam=edge*smoothstep(.52,.85,fo+edge*.12)*.22+foamR*smoothstep(.4,.75,fo)*.55; c=mix(c,vec3(.85,.9,.9)*lit*.55,clamp(foam,0.,.8));
#ifdef FULL
 c=mix(texture2D(tC,uv).rgb,c,smoothstep(0.,.05,vd));
#endif
 float fg=1.-exp(-uFogD*uFogD*D*D); gl_FragColor=vec4(mix(c,uHor,fg),1.);
#ifndef FULL
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
#endif
}` });
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.mat); this.mesh.frustumCulled = false; this.visible = false;
  }
  setMode(full, main, mirror) { this.full = full; this.mirror = mirror; this.mat.defines = full ? (mirror ? { FULL: 1, MIRROR: 1 } : { FULL: 1 }) : {}; this.mat.depthTest = !full; this.mat.toneMapped = !full; this.mat.needsUpdate = true; (full ? this.scene : main).add(this.mesh); }
  rebuild(G) { const p = [], q = [], id = []; for (const e of G.S.enc) { const b = this.g.basins.get(e.id); if (!b || !b.wet.size) continue; const cs = new Set(); for (const k of b.wet.keys()) cs.add(ix(((k % HM) / 4) | 0, (Math.floor(k / HM) / 4) | 0)); for (const c of cs) { const x = (c % N) * 4, z = ((c / N) | 0) * 4, k = p.length / 3; p.push(x, WATER_Y, z, x + 4, WATER_Y, z, x, WATER_Y, z + 4, x + 4, WATER_Y, z + 4); const w = e.wq / 100; q.push(w, w, w, w); id.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } } const g = this.mesh.geometry; g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aQ', new THREE.Float32BufferAttribute(q, 1)); g.setIndex(id); this.visible = this.mesh.visible = id.length > 0; }
  setBuffers(c, d, cam, w, h) { const u = this.u; u.tC.value = c; u.tD.value = d; u.uRes.value.set(w, h); u.uIP.value.copy(cam.projectionMatrixInverse); u.uP.value.copy(cam.projectionMatrix); }
  update(cam, fog, light) { this.u.uV.value.copy(cam.matrixWorldInverse); this.u.uIV.value.copy(cam.matrixWorld); this.u.uFogD.value = fog; this.u.uLight.value = light; }
}
