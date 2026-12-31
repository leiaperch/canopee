// Foule instanciée : animation de sommets précalculée (VAT) lue dans des textures.
import * as THREE from 'three';

export async function loadPerson(base, name) {
  const [buf, map] = await Promise.all([
    fetch(`${base}${name}.bin`).then((r) => r.arrayBuffer()),
    new THREE.TextureLoader().loadAsync(`${base}${name}.webp`),
  ]);
  map.colorSpace = THREE.SRGBColorSpace; map.flipY = false; map.anisotropy = 2;
  const jl = new DataView(buf).getUint32(0, true);
  const hd = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, jl)));
  const body = buf.slice(4 + jl), F = hd.walk + hd.idle;
  const lods = hd.lods.map((l) => {
    let o = l.off; const idx = new Uint16Array(body, o, l.ni); o += l.ni * 2; o += (4 - (o % 4)) % 4;
    const uv = new Uint16Array(body, o, l.nv * 2); o += l.nv * 4;
    const P = new Int16Array(body, o, F * l.nv * 4); o += F * l.nv * 8;
    const N = new Int8Array(body, o, F * l.nv * 4);
    const W = 256, rows = Math.ceil(l.nv / W), H = rows * F;
    const tp = new Float32Array(W * H * 4), tn = new Uint8Array(W * H * 4);
    for (let f = 0; f < F; f++) for (let v = 0; v < l.nv; v++) {
      const d = ((f * rows + ((v / W) | 0)) * W + (v % W)) * 4, s = (f * l.nv + v) * 4;
      for (let k = 0; k < 3; k++) { tp[d + k] = (P[s + k] / 32767) * l.scale; tn[d + k] = N[s + k] + 128; }
    }
    const half = new Uint16Array(tp.length); for (let i = 0; i < tp.length; i++) half[i] = THREE.DataUtils.toHalfFloat(tp[i]);
    const tP = new THREE.DataTexture(half, W, H, THREE.RGBAFormat, THREE.HalfFloatType), tN = new THREE.DataTexture(tn, W, H, THREE.RGBAFormat, THREE.UnsignedByteType);
    tP.needsUpdate = tN.needsUpdate = true;
    const g = new THREE.BufferGeometry(); g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2, true));
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(l.nv * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(l.nv * 3).fill(0.57), 3));
    return { g, tP, tN, rows };
  });
  return { name, map, hd, lods, h: hd.h };
}

const HEAD = `
attribute vec2 aAnim; uniform sampler2D tPos; uniform sampler2D tNor; uniform float uRows;
ivec2 vatUv(float f){ int v=gl_VertexID; return ivec2(v%256, int(f)*int(uRows)+v/256); }
void vatFrames(out float a,out float b,out float k){
  if(aAnim.x<0.5){ float f=fract(aAnim.y)*WALK; a=floor(f); b=mod(a+1.0,WALK); k=f-a; }
  else { float t=abs(fract(aAnim.y)*2.0-1.0)*(IDLE-1.0); a=floor(t); b=min(a+1.0,IDLE-1.0); k=t-a; a+=WALK; b+=WALK; }
}`;
function patch(mat, L, hd, tint) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.tPos = { value: L.tP }; s.uniforms.tNor = { value: L.tN }; s.uniforms.uRows = { value: L.rows };
    const D = `#define WALK ${hd.walk}.0\n#define IDLE ${hd.idle}.0\n`;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${D}${HEAD}`)
      .replace('#include <begin_vertex>', `float fa,fb,fk; vatFrames(fa,fb,fk); vec3 transformed=mix(texelFetch(tPos,vatUv(fa),0).xyz,texelFetch(tPos,vatUv(fb),0).xyz,fk);`);
    if (tint) s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', `float na,nb,nk; vatFrames(na,nb,nk); vec3 objectNormal=normalize(texelFetch(tNor,vatUv(na),0).xyz*255.0-128.0);`);
  };
  mat.customProgramCacheKey = () => `vat${hd.walk}_${hd.idle}_${tint}`;
  return mat;
}
/** InstancedMesh d'un personnage. anim: 0 marche, 1 repos ; phase en cycles */
export function makeCrowdMesh(p, lod, max) {
  const L = p.lods[lod], g = L.g.clone();
  const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aAnim', a);
  const mat = patch(new THREE.MeshStandardMaterial({ map: p.map, roughness: 0.85, metalness: 0, alphaTest: 0.35, side: lod ? THREE.FrontSide : THREE.DoubleSide }), L, p.hd, true);
  const m = new THREE.InstancedMesh(g, mat, max);
  m.customDepthMaterial = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), L, p.hd, false);
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; m.count = 0;
  m.setAnim = (i, kind, phase) => { a.array[i * 2] = kind; a.array[i * 2 + 1] = phase; };
  m.commit = () => { a.needsUpdate = true; m.instanceMatrix.needsUpdate = true; };
  return m;
}
