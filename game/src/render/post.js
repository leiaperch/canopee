// Chaîne d'image : occlusion ambiante, rayons de soleil volumétriques, eau en seconde passe, halo, étalonnage.
import * as THREE from 'three';
import { U, NOISE } from './common.js';
const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,1.,1.); }';
const DEP = `uniform sampler2D tD; uniform mat4 uIP; uniform mat4 uIV; uniform vec2 uTx;
vec3 vpos(vec2 uv,float d){ vec4 p=uIP*vec4(vec3(uv,d)*2.-1.,1.); return p.xyz/p.w; }`;
export class Post {
  constructor(r) {
    this.r = r; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.sc = new THREE.Scene(); this.sc.add(this.quad);
    const M = (fs, u, o = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false, ...o }); const v = (x = null) => ({ value: x });
    this.cu = { tD: v(), uIP: v(new THREE.Matrix4()), uIV: v(new THREE.Matrix4()), uTx: v(new THREE.Vector2()) };
    this.copy = M('uniform sampler2D t; varying vec2 vUv; void main(){ gl_FragColor=texture2D(t,vUv); }', { t: v() });
    this.ao = M(`varying vec2 vUv; ${DEP} uniform float uPr; uniform float uRad;
void main(){ float d=texture2D(tD,vUv).x; if(d>=.99999){ gl_FragColor=vec4(1.); return; } vec3 p=vpos(vUv,d);
 vec2 e=uTx; vec3 px=vpos(vUv+vec2(e.x,0.),texture2D(tD,vUv+vec2(e.x,0.)).x)-p, px2=p-vpos(vUv-vec2(e.x,0.),texture2D(tD,vUv-vec2(e.x,0.)).x); vec3 py=vpos(vUv+vec2(0.,e.y),texture2D(tD,vUv+vec2(0.,e.y)).x)-p, py2=p-vpos(vUv-vec2(0.,e.y),texture2D(tD,vUv-vec2(0.,e.y)).x);
 vec3 dx=abs(px.z)<abs(px2.z)?px:px2, dy=abs(py.z)<abs(py2.z)?py:py2; vec3 n=normalize(cross(dx,dy)); if(n.z<0.) n=-n;
 float rot=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2831; float R=uRad*clamp(-p.z/30.,.6,4.); float rs=R*uPr/(-p.z); float oc=0.;
 for(int i=0;i<AOS;i++){ float a=float(i)*2.399963+rot; float rr=sqrt((float(i)+.5)/float(AOS)); vec2 q=vUv+vec2(cos(a),sin(a)*uTx.y/uTx.x)*rr*rs; vec3 s=vpos(q,texture2D(tD,q).x)-p; float l=length(s)+1e-4; float c=dot(s,n)/l; oc+=max(0.,c-.12)*(1.-smoothstep(R*.5,R*1.6,l)); }
 gl_FragColor=vec4(vec3(clamp(1.-oc*2.1/float(AOS)*smoothstep(170.,60.,-p.z),0.,1.)),1.); }`, { ...this.cu, uPr: v(1), uRad: v(0.9) }, { defines: { AOS: 12 } });
    this.shaft = M(`varying vec2 vUv; ${DEP} uniform sampler2DShadow tS; uniform mat4 uSM; uniform vec3 uCam; uniform vec3 uSun; uniform vec3 uL; uniform float uDen; uniform float uTime;
void main(){ float d=texture2D(tD,vUv).x; vec3 w=(uIV*vec4(vpos(vUv,d),1.)).xyz; vec3 r=w-uCam; float l=length(r); r/=l; l=min(l,260.);
 float t0=0.; if(uCam.y>16.&&r.y<-.001) t0=min(l,(uCam.y-16.)/-r.y); float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); float st=(l-t0)/float(STP); float s=0.,k=0.;
 for(int i=0;i<STP;i++){ vec3 p=uCam+r*(t0+st*(float(i)+j)); float den=exp(-max(p.y,0.)*.11); vec4 c=uSM*vec4(p,1.); vec3 q=c.xyz/c.w; float sh=(q.x<0.||q.x>1.||q.y<0.||q.y>1.||q.z>1.)?.75:texture(tS,q); s+=sh*den; k+=den; }
 float mu=dot(r,uL); float ph=.35+1.5*pow(max(mu,0.),5.)+.25*mu*mu; float a=1.-exp(-uDen*st*k); gl_FragColor=vec4(vec3((s/max(k,.001))*ph*a),1.); }`, { ...this.cu, tS: v(), uSM: v(new THREE.Matrix4()), uCam: U.uCam, uSun: U.uSun, uL: v(new THREE.Vector3()), uDen: v(0.004), uTime: U.uTime }, { defines: { STP: 14 } });
    this.blur = M(`varying vec2 vUv; uniform sampler2D t; uniform sampler2D tD; uniform vec2 uD; float lz(float d){ return 1./(1.0001-d); }
void main(){ float z=lz(texture2D(tD,vUv).x),w=1.; vec4 s=texture2D(t,vUv); for(int i=-3;i<=3;i++){ if(i==0) continue; vec2 q=vUv+uD*float(i); float k=exp(-abs(lz(texture2D(tD,q).x)-z)/z*24.)*exp(-float(i*i)*.12); s+=texture2D(t,q)*k; w+=k; } gl_FragColor=s/w; }`, { t: v(), tD: v(), uD: v(new THREE.Vector2()) });
    this.bright = M('varying vec2 vUv; uniform sampler2D t; uniform vec2 uD; void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++){ vec2 o=vec2(float(i&1)*2.-1.,float(i>>1)*2.-1.); c+=min(texture2D(t,vUv+o*uD).rgb,vec3(12.)); } c*=.25; float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*smoothstep(1.05,2.4,l),1.); }', { t: v(), uD: v(new THREE.Vector2()) });
    this.gauss = M('varying vec2 vUv; uniform sampler2D t; uniform vec2 uD; void main(){ vec3 c=texture2D(t,vUv).rgb*.227; c+=(texture2D(t,vUv+uD*1.385).rgb+texture2D(t,vUv-uD*1.385).rgb)*.316; c+=(texture2D(t,vUv+uD*3.231).rgb+texture2D(t,vUv-uD*3.231).rgb)*.0703; gl_FragColor=vec4(c,1.); }', { t: v(), uD: v(new THREE.Vector2()) });
    this.final = M(`varying vec2 vUv; ${NOISE} ${DEP} uniform sampler2D t; uniform sampler2D tA; uniform sampler2D tS; uniform sampler2D tB; uniform sampler2D tB2; uniform vec3 uSunCol; uniform vec3 uSun; uniform float uSh; uniform float uExp; uniform float uTime; uniform float uNight; uniform float uFlash; uniform float uGold; uniform float uCS; uniform float uWind;
vec3 aces(vec3 x){ mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777); mat3 b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); x=a*x; vec3 n=x*(x+.0245786)-.000090537, d=x*(.983729*x+.432951)+.238081; return clamp(b*(n/d),0.,1.); }
void main(){ vec3 c=texture2D(t,vUv).rgb;
 float dz=texture2D(tD,vUv).x; if(dz<.99999&&uCS>.01){ vec3 w=(uIV*vec4(vpos(vUv,dz),1.)).xyz; vec2 q=(w.xz+w.y*uSun.xz/max(uSun.y,.25))*.0085+uTime*vec2(.011,.004); float n=fbm(q)+.25*vn(q*5.); c*=mix(vec3(1.),vec3(.50,.55,.66),smoothstep(.50,.68,n)*uCS); }
#ifdef AO
 float o=texture2D(tA,vUv).r; c*=mix(vec3(o*o*.55+o*.45),vec3(1.),(1.-o)*vec3(.22,.14,.08)+smoothstep(1.2,3.5,max(c.r,c.g))*.6);
#endif
#ifdef SHAFT
 c+=texture2D(tS,vUv).r*uSunCol*uSh;
#endif
#ifdef BLOOM
 c+=texture2D(tB,vUv).rgb*.16+texture2D(tB2,vUv).rgb*.22;
#endif
 c*=uExp*(1.+uFlash); c=aces(c*1.12); float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,mix(1.09,.86,uNight)); c=mix(c,c*c*(3.-2.*c),.30); c=mix(c,c*vec3(1.07,1.,.90)+vec3(.012,.0,.0),uGold*.35); c*=mix(vec3(1.),vec3(.99,1.0,1.03),smoothstep(.4,0.,l)); vec2 q=vUv-.5; c*=1.-dot(q,q)*.34; 
 c=mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,c)); c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.; gl_FragColor=vec4(c,1.); }`, { t: v(), tA: v(), tS: v(), tB: v(), tB2: v(), uSunCol: U.uSunCol, uSh: v(1), uExp: v(1), uTime: U.uTime, uNight: U.uNight, uFlash: v(0), uGold: v(0), uCS: v(0), uSun: U.uSun, uWind: U.uWind, ...this.cu });
    this.q = { ao: 1, shaft: 1, bloom: 1, msaa: 4 };
  }
  setQuality(q) { this.q = q; const d = {}; if (q.ao) d.AO = 1; if (q.shaft) d.SHAFT = 1; if (q.bloom) d.BLOOM = 1; this.final.defines = d; this.final.needsUpdate = true; this.w = 0; }
  size(w, h) {
    if (this.w === w && this.h === h) return; this.w = w; this.h = h; for (const k of ['A', 'B', 'a1', 'a2', 's1', 's2', 'b1', 'b2', 'c1', 'c2']) this[k]?.dispose();
    const T = (x, y, o = {}) => new THREE.WebGLRenderTarget(Math.max(2, x | 0), Math.max(2, y | 0), { type: THREE.HalfFloatType, depthBuffer: false, ...o }); const D = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    this.A = T(w, h, { depthBuffer: true, depthTexture: D, samples: this.q.msaa }); this.B = T(w, h); const U8 = { type: THREE.UnsignedByteType }; this.a1 = T(w / 2, h / 2, U8); this.a2 = T(w / 2, h / 2, U8); this.s1 = T(w / 3, h / 3); this.s2 = T(w / 3, h / 3); this.b1 = T(w / 4, h / 4); this.b2 = T(w / 4, h / 4); this.c1 = T(w / 12, h / 12); this.c2 = T(w / 12, h / 12);
  }
  pass(m, t) { this.quad.material = m; this.r.setRenderTarget(t); this.r.render(this.sc, this.cam); }
  // miroir plan : toutes les pièces d'eau sont à la même altitude, un seul rendu suffit
  mirror(scene, cam, water, y, hide) {
    const r = this.r, m = this.mc || (this.mc = new THREE.PerspectiveCamera()); const w = Math.max(2, (this.w * this.q.mirror) | 0), h = Math.max(2, (this.h * this.q.mirror) | 0); if (!this.R || this.R.width !== w || this.R.height !== h) { this.R?.dispose(); this.R = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType }); }
    const p = cam.position, f = new THREE.Vector3(); cam.getWorldDirection(f); m.position.set(p.x, 2 * y - p.y, p.z); m.up.set(0, -1, 0).applyQuaternion(new THREE.Quaternion()); const u = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion); m.up.set(u.x, -u.y, u.z); m.up.negate(); m.lookAt(m.position.x + f.x, m.position.y - f.y, m.position.z + f.z); m.projectionMatrix.copy(cam.projectionMatrix); m.updateMatrixWorld(); m.matrixWorldInverse.copy(m.matrixWorld).invert();
    water.u.uRM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(m.projectionMatrix).multiply(m.matrixWorldInverse);
    const pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(y - 0.03)).applyMatrix4(m.matrixWorldInverse), c = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), P = m.projectionMatrix.elements, q = new THREE.Vector4((Math.sign(c.x) + P[8]) / P[0], (Math.sign(c.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]); c.multiplyScalar(2 / c.dot(q)); P[2] = c.x; P[6] = c.y; P[10] = c.z + 1; P[14] = c.w; m.projectionMatrixInverse.copy(m.projectionMatrix).invert();
    const vis = hide.map((o) => o.visible); hide.forEach((o) => (o.visible = false)); const au = r.shadowMap.needsUpdate; r.shadowMap.needsUpdate = false; r.setRenderTarget(this.R); r.clear(); r.render(scene, m); r.shadowMap.needsUpdate = au; hide.forEach((o, i) => (o.visible = vis[i])); water.u.tR.value = this.R.texture;
  }
  render(scene, cam, water, sky, exposure) {
    const r = this.r, ac = r.autoClear; r.setRenderTarget(this.A); r.render(scene, cam); r.shadowMap.autoUpdate = false; r.autoClear = false;
    const D = this.A.depthTexture, cu = this.cu; cu.tD.value = D; cu.uIP.value.copy(cam.projectionMatrixInverse); cu.uIV.value.copy(cam.matrixWorld);
    this.copy.uniforms.t.value = this.A.texture; this.pass(this.copy, this.B);
    if (water.visible) { water.setBuffers(this.A.texture, D, cam, this.w, this.h); r.setRenderTarget(this.B); r.render(water.scene, cam); }
    if (this.q.ao) { cu.uTx.value.set(2 / this.w, 2 / this.h); this.ao.uniforms.uPr.value = cam.projectionMatrix.elements[0] * 0.5; this.pass(this.ao, this.a1); this.bl(this.a1, this.a2, D, 1.3); this.final.uniforms.tA.value = this.a1.texture; }
    const sh = sky.sun.shadow; if (this.q.shaft && sh.map) { const s = this.shaft.uniforms; s.tS.value = sh.map.depthTexture; s.uSM.value.copy(sh.matrix); s.uL.value.copy(sky.dir); s.uDen.value = 0.0021 + 0.0035 * sky.gold + (sky.scene.fog.density > 0.005 ? 0.004 : 0); this.pass(this.shaft, this.s1); this.bl(this.s1, this.s2, D, 1.4); this.final.uniforms.tS.value = this.s1.texture; this.final.uniforms.uSh.value = Math.min(1.25, sky.sun.intensity * 0.42) * (1 - sky.nightK * 0.8); }
    if (this.q.bloom) { const b = this.bright.uniforms; b.t.value = this.B.texture; b.uD.value.set(1 / this.w, 1 / this.h); this.pass(this.bright, this.b1); this.gs(this.b1, this.b2); this.copy.uniforms.t.value = this.b1.texture; this.pass(this.copy, this.c1); this.gs(this.c1, this.c2); this.final.uniforms.tB.value = this.b1.texture; this.final.uniforms.tB2.value = this.c1.texture; }
    this.final.uniforms.t.value = this.B.texture; this.final.uniforms.uExp.value = exposure; this.final.uniforms.uGold.value = sky.gold; this.final.uniforms.uCS.value = (1 - sky.nightK) * Math.max(0, 1 - Math.abs(sky.cl - 0.42) * 2.2); this.pass(this.final, null); r.autoClear = ac; r.shadowMap.autoUpdate = true;
  }
  bl(a, b, D, k) { const u = this.blur.uniforms; u.tD.value = D; u.t.value = a.texture; u.uD.value.set(k / a.width, 0); this.pass(this.blur, b); u.t.value = b.texture; u.uD.value.set(0, k / a.height); this.pass(this.blur, a); }
  gs(a, b) { const u = this.gauss.uniforms; u.t.value = a.texture; u.uD.value.set(1 / a.width, 0); this.pass(this.gauss, b); u.t.value = b.texture; u.uD.value.set(0, 1 / a.height); this.pass(this.gauss, a); }
}
