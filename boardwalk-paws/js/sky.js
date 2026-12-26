// Sky dome, drifting clouds, the animated ocean and far-away sights.
import * as THREE from 'three';
import { bakeGeometry, toyMaterial, uTime } from './batch.js';
import { getExpandedTerrainY } from './world_expansion.js';

export const HORIZON = 0xc4f0ff;
export const SUN_DIR = new THREE.Vector3(18, 30, 16).normalize();

export function buildSky(scene) {
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(280, 24, 14),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: { sun: { value: SUN_DIR } },
      vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        uniform vec3 sun; varying vec3 vD;
        void main(){
          vec3 d = normalize(vD);
          float h = max(d.y, 0.0);
          vec3 low = vec3(0.77,0.94,1.0), mid = vec3(0.36,0.78,1.0), top = vec3(0.13,0.50,0.95);
          vec3 c = mix(low, mid, smoothstep(0.0, 0.28, h));
          c = mix(c, top, smoothstep(0.22, 0.95, h));
          float s = max(dot(d, sun), 0.0);
          c += vec3(1.0,0.86,0.5) * (pow(s, 24.0) * 0.28 + pow(s, 260.0) * 0.6);
          c = mix(c, vec3(1.0,0.98,0.86), smoothstep(0.9965, 0.9975, s));
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    })
  );
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  dome.userData.dyn = true;
  scene.add(dome);

  // Puffy clouds: one instanced mesh, drifting forever
  const puffs = new THREE.Group();
  const white = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: 0xffffff, emissiveIntensity: 0.62 });
  for (const [x, y, z, s] of [[0, 0, 0, 5], [5, -0.6, 0.6, 3.8], [-5, -0.9, -0.4, 3.6], [2, 2.4, -0.6, 3.6], [8.4, -1.6, 0, 2.4], [-8.2, -1.7, 0.4, 2.3]]) {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 2), white);
    m.position.set(x, y, z);
    m.scale.y = 0.72;
    puffs.add(m);
  }
  const N = 16;
  const clouds = new THREE.InstancedMesh(bakeGeometry(puffs), new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: 1, emissive: 0xdff4ff, emissiveIntensity: 0.55, fog: false,
  }), N);
  clouds.frustumCulled = false;
  clouds.userData.dyn = true;
  scene.add(clouds);
  const seeds = Array.from({ length: N }, (_, i) => ({
    a: (i / N) * 6.283 + (i % 3) * 0.21, r: 130 + ((i * 53) % 90), y: 46 + ((i * 29) % 34), s: 0.8 + ((i * 17) % 10) / 9, v: 0.004 + (i % 4) * 0.0014,
  }));
  const o = new THREE.Object3D();

  return {
    update(dt, cam) {
      dome.position.copy(cam.position);
      seeds.forEach((c, i) => {
        c.a += c.v * dt;
        o.position.set(cam.position.x * 0.8 + Math.cos(c.a) * c.r, c.y, cam.position.z * 0.8 + Math.sin(c.a) * c.r);
        o.rotation.y = -c.a;
        o.scale.setScalar(c.s);
        o.updateMatrix();
        clouds.setMatrixAt(i, o.matrix);
      });
      clouds.instanceMatrix.needsUpdate = true;
    },
  };
}

const waterUniforms = (noise) => ({
  uTime,
  noise: { value: noise },
  sun: { value: SUN_DIR },
  fogColor: { value: new THREE.Color(HORIZON) },
  fogNear: { value: 88 },
  fogFar: { value: 255 },
});

