// Ciel, soleil, nuages, étoiles, brouillard et lumière ambiante recalculée à partir du ciel (PMREM).
import * as THREE from 'three';
import { U, NOISE, SKYF, lerp, clamp, smooth } from './common.js';
const C = (h) => new THREE.Color(h);
export class Sky {
  constructor(renderer, scene) {
    this.r = renderer; this.scene = scene;
    const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { ...U, uEnv: { value: 0 } }, vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
      fragmentShader: `varying vec3 vD; uniform float uEnv; ${NOISE} ${SKYF}
void main(){ vec3 d=normalize(vD); vec3 c=skyBase(d); float s=max(dot(d,uSun),0.);
 if(d.y>0.){
  if(uNight>.02&&uEnv<.5){ vec3 q=d*170.; vec3 iq=floor(q); float r=h12(iq.xy+iq.z*37.); float st=step(.9965,r)*smoothstep(.55,.0,length(fract(q)-.5)); c+=st*uNight*(1.-uCloud)*.9; }
  float dm=uSun.y>-.12?smoothstep(.99955,.9998,s):0.; { vec3 md=normalize(vec3(-uSun.x,max(-uSun.y,.45),-uSun.z)); float m=dot(d,md); float mo=smoothstep(.99972,.99984,m); c+=uNight*(vec3(.95,.97,1.)*mo*(2.2+.9*fbm(d.xz*240.))*(1.-smoothstep(.5,.9,uCloud))+vec3(.20,.26,.42)*pow(max(m,0.),220.)*.8+vec3(.05,.07,.13)*pow(max(m,0.),12.)); }
  c+=uSunCol*dm*18.*(1.-smoothstep(.35,.85,uCloud))*(1.-uEnv);
  vec2 p=d.xz/(d.y+.12)*1.15+uTime*vec2(.006,.002); float n=fbm(p*1.3)+.35*fbm(p*4.1+3.)-.18; float cv=smoothstep(.78-uCloud*.62,1.02-uCloud*.42,n); float lit=clamp(.62+.5*(n-fbm(p*1.3+uSun.xz*.22)),.25,1.2);
  vec3 cc=mix(uHor*.72+uZen*.12,uSunCol*.62+uHor*.55,lit)*mix(1.,.62,uCloud*uCloud); cc+=uSunCol*pow(s,10.)*.35*(1.-cv*.7); { float low=smoothstep(.34,.0,abs(uSun.y-.02))*(1.-uNight*.8); cc=mix(cc,cc*vec3(1.35,.72,.62)+uSunCol*vec3(.55,.18,.12)*lit*(.35+.65*s),low*(1.-uCloud*.6)); } c=mix(c,cc,cv*smoothstep(.0,.16,d.y)*.94);
 }
 gl_FragColor=vec4(c,1.); }` });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 20), mat); this.dome.frustumCulled = false; this.dome.renderOrder = -10; scene.add(this.dome);
    this.envScene = new THREE.Scene(); const m2 = mat.clone(); m2.uniforms = { ...U, uEnv: { value: 1 } }; this.envScene.add(new THREE.Mesh(this.dome.geometry, m2));
    this.pm = new THREE.PMREMGenerator(renderer); this.last = null; this.tEnv = 0;
    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.sun.castShadow = true; scene.add(this.sun, this.sun.target);
    scene.fog = new THREE.FogExp2(0xb8c8d0, 0.0022); this.cl = 0.3; this.snow = 0; this.wet = 0;
  }
  setShadow(size) { const s = this.sun.shadow; s.mapSize.set(size, size); s.bias = -0.0004; s.normalBias = 0.05; s.radius = 2.2; if (s.map) { s.map.dispose(); s.map = null; } }
  update(dt, S, cam, focus, dist, month) {
    const h = S.h, wx = S.wx, season = Math.cos(((month - 5.5) / 12) * Math.PI * 2); // 1 en été
    const rise = 5.7 - season * 0.9, set = 19.7 + season * 1.5, day = (h - rise) / (set - rise); let el, az;
    if (day > 0 && day < 1) { el = Math.pow(Math.sin(day * Math.PI), 0.72) * lerp(0.5, 0.92, season * 0.5 + 0.5); az = lerp(-1.9, 1.9, day); } else { const n = day >= 1 ? (h - set) / (24 - set + rise) : (h + 24 - set) / (24 - set + rise); el = -Math.sin(n * Math.PI) * 0.5; az = lerp(1.9, 4.38, n); }
    const nightK = smooth(0.06, -0.14, el); U.uNight.value = nightK; const d = U.uSun.value; d.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    const cT = { soleil: 0.24, nuages: 0.42, couvert: 0.86, pluie: 0.95, orage: 1, neige: 0.92, brume: 0.7 }[wx.k]; this.cl = lerp(this.cl, cT, 1 - Math.exp(-dt * 0.8)); const cl = this.cl; U.uCloud.value = cl; U.uWind.value = lerp(U.uWind.value, 0.35 + wx.wind, 1 - Math.exp(-dt));
    const wetT = wx.k === 'pluie' || wx.k === 'orage' ? 1 : 0, snT = wx.k === 'neige' ? 1 : wx.t < 0 ? 0.35 : 0; this.wet = lerp(this.wet, wetT, 1 - Math.exp(-dt * 0.35)); this.snow = lerp(this.snow, snT, 1 - Math.exp(-dt * 0.18)); U.uWet.value = this.wet; U.uSnow.value = this.snow;
    const gold = smooth(0.36, 0.02, Math.abs(el - 0.03)) * (1 - nightK), ov = smooth(0.4, 1, cl);
    const pink = gold * (S.h < 12 ? 1 : 0.55), zen = C(0x1f63c9).lerp(C(0x37508f), gold * 0.75).lerp(C(0x74828f), ov * 0.85), hor = C(0xb4d3ec).lerp(C(0xff9d52), gold * 0.85).lerp(C(0xf59aa0), pink * 0.42).lerp(C(0xa2abb1), ov * 0.85);
    zen.lerp(C(0x070f28), nightK); hor.lerp(C(0x18284c), nightK); const dk = lerp(1, 0.72, ov) * (wx.k === 'orage' ? 0.72 : 1); U.uZen.value.copy(zen).multiplyScalar(dk); U.uHor.value.copy(hor).multiplyScalar(dk);
    const warm = smooth(0.95, 0.2, el), sc = C(0xfff4e2).lerp(C(0xffd9a0), warm * 0.8).lerp(C(0xff9a50), gold * 0.8).lerp(C(0x9db8ff), nightK); U.uSunCol.value.copy(sc);
    this.sun.color.copy(sc); this.sun.intensity = lerp(lerp(7.4, 5.4, gold) * lerp(1, 0.11, ov) * smooth(-0.02, 0.12, el), 1.5 * (1 - ov * 0.7), nightK);
    // la nuit, la lumière vient de la lune (direction opposée)
    const L = d.clone(); if (nightK > 0.5) { L.negate(); L.y = Math.max(L.y, 0.45); } L.y = Math.max(L.y, 0.12); L.normalize(); this.dir = L;
    const R = clamp(dist * 0.95, 26, 120), s = this.sun.shadow, c = s.camera; if (Math.abs(c.right - R) > R * 0.06 || !this._r) { c.left = c.bottom = -R; c.right = c.top = R; c.near = 1; c.far = 420; c.updateProjectionMatrix(); this._r = R; }
    const tx = (2 * c.right) / s.mapSize.x, up = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3().crossVectors(up, L).normalize(), Y = new THREE.Vector3().crossVectors(L, X); const f = focus.clone(); const a = f.dot(X), b = f.dot(Y); f.addScaledVector(X, Math.round(a / tx) * tx - a).addScaledVector(Y, Math.round(b / tx) * tx - b);
    this.sun.target.position.copy(f); this.sun.position.copy(f).addScaledVector(L, 200); this.sun.target.updateMatrixWorld();
    const fg = this.scene.fog; fg.color.copy(U.uHor.value); fg.density = lerp(fg.density, wx.k === 'brume' ? 0.0085 : ov > 0.6 ? 0.0036 : 0.0019, 1 - Math.exp(-dt * 0.7)); if (dist > 90) fg.density = Math.min(fg.density, 0.45 / dist);
    this.dome.position.copy(cam.position); U.uCam.value.copy(cam.position); U.uFoc.value.copy(focus);
    this.scene.environmentIntensity = lerp(lerp(0.62, 1.2, ov), 1.7, nightK); this.tEnv += dt;
    const key = [d.x, d.y, cl, nightK]; const df = this.last ? Math.abs(key[0] - this.last[0]) * 0.6 + Math.abs(key[1] - this.last[1]) + Math.abs(key[2] - this.last[2]) + Math.abs(key[3] - this.last[3]) : 9; if (df > 0.1 && (this.tEnv > 2.5 || df > 0.6)) { this.bake(); this.last = key; this.tEnv = 0; }
    this.nightK = nightK; this.ov = ov; this.gold = gold; this.el = el;
  }
  bake() { const t = this.pm.fromScene(this.envScene, 0, 0.1, 1000); if (this.env) this.env.dispose(); this.env = t; this.scene.environment = t.texture; }
}
