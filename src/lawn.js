// The hero lawn: a live field of grass the visitor can mow, clear of leaves, or clear of snow.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const X0 = -18, X1 = 18, Z0 = -9.4, Z1 = 6.6;
const W = X1 - X0, D = Z1 - Z0;
const LANE = 1.5, MW = 288, MH = 128;
const C = (h) => new THREE.Color(h);

const SEASONS = {
  summer: { h: .62, cutH: .2, base: '#16420a', tip: '#629f22', a: '#86c036', b: '#46851d', leaf: 0, snow: 0, tree: '#5c9c33', spray: '#7fc22e' },
  fall:   { h: .3,  cutH: .2, base: '#33420f', tip: '#94a03a', a: '#a3b845', b: '#74902c', leaf: 1, snow: 0, tree: '#e08a30', spray: '#c4691f' },
  winter: { h: .12, cutH: .14, base: '#3a4720', tip: '#8d9858', a: '#98a565', b: '#76874a', leaf: 0, snow: 1, tree: '#8b7b6c', spray: '#ffffff' },
};

// Repeatable random numbers so the scene looks the same on each visit
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

export function startLawn(canvas, hero, { still = false } = {}) {
  const small = matchMedia('(max-width: 760px)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  let dpr = Math.min(devicePixelRatio || 1, small ? 2 : 1.6);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, .1, 400);

  scene.add(new THREE.HemisphereLight('#dcecff', '#5d6b45', 1.9));
  const sun = new THREE.DirectionalLight('#fff1d6', 2.6);
  sun.position.set(-8, 12, 9);
  scene.add(sun);

  /* ---- what has been cut: R = cut, G = direction of travel ---- */
  const mask = new Uint8Array(MW * MH * 4);
  const tex = new THREE.DataTexture(mask, MW, MH);
  tex.magFilter = tex.minFilter = THREE.LinearFilter;

  const U = {
    uTime: { value: 0 }, uMask: { value: tex }, uMower: { value: new THREE.Vector3() },
    uH: { value: 0 }, uCutH: { value: 0 }, uLeaf: { value: 0 }, uSnow: { value: 0 }, uGrow: { value: 1 },
    uBase: { value: C('#000') }, uTip: { value: C('#000') }, uA: { value: C('#000') }, uB: { value: C('#000') },
  };
  const common = `
    uniform sampler2D uMask; uniform float uTime,uH,uCutH,uLeaf,uSnow,uGrow; uniform vec3 uMower;
    vec2 fieldUv(vec2 p){ return vec2((p.x-(${X0.toFixed(1)}))/${W.toFixed(1)}, (p.y-(${Z0.toFixed(1)}))/${D.toFixed(1)}); }
    float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
    float shade(vec2 p){ // soft shadow under the machine and at the foot of the fence
      vec2 d=(p-uMower.xy-vec2(.35,-.3))/vec2(1.05,1.25);
      return (1.-.62*exp(-dot(d,d)*1.5))*mix(.62,1.,smoothstep(${Z0.toFixed(1)},${(Z0 + 1.6).toFixed(1)},p.y)); }`;

  /* ---- grass ---- */
  const COUNT = small ? 52000 : 125000;
  const blade = new THREE.InstancedBufferGeometry();
  blade.setAttribute('position', new THREE.BufferAttribute(new Float32Array([
    -.5, 0, 0, .5, 0, 0, -.42, .45, 0, .42, .45, 0, -.26, .8, 0, .26, .8, 0, 0, 1, 0]), 3));
  blade.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 4, 5, 6]);
  const pos = new Float32Array(COUNT * 2), ran = new Float32Array(COUNT * 4);
  for (let i = 0; i < COUNT; i++) {
    pos[i * 2] = X0 + rnd() * W;
    pos[i * 2 + 1] = Z0 + Math.pow(rnd(), .8) * D;
    for (let k = 0; k < 4; k++) ran[i * 4 + k] = rnd();
  }
  blade.setAttribute('aPos', new THREE.InstancedBufferAttribute(pos, 2));
  blade.setAttribute('aRan', new THREE.InstancedBufferAttribute(ran, 4));
  blade.instanceCount = COUNT;
  const grass = new THREE.Mesh(blade, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: U,
    vertexShader: common + `
      attribute vec2 aPos; attribute vec4 aRan;
      uniform vec3 uBase,uTip,uA,uB; varying vec3 vC;
      void main(){
        vec4 m=texture2D(uMask,fieldUv(aPos)); float cut=smoothstep(.25,.75,m.r), dir=m.g*2.-1.;
        float patchy=noise(aPos*.55);
        float h=mix(uH*(.55+.6*aRan.y+.35*patchy)*uGrow+uCutH*(1.-uGrow), uCutH*(.8+.4*aRan.y), cut);
        float y=position.y, a=(aRan.x-.5)*2.4;
        float wd=(.034+.03*aRan.z)*(1.+max(0.,-aPos.y)*.06);
        vec3 p=vec3(cos(a)*position.x*wd, y*h, sin(a)*position.x*wd);
        float wind=sin(uTime*1.5+aPos.x*.55+aPos.y*.8)*.5+sin(uTime*2.7+aPos.x*1.7)*.22;
        p.x+=y*y*h*((aRan.w-.5)*.75+wind*.34*(1.-cut));
        p.z+=y*y*h*((aRan.z-.5)*.5+dir*cut*.7);
        vec3 wild=mix(uBase,uTip*(.72+.4*aRan.y+.25*patchy),pow(y,.8));
        vec3 lawn=mix(uBase*1.25,dir>0.?uA:uB,.35+.65*y)*(.9+.2*aRan.y);
        vC=mix(wild,lawn,cut)*shade(aPos);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p+vec3(aPos.x,0.,aPos.y),1.);
      }`,
    fragmentShader: `varying vec3 vC; void main(){ gl_FragColor=vec4(vC,1.);
#include <colorspace_fragment>
}`,
  }));
  grass.frustumCulled = false;
  scene.add(grass);

  const soil = new THREE.Mesh(new THREE.PlaneGeometry(90, 40), new THREE.ShaderMaterial({
    uniforms: U, vertexShader: 'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform vec3 uBase; void main(){ gl_FragColor=vec4(uBase*1.1,1.);
#include <colorspace_fragment>
}`,
  }));
  soil.rotation.x = -Math.PI / 2; soil.position.set(0, -.02, Z0 - .4 + 20);
  scene.add(soil);

  /* ---- fallen leaves ---- */
  const LEAVES = small ? 3800 : 8500;
  const leafG = new THREE.InstancedBufferGeometry();
  leafG.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, -.5, .34, .1, 0, 0, 0, .5, -.34, .1, 0]), 3));
  leafG.setIndex([0, 1, 2, 0, 2, 3]);
  const lp = new Float32Array(LEAVES * 2), lr = new Float32Array(LEAVES * 4);
  for (let i = 0; i < LEAVES; i++) {
    lp[i * 2] = X0 + rnd() * W; lp[i * 2 + 1] = Z0 + rnd() * D;
    for (let k = 0; k < 4; k++) lr[i * 4 + k] = rnd();
  }
  leafG.setAttribute('aPos', new THREE.InstancedBufferAttribute(lp, 2));
  leafG.setAttribute('aRan', new THREE.InstancedBufferAttribute(lr, 4));
  const leaves = new THREE.Mesh(leafG, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: U,
    vertexShader: common + `
      attribute vec2 aPos; attribute vec4 aRan; varying vec3 vC;
      void main(){
        float cut=smoothstep(.2,.6,texture2D(uMask,fieldUv(aPos)).r);
        float s=(.2+.2*aRan.x)*(1.-cut)*uLeaf*uGrow; float a=aRan.y*6.283;
        vec3 p=position*s; p=vec3(cos(a)*p.x-sin(a)*p.z, p.y+position.z*s*(aRan.z-.5)*1.4, sin(a)*p.x+cos(a)*p.z);
        p+=vec3(aPos.x,.2+.16*aRan.w+(1.-uGrow)*5.*aRan.z,aPos.y);
        vec3 c=mix(vec3(.50,.13,.025),vec3(.80,.36,.04),aRan.w); c=mix(c,vec3(.24,.10,.035),step(.72,aRan.z));
        vC=c*(.8+.4*aRan.x)*shade(aPos);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `varying vec3 vC; void main(){ gl_FragColor=vec4(vC,1.);
#include <colorspace_fragment>
}`,
  }));
  leaves.frustumCulled = false;
  scene.add(leaves);

  /* ---- snow ---- */
  const snowG = new THREE.PlaneGeometry(W, D, small ? 170 : 288, small ? 80 : 128);
  snowG.rotateX(-Math.PI / 2); snowG.translate((X0 + X1) / 2, 0, (Z0 + Z1) / 2);
  const snow = new THREE.Mesh(snowG, new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: common + `
      varying vec3 vN; varying vec2 vP; varying float vH;
      float sh(vec2 p){ float c=smoothstep(.15,.85,texture2D(uMask,fieldUv(p)).r);
        return (.5+.2*noise(p*.7)+.05*noise(p*3.))*uSnow*uGrow*(1.-c)-.12*c-.1*(1.-uSnow); }
      void main(){
        vec2 p=position.xz; float e=.13; vH=sh(p); vP=p;
        vN=normalize(vec3(sh(p-vec2(e,0))-sh(p+vec2(e,0)),2.*e,sh(p-vec2(0,e))-sh(p+vec2(0,e))));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p.x,vH,p.y,1.);
      }`,
    fragmentShader: common + `
      varying vec3 vN; varying vec2 vP; varying float vH;
      void main(){
        float d=clamp(dot(normalize(vN),normalize(vec3(-.62,.55,.5))),0.,1.);
        vec3 c=mix(vec3(.36,.47,.64),vec3(.96,.97,1.),smoothstep(.05,.72,d));
        c+=step(.994,hash(floor(vP*42.)))*.2; c*=mix(1.,shade(vP),.7);
        gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}`,
  }));
  snow.frustumCulled = false;
  scene.add(snow);

  /* ---- cedar fence, dog-ear pickets on dark posts ---- */
  const s = new THREE.Shape();
  s.moveTo(-.14, 0); s.lineTo(.14, 0); s.lineTo(.14, 1.86); s.lineTo(.08, 1.94); s.lineTo(-.08, 1.94); s.lineTo(-.14, 1.86);
  const picketG = new THREE.ExtrudeGeometry(s, { depth: .05, bevelEnabled: false });
  const span = 56, NP = Math.floor(span / .3);
  const pickets = new THREE.InstancedMesh(picketG, new THREE.MeshLambertMaterial(), NP);
  const M = new THREE.Matrix4(), col = C('#fff');
  for (let i = 0; i < NP; i++) {
    M.makeTranslation(-span / 2 + i * .3, (rnd() - .5) * .03, Z0 - .35);
    pickets.setMatrixAt(i, M);
    pickets.setColorAt(i, col.set(['#c98f56', '#b87b45', '#d5a06a', '#a96c3b', '#c2854c'][Math.floor(rnd() * 5)]));
  }
  scene.add(pickets);
  const capMat = new THREE.MeshLambertMaterial({ color: '#ffffff' });
  const fenceSnow = new THREE.Mesh(new THREE.BoxGeometry(span, .1, .16), capMat);
  fenceSnow.position.set(0, 1.97, Z0 - .33);
  scene.add(fenceSnow);

  /* ---- trees over the fence ---- */
  // Foliage is made of small blades, like the lawn, so everything reads as one material
  const pine = new THREE.MeshLambertMaterial({ color: '#2f5136', side: THREE.DoubleSide });
  const crown = new THREE.MeshLambertMaterial({ color: '#3f7a25', side: THREE.DoubleSide });
  const bark = new THREE.MeshLambertMaterial({ color: '#5b4636' });
  const tuft = new THREE.BufferGeometry();
  tuft.setAttribute('position', new THREE.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, 0, 1, 0, 0, 0, -.5, 0, 0, .5, 0, 1, 0], 3));
  tuft.setAttribute('normal', new THREE.Float32BufferAttribute([0, .8, .6, 0, .8, .6, 0, .8, .6, 0, .8, .6, 0, .8, .6, 0, .8, .6], 3));
  const crowns = [], Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), V = new THREE.Vector3(), S = new THREE.Vector3(), T = new THREE.Vector3();
  const addPine = (x, z, k) => {
    const n = small ? 900 : 1900, m = new THREE.InstancedMesh(tuft, pine, n);
    for (let i = 0; i < n; i++) {
      const u = Math.pow(rnd(), .72), tier = .78 + .3 * (1 - (u * 9 % 1)), r = (1 - u) * 1.62 * k * tier * (.45 + .55 * Math.sqrt(rnd())), a = rnd() * 6.283;
      T.set(x + Math.cos(a) * r, (.7 + u * 5.7) * k, z + Math.sin(a) * r);
      V.set(Math.cos(a), -.35 + u * 1.2, Math.sin(a)).normalize();
      Q.setFromUnitVectors(UP, V); S.set(.24 * k, (.34 + rnd() * .34) * k, .24 * k);
      m.setMatrixAt(i, M.compose(T, Q, S));
      const lit = .5 + .5 * (r / (1.62 * k)) + .35 * (-Math.cos(a) * .6 + Math.sin(a) * .5) + rnd() * .3;
      m.setColorAt(i, col.setScalar(lit));
    }
    m.frustumCulled = false; scene.add(m);
    const t = new THREE.Mesh(new THREE.CylinderGeometry(.08 * k, .16 * k, 4 * k, 7), bark); t.position.set(x, 2 * k, z); scene.add(t);
  };
  const addTree = (x, z, k) => {
    const limb = (r, len, px, py, tilt, turn) => {
      const g = new THREE.CylinderGeometry(r * .5, r, len, 6); g.translate(0, len / 2, 0);
      const b = new THREE.Mesh(g, bark); b.position.set(px, py, z); b.rotation.set(turn, 0, tilt); scene.add(b);
    };
    limb(.17 * k, 3.6 * k, x, 0, 0, 0);
    for (let i = 0; i < 9; i++) limb(.07 * k, (1.1 + rnd() * 1.1) * k, x, (1.7 + i * .2) * k, (i % 2 ? 1 : -1) * (.4 + rnd() * .5), (rnd() - .5) * 1.1);
    const n = small ? 1100 : 2400, m = new THREE.InstancedMesh(tuft, crown, n);
    const puffs = Array.from({ length: 8 }, () => [(rnd() - .5) * 2.1 * k, (2.7 + rnd() * 1.9) * k, (rnd() - .5) * 1.3 * k, (.75 + rnd() * .4) * k]);
    for (let i = 0; i < n; i++) {
      const [a, b, c, r] = puffs[i % 8];
      V.set(rnd() - .5, rnd() - .5, rnd() - .5).normalize(); const d = r * (.6 + .4 * rnd());
      T.set(x + a + V.x * d, b + V.y * d, z + c + V.z * d);
      m.setColorAt(i, col.setScalar(.62 + .42 * (V.y * .7 - V.x * .45) + rnd() * .3));
      Q.setFromUnitVectors(UP, V); S.setScalar((.2 + rnd() * .14) * k);
      m.setMatrixAt(i, M.compose(T, Q, S));
    }
    m.frustumCulled = false; scene.add(m); crowns.push(m);
  };
  addPine(9.6, -14, 1); addPine(12.6, -17, 1.25); addPine(17, -16, 1.05); addPine(22, -19, 1.4); addPine(-23, -18, .8);
  addTree(14.6, -12.5, .95); addTree(6.2, -16, .8);

  /* ---- Sierra ridgelines ---- */
  const ridge = (z, base, amp, color, cap, off) => {
    const n = 260, w = 260, v = [], idx = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n * 14 + off;
      let h = 0, a = 1, f = .55;
      for (let o = 0; o < 6; o++) { h += (1 - Math.abs(Math.sin(t * f + o * 1.9 + off))) * a; a *= .5; f *= 2.17; }
      const x = (i / n - .5) * w;
      v.push(x, -60, z, x, base + h * amp, z);
      if (i < n) { const q = i * 2; idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { c: { value: C(color) }, cap: { value: cap }, uSnow: U.uSnow },
      vertexShader: 'varying vec3 p; void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform vec3 c; uniform float cap,uSnow; varying vec3 p;
        void main(){ float j=sin(p.x*1.7+p.y*2.1)*.5+sin(p.x*4.3-p.y*1.3)*.35+sin(p.x*9.1+p.y*5.)*.2;
          float k=smoothstep(cap-uSnow*3.4,cap-uSnow*3.4+.5,p.y+j*.9);
          vec3 b=mix(c*1.35,c*.92,smoothstep(0.,9.,p.y))*(.95+.05*j); gl_FragColor=vec4(mix(b,vec3(.87,.91,.97),k*.92),1.);
#include <colorspace_fragment>
}`,
    }));
    m.frustumCulled = false; scene.add(m);
  };
  ridge(-125, 1.2, 5.6, '#86a0c0', 11.4, 3.1);
  ridge(-100, 1.2, 3.1, '#7d97a6', 99, 6.2);
  ridge(-80, 1, 1.7, '#7f9468', 99, 9.7);

  /* ---- the machine ---- */
  const mower = new THREE.Group();
  const mat = (c, r = .45, m = .1) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  const black = mat('#17191a'), lime = mat('#76e010', .35), steel = mat('#b9bfc3', .3, .6), rubber = mat('#0c0c0c', .9);
  const add = (g, m, x, y, z, parent = mower) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); parent.add(o); return o; };
  add(new RoundedBoxGeometry(1.24, .3, 1.42, 3, .12), lime, 0, .42, 0);
  add(new RoundedBoxGeometry(1.3, .1, 1.5, 2, .05), black, 0, .29, 0);
  add(new RoundedBoxGeometry(.62, .36, .66, 3, .1), black, 0, .72, -.08);
  add(new THREE.CylinderGeometry(.2, .22, .12, 20), steel, 0, .95, -.08);
  add(new RoundedBoxGeometry(.2, .16, .3, 2, .05), steel, .4, .66, -.05);
  const wheels = [];
  for (const [x, z, r] of [[-.68, -.52, .24], [.68, -.52, .24], [-.68, .52, .3], [.68, .52, .3]]) {
    const w = add(new THREE.CylinderGeometry(r, r, .16, 22), rubber, x, r, z); w.rotation.z = Math.PI / 2;
    add(new THREE.CylinderGeometry(r * .5, r * .5, .18, 14), steel, 0, 0, 0, w); wheels.push(w);
  }
  const bar = (x) => { const b = add(new THREE.CylinderGeometry(.03, .03, 1.7, 8), black, x, 1.02, 1.18); b.rotation.x = .88; };
  bar(-.42); bar(.42);
  const grip = add(new THREE.CylinderGeometry(.045, .045, .92, 10), rubber, 0, 1.56, 1.84); grip.rotation.z = Math.PI / 2;
  const bag = add(new RoundedBoxGeometry(.78, .52, .8, 3, .14), mat('#2b2f31', .95), 0, .66, 1.02);
  const blower = new THREE.Group();
  add(new RoundedBoxGeometry(1.44, .66, .5, 2, .06), lime, 0, .42, -.86, blower);
  add(new RoundedBoxGeometry(1.26, .46, .1, 2, .04), rubber, 0, .4, -1.09, blower);
  const chute = add(new THREE.CylinderGeometry(.13, .17, .74, 14), black, .1, 1.05, -.8, blower); chute.rotation.z = -.32;
  mower.add(blower);
  scene.add(mower);

  /* ---- clippings, leaves or snow thrown while working ---- */
  const NS = 170, sp = Array.from({ length: NS }, () => ({ l: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), r: 0 }));
  const sprayMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  const spray = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, .5), sprayMat, NS);
  spray.frustumCulled = false; scene.add(spray);
  let si = 0;

  /* ---- mask painting ---- */
  const lanes = Math.floor(W / LANE);
  const laneX = (i) => X0 + LANE * (i + .5);
  let fresh = 0;
  function cutAt(x, z, dir) {
    const cx = (x - X0) / W * MW, cz = (z - Z0) / D * MH, rx = LANE * .54 / W * MW, rz = .75 / D * MH;
    for (let j = Math.max(0, Math.floor(cz - rz)); j <= Math.min(MH - 1, cz + rz); j++)
      for (let i = Math.max(0, Math.floor(cx - rx)); i <= Math.min(MW - 1, cx + rx); i++) {
        const o = (j * MW + i) * 4;
        if (mask[o] < 200) fresh++;
        mask[o] = 255; mask[o + 1] = dir > 0 ? 255 : 0;
      }
  }
  const laneDone = (i) => {
    let c = 0, n = 0; const px = Math.floor((laneX(i) - X0) / W * MW);
    for (let j = 6; j < MH - 6; j += 4) { n++; if (mask[(j * MW + px) * 4] > 200) c++; }
    return c / n;
  };
  const ZA = Z0 + .9, ZB = Z1 - .4;
  const mowLane = (i, dir) => { for (let z = Z0; z <= Z1; z += .2) cutAt(laneX(i), z, dir); };

  /* ---- season ---- */
  let cur = 'summer', target = SEASONS.summer, grow = 1;
  const P = { x: 0, z: 0, a: 0, v: 0 };
  let goal = null, plan = [], user = 0, doneAt = 0, paused = false;
  function reset() {
    mask.fill(0);
    for (let i = 0; i < mask.length; i += 4) mask[i + 1] = 128;
    // Start with a strip already done so the difference is clear at first sight
    const mid = small ? Math.floor(lanes / 2) - 1 : Math.floor(lanes * .42);
    for (let i = 0; i < mid; i++) mowLane(i, i % 2 ? 1 : -1);
    if (still) mowLane(mid, 1);
    tex.needsUpdate = true;
    P.x = laneX(mid); P.z = still ? 1.5 : ZB; P.a = 0; plan = [[laneX(mid), ZA]]; goal = null; doneAt = 0;
    if (still) P.z = 0;
  }
  function apply(k) {
    const t = target, mixN = (u, v) => { u.value += (v - u.value) * k; };
    mixN(U.uH, t.h); mixN(U.uCutH, t.cutH); mixN(U.uLeaf, t.leaf); mixN(U.uSnow, t.snow);
    U.uBase.value.lerp(C(t.base), k); U.uTip.value.lerp(C(t.tip), k); U.uA.value.lerp(C(t.a), k); U.uB.value.lerp(C(t.b), k);
    crown.color.lerp(C(t.tree), k);
    const bare = 1 - U.uSnow.value * .999;
    crowns.forEach((c) => { c.visible = bare > .4; });
    pine.color.lerp(C(t.snow ? '#9db4ad' : '#477a4f'), k);
    snow.visible = U.uSnow.value > .02; leaves.visible = U.uLeaf.value > .02;
    fenceSnow.visible = U.uSnow.value > .5; bag.visible = !t.snow; blower.visible = !!t.snow;
  }
  function setSeason(name) {
    cur = name; target = SEASONS[name]; sprayMat.color.set(target.spray);
    grow = still ? 1 : 0; reset();
    if (still) { apply(1); draw(); }
  }

  /* ---- steering ---- */
  const ray = new THREE.Raycaster(), floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3(), nd = new THREE.Vector2();
  function steer(e) {
    if (still || paused) return;
    const r = canvas.getBoundingClientRect();
    nd.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(nd, camera);
    if (!ray.ray.intersectPlane(floor, hit) || hit.z < Z0 - 3) return;
    goal = [THREE.MathUtils.clamp(hit.x, X0 + .6, X1 - .6), THREE.MathUtils.clamp(hit.z, ZA, ZB)];
    if (!user) hero.dispatchEvent(new Event('steered'));
    user = 2.6; plan = [];
  }
  canvas.addEventListener('pointermove', steer);
  canvas.addEventListener('pointerdown', steer);

  function nextJob() {
    let best = -1, bd = 1e9;
    for (let i = 0; i < lanes; i++) {
      if (Math.abs(laneX(i)) > viewHalf + 1) continue;
      if (laneDone(i) < .86) { const d = Math.abs(laneX(i) - P.x); if (d < bd) { bd = d; best = i; } }
    }
    if (best < 0) return false;
    const near = Math.abs(P.z - ZB) < Math.abs(P.z - ZA);
    plan = near ? [[laneX(best), ZB], [laneX(best), ZA]] : [[laneX(best), ZA], [laneX(best), ZB]];
    return true;
  }

  function step(dt) {
    U.uTime.value += dt;
    grow = Math.min(1, grow + dt / 1.1); U.uGrow.value = grow * grow * (3 - 2 * grow);
    apply(1 - Math.exp(-dt * 6));
    user = Math.max(0, user - dt);
    let tgt = null;
    if (user > 0 && goal) tgt = goal;
    else {
      goal = null;
      if (!plan.length && !doneAt && !nextJob()) doneAt = U.uTime.value;
      if (plan.length) tgt = plan[0];
      if (doneAt && U.uTime.value - doneAt > 7) { grow = 0; reset(); }
    }
    let speed = 0;
    if (tgt) {
      const dx = tgt[0] - P.x, dz = tgt[1] - P.z, dist = Math.hypot(dx, dz);
      const max = user > 0 ? 13 : 5.2;
      if (dist < .12) { if (user <= 0) plan.shift(); }
      else {
        speed = Math.min(max, dist * 6 + .6);
        const want = Math.atan2(-dx, -dz);
        let da = ((want - P.a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
        P.a += da * (1 - Math.exp(-dt * 9));
        const mv = Math.min(dist, speed * dt), n = Math.max(1, Math.ceil(mv / .15));
        fresh = 0;
        for (let i = 0; i < n; i++) {
          P.x += dx / dist * mv / n; P.z += dz / dist * mv / n;
          cutAt(P.x, P.z, Math.abs(dz) > Math.abs(dx) * 2 ? dz : dx);
        }
        tex.needsUpdate = true;
        wheels.forEach((w) => { w.rotation.x -= mv / .27; });
        for (let q = Math.min(7, Math.ceil(fresh / 9)); q > 0; q--) {
          const o = sp[si = (si + 1) % NS]; const w = cur === 'winter';
          o.l = 1; o.r = rnd() * 6;
          o.p.set(P.x + (rnd() - .5) * .7, w ? 1.3 : .4, P.z + (rnd() - .5) * .5);
          o.v.set((w ? 3.4 : 1.7) * (.5 + rnd()), (w ? 3.6 : 1.8) * (.6 + rnd() * .7), (rnd() - .5) * 1.8);
        }
      }
    }
    P.v = speed;
    for (let i = 0; i < NS; i++) {
      const o = sp[i]; let k = 0;
      if (o.l > 0) { o.l -= dt * 1.15; o.v.y -= 7 * dt; o.p.addScaledVector(o.v, dt); if (o.p.y < .05) o.l = 0; k = Math.max(0, o.l) * (cur === 'summer' ? .1 : cur === 'winter' ? .24 : .19); }
      M.makeRotationFromEuler(new THREE.Euler(o.r + o.l * 9, o.r * 2, o.l * 7)).scale(new THREE.Vector3(k, k, k)).setPosition(o.p);
      spray.setMatrixAt(i, M);
    }
    spray.instanceMatrix.needsUpdate = true;
  }
  function draw() {
    mower.position.set(P.x, Math.sin(U.uTime.value * 38) * .006 * (P.v > 0 ? 1 : 0), P.z);
    mower.rotation.y = P.a; U.uMower.value.set(P.x, P.z, 0);
    renderer.render(scene, camera);
  }

  let viewHalf = 18;
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const tall = w / h < .95;
    camera.fov = tall ? 50 : 38;
    camera.position.set(0, tall ? 5.4 : 4.7, tall ? 15.5 : 15);
    camera.lookAt(0, tall ? 3.1 : 2.75, -6);
    camera.updateProjectionMatrix();
    viewHalf = Math.min(17, Math.tan(camera.fov * Math.PI / 360) * camera.aspect * 21);
    if (still) draw();
  }
  new ResizeObserver(resize).observe(canvas);

  setSeason('summer'); grow = 1; apply(1); resize(); draw();
  if (still) return { setSeason, setPaused() {} };

  let on = true, last = 0, slow = 0, frames = 0;
  new IntersectionObserver(([e]) => { on = e.isIntersecting; last = 0; }).observe(canvas);
  function loop(t) {
    requestAnimationFrame(loop);
    if (!on || paused || document.hidden) { last = 0; return; }
    const raw = last ? (t - last) / 1000 : .016; last = t;
    step(Math.min(raw, .05)); draw();
    // Lighten the scene on slower phones and laptops
    frames++; slow += raw;
    if (frames === 45) {
      if (slow / 45 > .026) {
        if (dpr > 1) { dpr = Math.max(1, dpr * .75); resize(); }
        else if (blade.instanceCount > 26000) blade.instanceCount = Math.floor(blade.instanceCount * .7);
      }
      frames = 0; slow = 0;
    }
  }
  requestAnimationFrame(loop);
  return { setSeason, setPaused(v) { paused = v; } };
}
