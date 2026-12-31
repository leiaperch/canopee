// Chargement des ressources et matériaux partagés.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { windy } from './common.js';
import { makePrototype } from './animalRig.js'; import { RIG } from './rigConfig.js'; import { loadPerson } from './crowd.js';
const B = './assets/';
const GAIN = { elephant: [0.36, 0.34, 0.32], rhino: [0.56, 0.55, 0.53], polarbear: [0.9, 0.88, 0.82], giraffe: [0.92, 0.9, 0.86], hippo: [0.8, 0.76, 0.76] };
export class Assets {
  constructor(r) { this.r = r; this.gl = new GLTFLoader(); this.gl.setMeshoptDecoder(MeshoptDecoder); this.tl = new THREE.TextureLoader(); this.mats = new Map(); this.props = {}; this.protos = {}; this.pending = {}; this.people = {}; }
  async strip(name, srgb) {
    const img = await new THREE.ImageLoader().loadAsync(B + 'tex/' + name + '.webp'), s = img.width, n = img.height / s, c = document.createElement('canvas'); c.width = s; c.height = s; const x = c.getContext('2d', { willReadFrequently: true }), d = new Uint8Array(s * s * 4 * n);
    for (let i = 0; i < n; i++) { x.drawImage(img, 0, -i * s); d.set(x.getImageData(0, 0, s, s).data, i * s * s * 4); }
    const t = new THREE.DataArrayTexture(d, s, s, n); t.format = THREE.RGBAFormat; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = Math.min(6, this.r.capabilities.getMaxAnisotropy()); t.needsUpdate = true; return t;
  }
  async base(progress) {
    const props = 'beech oak maple spruce fir pine birch willow datepalm coconut curlypalm banana bamboo acacia baobab joshua cactus cactus2 tropical tropical2 juniper boulder slab rockA rockB rockC fern shrub shrub2 anthurium calathea bush log stump bench trash lamp picnic cart tableset crate'.split(' '), people = 'm1 m2 m3 f1 f2 f3 c1 c2 keeper ranger vet guard tech'.split(' ');
    let n = 0; const tot = props.length + people.length + 2, tick = (x) => { progress(++n / tot); return x; };
    await Promise.all([this.strip('ground_d', 1).then((t) => tick((this.gd = t))), this.strip('ground_n').then((t) => tick((this.gn = t))), ...props.map((p) => this.prop(p).then(tick)), ...people.map((p) => loadPerson(B + 'people/', p).then((q) => tick((this.people[p] = q))))]);
  }
  tex(f, srgb, rep = 1) { const t = this.tl.load(B + 'tex/' + f + '.webp'); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; }
  // matériau PBR ; les UV des géométries procédurales sont en mètres, k = répétitions par mètre
  std(name, o = {}) {
    const key = name + JSON.stringify(o); let m = this.mats.get(key); if (m) return m; const k = o.k ?? 0.4; m = new THREE.MeshStandardMaterial({ color: o.color ?? 0xffffff, roughness: o.rough ?? 1, metalness: o.metal ?? 0 });
    if (name) { const s = (t) => { t.repeat.set(k, k); return t; }; m.map = s(this.tex(name + '_d', 1)); m.normalMap = s(this.tex(name + '_n')); m.normalMap.repeat.set(k, k); m.normalScale.set(o.n ?? 1, o.n ?? 1); m.roughnessMap = s(this.tex(name + '_a')); }
    if (o.emissive) { m.emissive = new THREE.Color(o.emissive); m.emissiveIntensity = 0; m.userData.night = o.night ?? 1; } if (o.glass) { m.transparent = true; m.opacity = o.glass; m.depthWrite = false; m.envMapIntensity = 1.6; } if (o.side) m.side = THREE.DoubleSide; this.mats.set(key, m); return m;
  }
  async prop(name) {
    const g = await this.gl.loadAsync(B + 'props/' + name + '.glb'); g.scene.updateMatrixWorld(true); const by = new Map(); const tree = /^(beech|oak|maple|spruce|fir|pine|birch|willow|datepalm|coconut|curlypalm|banana|bamboo|acacia|baobab|joshua|juniper|tropical|tropical2|fern|shrub|shrub2|anthurium|calathea|bush)$/.test(name), dec = /^(beech|oak|maple|birch)$/.test(name);
    g.scene.traverse((o) => { if (!o.isMesh) return; const q = o.geometry, f = new THREE.BufferGeometry(); const conv = (n, s) => { const a = q.attributes[n]; if (!a) return; const v = new Float32Array(a.count * s); for (let i = 0; i < a.count; i++) for (let c = 0; c < s; c++) v[i * s + c] = a.getComponent(i, c); f.setAttribute(n, new THREE.BufferAttribute(v, s)); }; conv('position', 3); conv('normal', 3); conv('uv', 2); f.setIndex(Array.from(q.index.array)); f.applyMatrix4(o.matrixWorld); const k = o.material.uuid; if (!by.has(k)) by.set(k, { m: o.material, l: [] }); by.get(k).l.push(f); });
    const parts = []; for (const { m, l } of by.values()) { const geo = l.length > 1 ? mergeGeometries(l) : l[0]; m.metalness = 0; const leaf = tree && (m.transparent || m.alphaTest > 0 || m.name !== 'Tree_0Mat') && !(m.name === 'Tree_0Mat' && name !== 'tropical'); if (m.map) m.map.anisotropy = 4;
      if (tree) { m.transparent = false; if (leaf) { m.alphaTest = 0.42; m.side = THREE.DoubleSide; m.roughness = 0.7; m.depthWrite = true; m.alphaToCoverage = false; m.userData.leaf = 1; if (dec) m.userData.season = 1; } if (name === 'bush') m.userData.gain = [2.2, 2.3, 1.6]; if (name === 'maple') m.userData.gain = [0.5, 0.62, 0.5]; windy(m, /cactus|baobab/.test(name) ? 0.05 : 1, 'v'); if (leaf) m.userData.dep = depthMat(m); }
      else if (m.transparent || m.alphaTest) { m.transparent = false; m.alphaTest = 0.4; } parts.push({ geometry: geo, material: m, leaf }); }
    const box = new THREE.Box3(); for (const p of parts) { p.geometry.computeBoundingBox(); box.union(p.geometry.boundingBox); } return (this.props[name] = { name, parts, box, h: box.max.y, tree });
  }
  proto(model) { if (this.protos[model]) return Promise.resolve(this.protos[model]); return (this.pending[model] ||= this.gl.loadAsync(B + 'animals/' + model + '.glb').then((g) => { const p = makePrototype(g, RIG[model]); for (const l of p.lods) for (const m of l) { m.material.metalness = 0; if (GAIN[model]) m.material.color.setRGB(...GAIN[model]); m.material.roughness = Math.max(0.55, m.material.roughness); } return (this.protos[model] = p); })); }
}
function depthMat(m) { const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: m.map, alphaTest: 0.25, side: THREE.DoubleSide }); return d; }
// vignettes 2D (imposteurs) des arbres pour l'arrière-plan
export function impostors(r, assets, names, size = 256) {
  const n = names.length, cols = 4, rows = Math.ceil(n / cols), rt = new THREE.WebGLRenderTarget(cols * size, rows * size, { colorSpace: THREE.NoColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, type: THREE.UnsignedByteType }); const sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, -50, 50), info = {}; const cc = r.getClearColor(new THREE.Color()), ca = r.getClearAlpha(), ac = r.autoClear; r.setClearColor(0x2c3a18, 0); r.setRenderTarget(rt); r.clear(); r.autoClear = false;
  names.forEach((k, i) => { const p = assets.props[k], g = new THREE.Group(); for (const q of p.parts) { const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { t: { value: q.material.map }, lf: { value: q.leaf ? 1 : 0 }, c: { value: q.material.color } }, vertexShader: 'varying vec2 u; varying vec3 n; varying vec3 p; void main(){ u=uv; n=normal; p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform sampler2D t; uniform float lf; uniform vec3 c; varying vec2 u; varying vec3 n; varying vec3 p; void main(){ vec4 x=texture2D(t,u); if(lf>.5&&x.a<.13) discard; float s=mix(.7,1.,clamp(normalize(p+vec3(0.,1.,0.)).y*.5+.5,0.,1.)); gl_FragColor=vec4(sqrt(x.rgb*c*s),1.); }' }); g.add(new THREE.Mesh(q.geometry, m)); }
    const w = Math.max(p.box.max.x - p.box.min.x, p.box.max.z - p.box.min.z, p.h) * 0.52; cam.left = -w; cam.right = w; cam.bottom = 0; cam.top = w * 2; cam.updateProjectionMatrix(); sc.clear(); sc.add(g); const x = i % cols, y = (i / cols) | 0; rt.viewport.set(x * size, y * size, size, size); rt.scissor.set(x * size, y * size, size, size); rt.scissorTest = true; r.setRenderTarget(rt); r.render(sc, cam); info[k] = { u: x / cols, v: y / rows, w: w * 2 }; });
  r.setRenderTarget(null); r.autoClear = ac; r.setClearColor(cc, ca); return { tex: rt.texture, info, du: 1 / cols, dv: 1 / rows };
}