/** One cheap shader does colour-by-depth, sun sparkle, moving foam and small waves. */
export function makeWaterMaterial(noise) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: waterUniforms(noise),
    vertexShader: `
      attribute float aDepth; uniform float uTime; varying float vDepth; varying vec3 vW; varying float vF;
      void main(){
        vec4 w = modelMatrix * vec4(position, 1.0);
        float k = smoothstep(0.1, 1.2, aDepth);
        w.y += (sin(w.x*0.33 + uTime*1.2) + sin(w.z*0.41 - uTime*0.9 + w.x*0.12)) * 0.055 * k;
        vDepth = aDepth; vW = w.xyz;
        vec4 mv = viewMatrix * w; vF = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform sampler2D noise; uniform float uTime; uniform vec3 sun, fogColor; uniform float fogNear, fogFar;
      varying float vDepth; varying vec3 vW; varying float vF;
      void main(){
        vec3 a = texture2D(noise, vW.xz*0.045 + vec2(uTime*0.016, uTime*0.011)).xyz*2.0-1.0;
        vec3 b = texture2D(noise, vW.xz*0.021 - vec2(uTime*0.010, -uTime*0.013)).xyz*2.0-1.0;
        vec3 n = normalize(vec3((a.x+b.x)*0.55, 1.6, (a.y+b.y)*0.55));
        vec3 v = normalize(cameraPosition - vW);
        float d = clamp(vDepth/1.6, 0.0, 1.0);
        vec3 shallow = vec3(0.16,0.80,0.78), deep = vec3(0.012,0.30,0.56);
        vec3 c = mix(shallow, deep, smoothstep(0.0, 1.0, d));
        c += vec3(0.10,0.24,0.22) * smoothstep(0.25, 0.9, a.x*b.y*2.0 + 0.3);
        float fr = pow(1.0 - max(dot(n, v), 0.0), 3.0);
        c = mix(c, vec3(0.50,0.82,1.0), fr*0.5);
        vec3 h = normalize(sun + v);
        c += vec3(1.0,0.95,0.8) * pow(max(dot(n, h), 0.0), 220.0) * 1.6;
        float wob = (a.x + b.y) * 0.16;
        float edge = 1.0 - smoothstep(0.02, 0.17, vDepth + wob*0.5);
        float wave = smoothstep(0.80, 0.97, sin(vDepth*17.0 + uTime*1.5 + wob*9.0)) * (1.0 - smoothstep(0.05, 0.75, vDepth));
        float foam = clamp(edge + wave*0.75, 0.0, 1.0);
        c = mix(c, vec3(1.0), foam*0.85);
        float alpha = mix(0.62, 0.95, smoothstep(0.05, 0.7, d));
        alpha = max(alpha, foam*0.9) * smoothstep(-0.05, 0.03, vDepth);
        gl_FragColor = vec4(mix(c, fogColor, smoothstep(fogNear, fogFar, vF)), alpha);
        #include <colorspace_fragment>
      }`,
  });
}

/** Give a water sheet its depth attribute from the terrain below it. */
export function addDepth(geo, ox, oz, level) {
  const p = geo.attributes.position;
  const d = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) d[i] = level - getExpandedTerrainY(p.getX(i) + ox, p.getZ(i) + oz);
  geo.setAttribute('aDepth', new THREE.BufferAttribute(d, 1));
  return geo;
}

export function buildOcean(scene, noise, level) {
  // Rows are packed tight near the beach (for crisp foam) and stretch to the horizon
  const geo = new THREE.PlaneGeometry(1, 1, 90, 64).rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getZ(i) + 0.5;
    p.setX(i, p.getX(i) * 640);
    p.setZ(i, t < 0.6 ? 4 + (t / 0.6) * 26 : 30 + Math.pow((t - 0.6) / 0.4, 2) * 300);
  }
  const mat = makeWaterMaterial(noise);
  const mesh = new THREE.Mesh(addDepth(geo, 0, 0, level), mat);
  mesh.position.y = level;
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  mesh.userData.dyn = true;
  scene.add(mesh);
  return { mesh, mat };
}

