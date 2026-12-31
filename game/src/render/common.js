import * as THREE from 'three';
export const U = {
  uTime: { value: 0 }, uWind: { value: 0.5 }, uSun: { value: new THREE.Vector3(0.4, 0.8, 0.3) }, uSunCol: { value: new THREE.Color(1, 0.95, 0.85) },
  uZen: { value: new THREE.Color(0.2, 0.42, 0.8) }, uHor: { value: new THREE.Color(0.7, 0.8, 0.9) }, uNight: { value: 0 }, uSnow: { value: 0 }, uWet: { value: 0 }, uCloud: { value: 0.3 }, uCam: { value: new THREE.Vector3() }, uFoc: { value: new THREE.Vector3() }, uSeason: { value: new THREE.Color(1, 1, 1) },
};
export const NOISE = `
float h12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h12(i),h12(i+vec2(1,0)),f.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.03+17.1; a*=.5; } return s; }`;
export const SKYF = `
uniform vec3 uSun; uniform vec3 uSunCol; uniform vec3 uZen; uniform vec3 uHor; uniform float uNight; uniform float uCloud; uniform float uTime;
vec3 skyBase(vec3 d){ float y=max(d.y,0.); vec3 c=mix(uHor,uZen,pow(y,.45)); float s=max(dot(d,uSun),0.); c+=uSunCol*(pow(s,6.)*.10+pow(s,90.)*.35)*(1.-uCloud*.8); if(d.y<0.) c=mix(uHor*vec3(.62,.66,.6),uHor*vec3(.22,.27,.18),clamp(-d.y*5.,0.,1.)); return c; }`;
// variations grossières de teinte pour casser la répétition
export const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// greffe du vent sur un matériau de feuillage
export function windy(mat, amp = 1, key = 'w') {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uTime: U.uTime, uWind: U.uWind, uSnow: U.uSnow, uSeasonL: mat.userData.season ? U.uSeason : { value: new THREE.Color(1, 1, 1) } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; uniform float uWind; varying float vUp;')
      .replace('#include <begin_vertex>', `vec3 transformed=position; vUp=0.;
#ifdef USE_INSTANCING
 vec3 io=instanceMatrix[3].xyz;
#else
 vec3 io=vec3(0.);
#endif
 { float hh=max(position.y,0.); float a=uTime*1.1+io.x*.15+io.z*.11; float k=uWind*${amp.toFixed(3)}*min(hh*hh*.0022+hh*.004,.55); transformed.x+=(sin(a)+.5*sin(a*2.3+hh*.4))*k; transformed.z+=(cos(a*.8)+.4*sin(a*2.9+hh*.6))*k*.7; ${mat.userData.leaf ? 'transformed+=vec3(sin(uTime*3.1+position.x*4.+position.y*3.),sin(uTime*3.7+position.z*4.),cos(uTime*2.9+position.y*5.))*.022*uWind;' : ''} }`)
      .replace('#include <beginnormal_vertex>', mat.userData.leaf ? 'vec3 objectNormal=normalize(normal*.35+normalize(vec3(position.x,position.y*.55+.4,position.z))*.9); vUpN=objectNormal.y;'.replace('vUpN=objectNormal.y;', '') : '#include <beginnormal_vertex>');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uSnow; uniform vec3 uSeasonL;')
      .replace('#include <map_fragment>', `#include <map_fragment>\n diffuseColor.rgb*=uSeasonL; ${mat.userData.leaf ? 'vec2 dq=fwidth(vMapUv)*512.; diffuseColor.a*=1.45+.55*clamp(log2(max(dq.x,dq.y)),0.,5.);' : ''} ${mat.userData.gain ? `diffuseColor.rgb*=vec3(${mat.userData.gain.map((x) => x.toFixed(3)).join(',')});` : ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n ${mat.userData.leaf ? 'if(!gl_FrontFacing) normal=normalize(-normal);' : ''} { vec3 wn=inverseTransformDirection(normal,viewMatrix); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.89,.94),uSnow*smoothstep(.15,.75,wn.y)*.92); }`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n ${mat.userData.leaf ? `#if NUM_DIR_LIGHTS>0
  { vec3 L=directionalLights[0].direction; float bk=pow(max(dot(-L,geometryViewDir),0.),3.)*.55+.16; reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(.95,1.05,.45)*directionalLights[0].color*bk*.32; }
#endif` : ''}`);
  };
  mat.customProgramCacheKey = () => key + amp + (mat.userData.leaf ? 'l' : '') + (mat.userData.season ? 's' : '') + (mat.userData.gain || '');
  return mat;
}