/** Sailboats, islands and hot-air balloons on the horizon. */
export function buildFarSights(scene) {
  const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...extra });
  const part = (g, geo, color, x, y, z) => {
    const m = new THREE.Mesh(geo, std(color));
    m.position.set(x, y, z);
    g.add(m);
    return m;
  };
  for (const [x, z, s] of [[-95, 168, 1.5], [30, 205, 2.1], [128, 160, 1.3]]) {
    const g = new THREE.Group();
    part(g, new THREE.SphereGeometry(9, 14, 8), 0xf6dfa4, 0, -4.5, 0).scale.set(1.7, 0.7, 1);
    part(g, new THREE.IcosahedronGeometry(5.5, 1), 0x54c95c, -2, 1.6, 0).scale.set(1.5, 0.75, 1);
    part(g, new THREE.IcosahedronGeometry(3.6, 1), 0x3fb357, 5, 1.2, 1).scale.set(1.2, 0.8, 1);
    g.position.set(x, 0, z);
    g.scale.setScalar(s);
    scene.add(g);
  }
  const movers = [];
  for (const [x, z, col] of [[-48, 78, 0xff5d57], [36, 92, 0xffd447], [84, 70, 0x9b5de5]]) {
    const g = new THREE.Group();
    part(g, new THREE.CapsuleGeometry(1.1, 4.2, 4, 10).rotateZ(Math.PI / 2), 0xffffff, 0, 0.2, 0).scale.z = 0.8;
    part(g, new THREE.CylinderGeometry(0.1, 0.1, 7), 0x7c4a24, 0, 4, 0);
    const sail = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(3.1, 0), new THREE.Vector2(0, 5.6)]);
    const sg = new THREE.ExtrudeGeometry(sail, { depth: 0.08, bevelEnabled: false });
    part(g, sg, col, 0.2, 1.5, 0);
    const jib = part(g, sg, 0xffffff, -0.2, 1.5, 0);
    jib.scale.set(-0.7, 0.8, 1);
    const mesh = new THREE.Mesh(bakeGeometry(g), toyMaterial);
    mesh.position.set(x, -0.3, z);
    mesh.userData.dyn = true;
    scene.add(mesh);
    movers.push({ mesh, boat: true, x, z, p: x });
  }
  for (const [x, y, z, a, b] of [[-60, 44, -60, 0xff5d8f, 0xfff3b0], [70, 52, -120, 0x18b7b4, 0xffbe0b], [10, 58, 90, 0x9b5de5, 0xffffff]]) {
    const g = new THREE.Group();
    const env = new THREE.SphereGeometry(6, 20, 14);
    const cp = env.attributes.position;
    const cols = new Float32Array(cp.count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < cp.count; i++) {
      c.set(Math.floor(((Math.atan2(cp.getZ(i), cp.getX(i)) + 3.15) / 6.3) * 12) % 2 ? a : b).toArray(cols, i * 3);
      if (cp.getY(i) < 0) {
        const k = 1 + cp.getY(i) * 0.09;
        cp.setX(i, cp.getX(i) * k);
        cp.setZ(i, cp.getZ(i) * k);
        cp.setY(i, cp.getY(i) * 1.25);
      }
    }
    env.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    env.computeVertexNormals();
    part(g, env, 0xffffff, 0, 0, 0);
    part(g, new THREE.BoxGeometry(2, 1.5, 2), 0xa8693a, 0, -11, 0);
    for (const [sx, sz] of [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]]) part(g, new THREE.CylinderGeometry(0.05, 0.05, 4), 0x5e3920, sx, -9, sz);
    const mesh = new THREE.Mesh(bakeGeometry(g), toyMaterial);
    mesh.userData.dyn = true;
    scene.add(mesh);
    movers.push({ mesh, x, y, z, p: x });
  }
  return (t) => {
    for (const m of movers) {
      if (m.boat) {
        m.mesh.position.x = m.x + Math.sin(t * 0.05 + m.p) * 22;
        m.mesh.position.y = -0.1 + Math.sin(t * 0.9 + m.p) * 0.18;
        m.mesh.rotation.z = Math.sin(t * 0.8 + m.p) * 0.06;
      } else {
        m.mesh.position.set(m.x + Math.sin(t * 0.03 + m.p) * 30, m.y + Math.sin(t * 0.25 + m.p) * 2.5, m.z + Math.cos(t * 0.03 + m.p) * 30);
      }
    }
  };
}
