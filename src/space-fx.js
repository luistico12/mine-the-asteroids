import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Shared space visuals: vivid star fields (shader points), layered nebulae,
// a ringed gas giant, a procedural environment map for PBR reflections and
// small animated shader materials for engine flames and mining beams.
// ---------------------------------------------------------------------------

export function fxRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

// Star palette in the spirit of No Man's Sky / Astroneer: ice blue, cyan,
// teal, gold, amber, rose and violet next to crisp white.
const STAR_PALETTE = [
  [0.82, 0.9, 1.0], [0.66, 0.86, 1.0], [0.5, 0.95, 1.0], [0.45, 1.0, 0.86],
  [1.0, 0.93, 0.78], [1.0, 0.8, 0.52], [1.0, 0.66, 0.46], [1.0, 0.58, 0.82],
  [0.78, 0.64, 1.0], [1.0, 1.0, 1.0],
];

// Points star field with per-star colour, size, twinkle speed and phase.
export function createStarField({
  count = 9000, radius = 470, seed = 99, yScale = 0.92, yOff = 20,
  sizeMin = 1.1, sizeMax = 3.1, bright = 0, opacity = 1, bandBias = 0,
} = {}) {
  const rnd = fxRng(seed);
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const size = new Float32Array(count);
  const phase = new Float32Array(count);
  const speed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const theta = rnd() * Math.PI * 2;
    // mostly full sphere; bandBias pulls some stars toward the galactic band
    const u = rnd();
    const phi = bandBias > 0 && rnd() < bandBias
      ? Math.PI * 0.5 + (rnd() - 0.5) * 0.9
      : Math.acos(1 - u * 2);
    const r = radius * (0.94 + rnd() * 0.12);
    pos[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
    pos[i * 3 + 1] = Math.cos(phi) * r * yScale + yOff;
    pos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
    const c = STAR_PALETTE[Math.floor(rnd() * STAR_PALETTE.length)];
    const b = 0.55 + rnd() * 0.45 + bright;
    col[i * 3] = c[0] * b; col[i * 3 + 1] = c[1] * b; col[i * 3 + 2] = c[2] * b;
    const big = rnd();
    size[i] = sizeMin + Math.pow(big, 3.4) * (sizeMax - sizeMin);
    phase[i] = rnd() * Math.PI * 2;
    speed[i] = 0.5 + rnd() * 2.1;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
  geo.setAttribute('aSpeed', new THREE.BufferAttribute(speed, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uPixelRatio: { value: 1.5 }, uOpacity: { value: opacity }, uSizeMul: { value: 1 } },
    vertexShader: [
      'attribute vec3 aColor; attribute float aSize; attribute float aPhase; attribute float aSpeed;',
      'uniform float uTime; uniform float uPixelRatio; uniform float uSizeMul;',
      'varying vec3 vColor; varying float vTw;',
      'void main() {',
      '  vColor = aColor;',
      '  vTw = 0.7 + 0.3 * sin(uTime * aSpeed + aPhase);',
      '  vec4 mv = modelViewMatrix * vec4(position, 1.0);',
      '  gl_Position = projectionMatrix * mv;',
      '  gl_PointSize = aSize * uPixelRatio * uSizeMul * (0.85 + 0.22 * vTw);',
      '}',
    ].join('\n'),
    fragmentShader: [
      'uniform float uOpacity; varying vec3 vColor; varying float vTw;',
      'void main() {',
      '  vec2 p = gl_PointCoord - 0.5;',
      '  float d = length(p);',
      '  float core = smoothstep(0.5, 0.02, d);',
      '  float halo = exp(-d * d * 15.0) * 0.55;',
      '  float a = (core * core + halo) * vTw * uOpacity;',
      '  vec3 c = vColor * (1.0 + (1.0 - smoothstep(0.0, 0.24, d)) * 0.85);',
      '  gl_FragColor = vec4(c, a);',
      '}',
    ].join('\n'),
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return {
    points, mat, geo,
    update(t) { mat.uniforms.uTime.value = t; },
    setCount(n) { geo.setDrawRange(0, Math.min(count, n)); },
    setPixelRatio(pr) { mat.uniforms.uPixelRatio.value = Math.min(2, pr || 1); },
  };
}

// Vivid tileable space nebula (equirectangular 512x256).
export function makeNebulaTexture(seed = 2027, style = 0) {
  const W = 512, H = 256;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const img = g.createImageData(W, H);
  const d = img.data;
  const rnd = fxRng(seed);
  const blobs = [];
  const palettes = [
    ['#18d8ff', '#ff4fd0', '#ffb347', '#7a5cff', '#3dffc0'],
    ['#5b6cff', '#ff5ea8', '#36e0ff', '#ffd166', '#9d6bff'],
    ['#2fe6c8', '#6f7bff', '#ff7a59', '#ff5fc8', '#ffe08a'],
  ];
  const pal = palettes[style % palettes.length];
  for (let i = 0; i < 9; i++) {
    const hex = pal[Math.floor(rnd() * pal.length)];
    const n = parseInt(hex.slice(1), 16);
    const bx = rnd(), by = 0.22 + rnd() * 0.56, br = 0.1 + rnd() * 0.18;
    blobs.push({ x: bx, y: by, r: br, col: [(n >> 16) & 255, (n >> 8) & 255, n & 255], a: 0.34 + rnd() * 0.3, ex: 1.4 + rnd() * 1.6 });
  }
  const bands = [[0.5, 0.2, [70, 120, 255]], [0.44, 0.14, [40, 220, 200]], [0.58, 0.12, [220, 70, 200]]];
  let i = 0;
  for (let y = 0; y < H; y++) {
    const v = y / H;
    for (let x = 0; x < W; x++, i += 4) {
      const u = x / W;
      // deep indigo base with a soft galactic band
      let r = 5, gg = 7, b = 18;
      for (const [bc, bw, col] of bands) {
        const k = Math.exp(-Math.pow((v - bc) / bw, 2));
        r += col[0] * k * 0.16; gg += col[1] * k * 0.16; b += col[2] * k * 0.2;
      }
      for (const bl of blobs) {
        let dx = Math.abs(u - bl.x); if (dx > 0.5) dx = 1 - dx;
        const dy = (v - bl.y) * 1.25;
        const q = (dx * dx * bl.ex * bl.ex + dy * dy) / (bl.r * bl.r);
        if (q > 3.2) continue;
        // wispy structure
        const wisp = 0.62 + 0.38 * Math.sin(u * 46 + v * 37 + bl.x * 31) * Math.sin(u * 21 - v * 43 + bl.y * 17);
        const k = Math.exp(-q * 1.7) * bl.a * wisp;
        r += bl.col[0] * k; gg += bl.col[1] * k; b += bl.col[2] * k;
      }
      // dark dust lanes for depth
      const lane = Math.sin(u * 31 + Math.sin(v * 17) * 2.2) * Math.sin(v * 23 + u * 13);
      const lk = clamp01(lane * 0.5 + 0.35);
      const mul = 1 - lk * 0.42 * (0.4 + 0.6 * Math.exp(-Math.pow((v - 0.5) / 0.3, 2)));
      d[i] = Math.max(0, Math.min(255, r * mul));
      d[i + 1] = Math.max(0, Math.min(255, gg * mul));
      d[i + 2] = Math.max(0, Math.min(255, b * mul));
      d[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  // colourful pinpoint stars baked into the backdrop
  for (let k = 0; k < 320; k++) {
    const x = rnd() * W, y = rnd() * H, rr = 0.5 + rnd() * 1.1;
    const col = STAR_PALETTE[Math.floor(rnd() * STAR_PALETTE.length)];
    g.fillStyle = `rgba(${Math.round(col[0] * 255)},${Math.round(col[1] * 255)},${Math.round(col[2] * 255)},${0.35 + rnd() * 0.6})`;
    g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  t.needsUpdate = true;
  return t;
}

// Animated nebula dome (BackSide sphere) with gentle breathing and colour lift.
export function createNebulaDome({ map, radius = 520, rotation = [0.18, 2.1, 0.32], additive = false, opacity = 1, boost = 0.55, tint = 0x4fd8ff } = {}) {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: map }, uTime: { value: 0 }, uOpacity: { value: opacity }, uBoost: { value: boost },
      uTint: { value: new THREE.Color(tint) },
    },
    vertexShader: [
      'varying vec2 vUv;',
      'void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    ].join('\n'),
    fragmentShader: [
      'uniform sampler2D uMap; uniform float uTime; uniform float uOpacity; uniform float uBoost; uniform vec3 uTint;',
      'varying vec2 vUv;',
      'void main() {',
      '  vec3 c = texture2D(uMap, vUv).rgb;',
      '  float band = exp(-pow((vUv.y - 0.5) / 0.42, 2.0));',
      '  float breathe = 0.9 + 0.1 * sin(uTime * 0.19 + vUv.x * 12.566 + vUv.y * 5.0);',
      '  vec3 lift = max(c - 0.14, 0.0) * uBoost;',
      '  vec3 col = (c + lift + uTint * band * 0.035) * breathe;',
      '  gl_FragColor = vec4(col, uOpacity);',
      '}',
    ].join('\n'),
    side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
    transparent: additive || opacity < 1,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 48, 24), mat);
  mesh.rotation.set(rotation[0], rotation[1], rotation[2]);
  mesh.renderOrder = additive ? -8 : -9;
  mesh.frustumCulled = false;
  return {
    mesh, mat,
    update(t) { mat.uniforms.uTime.value = t; },
  };
}

// Distant ringed gas giant with procedural cloud bands and a banded ring.
export function createRingedPlanet({ radius = 26, position = [0, 0, 0], tilt = [0.36, 0, 0.24], spin = 0.02, sunDir = [0.4, 0.6, 0.5] } = {}) {
  const group = new THREE.Group();
  group.position.set(position[0], position[1], position[2]);
  group.rotation.set(tilt[0], tilt[1], tilt[2]);
  const sun = new THREE.Vector3(sunDir[0], sunDir[1], sunDir[2]).normalize();
  const pMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 }, uSun: { value: sun },
      uA: { value: new THREE.Color(0x1fa8d8) }, uB: { value: new THREE.Color(0x6a48d8) },
      uC: { value: new THREE.Color(0xffa64d) }, uD: { value: new THREE.Color(0xff6fae) },
    },
    vertexShader: [
      'varying vec3 vN; varying vec3 vW; varying vec3 vL;',
      'void main() {',
      '  vL = position / max(1e-4, length(position));',
      '  vec4 wp = modelMatrix * vec4(position, 1.0);',
      '  vW = wp.xyz;',
      '  vN = normalize(mat3(modelMatrix) * normal);',
      '  gl_Position = projectionMatrix * viewMatrix * wp;',
      '}',
    ].join('\n'),
    fragmentShader: [
      'uniform float uTime; uniform vec3 uSun; uniform vec3 uA; uniform vec3 uB; uniform vec3 uC; uniform vec3 uD;',
      'varying vec3 vN; varying vec3 vW; varying vec3 vL;',
      'void main() {',
      '  float y = vL.y;',
      '  float warp = sin(y * 11.0 + uTime * 0.12 + sin(atan(vL.z, vL.x) * 3.0 + uTime * 0.08) * 1.2);',
      '  float b1 = 0.5 + 0.5 * sin(y * 17.0 + warp * 2.2);',
      '  float b2 = 0.5 + 0.5 * sin(y * 39.0 - warp * 3.1 + 1.7);',
      '  float b3 = 0.5 + 0.5 * sin(y * 7.0 + 0.6);',
      '  vec3 col = mix(uA, uB, smoothstep(0.2, 0.8, b1));',
      '  col = mix(col, uC, smoothstep(0.55, 0.95, b2) * 0.55);',
      '  col = mix(col, uD, smoothstep(0.6, 0.98, b3) * 0.4);',
      '  float ndl = dot(normalize(vN), normalize(uSun));',
      '  float light = clamp(ndl * 0.85 + 0.22, 0.0, 1.0);',
      '  vec3 V = normalize(cameraPosition - vW);',
      '  float rim = pow(1.0 - clamp(dot(normalize(vN), V), 0.0, 1.0), 3.0);',
      '  vec3 outc = col * light * 0.92 + vec3(0.32, 0.72, 1.0) * rim * (0.25 + 0.55 * clamp(ndl + 0.4, 0.0, 1.0));',
      '  gl_FragColor = vec4(outc, 1.0);',
      '}',
    ].join('\n'),
    fog: false,
  });
  const body = new THREE.Mesh(new THREE.SphereGeometry(radius, 48, 32), pMat);
  group.add(body);
  const rIn = radius * 1.42, rOut = radius * 2.32;
  const ringMat = new THREE.ShaderMaterial({
    uniforms: {
      uInner: { value: rIn }, uOuter: { value: rOut }, uOpacity: { value: 0.9 },
      uTintA: { value: new THREE.Color(0xffd08a) }, uTintB: { value: new THREE.Color(0x7fd8ff) },
    },
    vertexShader: [
      'varying vec3 vP;',
      'void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    ].join('\n'),
    fragmentShader: [
      'uniform float uInner; uniform float uOuter; uniform float uOpacity; uniform vec3 uTintA; uniform vec3 uTintB;',
      'varying vec3 vP;',
      'void main() {',
      '  float r = length(vP.xy);',
      '  float t = clamp((r - uInner) / (uOuter - uInner), 0.0, 1.0);',
      '  float bands = 0.55 + 0.25 * sin(t * 52.0) + 0.2 * sin(t * 17.0 + 1.7);',
      '  float gap = smoothstep(0.42, 0.47, t) * (1.0 - smoothstep(0.53, 0.58, t));',
      '  float a = smoothstep(0.0, 0.06, t) * (1.0 - smoothstep(0.9, 1.0, t)) * bands * (1.0 - gap * 0.85) * uOpacity;',
      '  vec3 col = mix(uTintA, uTintB, t) * (0.72 + 0.28 * bands);',
      '  gl_FragColor = vec4(col, a);',
      '}',
    ].join('\n'),
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(rIn, rOut, 96, 1), ringMat);
  ring.rotation.x = Math.PI / 2 - 0.08;
  group.add(ring);
  // soft glow sprite behind the planet
  const halo = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 1.12, 32, 20),
    new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(0x4fb8ff) } },
      vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform vec3 uColor; varying vec3 vN; varying vec3 vV; void main(){ float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 3.0); gl_FragColor = vec4(uColor * rim * 0.9, rim * 0.5); }',
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.BackSide, fog: false,
    })
  );
  group.add(halo);
  return {
    group, body, ring,
    update(dt, t) { pMat.uniforms.uTime.value = t; body.rotation.y += dt * spin; },
  };
}

// Procedural equirectangular environment map: gives metals and glass real
// reflections (teal/magenta nebula glow, warm sun key, cool space fill).
export function makeSpaceEnvTexture() {
  const W = 256, H = 128;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#3a4f9a'); bg.addColorStop(0.32, '#1a2a5e'); bg.addColorStop(0.55, '#0b1228'); bg.addColorStop(1, '#141a30');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const blob = (x, y, r, col, a) => {
    const gr = g.createRadialGradient(x, y, 1, x, y, r);
    gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  };
  blob(W * 0.2, H * 0.26, 52, '255,236,200', 0.95);   // warm sun key
  blob(W * 0.2, H * 0.26, 20, '255,255,255', 0.95);
  blob(W * 0.56, H * 0.42, 46, '60,220,230', 0.5);    // teal nebula
  blob(W * 0.76, H * 0.36, 40, '255,86,190', 0.36);   // magenta nebula
  blob(W * 0.4, H * 0.68, 38, '110,120,255', 0.36);   // violet fill
  blob(W * 0.92, H * 0.62, 34, '80,170,255', 0.5);    // cool planet bounce
  blob(W * 0.1, H * 0.82, 44, '255,160,90', 0.28);    // ground bounce
  const t = new THREE.CanvasTexture(c);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

// Animated flame material for engine plumes (additive, flickering).
export function makeFlameMaterial({ core = 0xfff2cf, mid = 0xffb24a, edge = 0xff4a1a, speed = 18, opacity = 0.85 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 }, uOpacity: { value: opacity },
      uCore: { value: new THREE.Color(core) }, uMid: { value: new THREE.Color(mid) }, uEdge: { value: new THREE.Color(edge) },
      uSpeed: { value: speed },
    },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: [
      'uniform float uTime; uniform float uOpacity; uniform vec3 uCore; uniform vec3 uMid; uniform vec3 uEdge; uniform float uSpeed;',
      'varying vec2 vUv;',
      'void main() {',
      '  float along = 1.0 - vUv.y;',                       // 1 at nozzle, 0 at tip
      '  float flick = 0.72 + 0.28 * sin(vUv.x * 25.0 + uTime * uSpeed) * sin(uTime * uSpeed * 0.7 + along * 9.0);',
      '  float stripes = 0.75 + 0.25 * sin(vUv.x * 50.0 - uTime * uSpeed * 1.4);',
      '  float a = pow(clamp(along, 0.0, 1.0), 1.35) * flick * stripes;',
      '  vec3 col = mix(uEdge, uMid, smoothstep(0.05, 0.5, along));',
      '  col = mix(col, uCore, smoothstep(0.45, 0.95, along));',
      '  float hot = smoothstep(0.72, 1.0, along);',
      '  gl_FragColor = vec4(col * (1.0 + hot * 0.9), a * uOpacity);',
      '  gl_FragColor = vec4(col * (1.0 + hot * 0.9), a * uOpacity);',
      '}',
    ].join('\n'),
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
  });
}

// Animated energy beam material (scrolling pulses along the beam).
export function makeBeamMaterial({ core = 0xeaf8ff, glow = 0x6fd0ff, opacity = 0.9 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 }, uOpacity: { value: opacity },
      uCore: { value: new THREE.Color(core) }, uGlow: { value: new THREE.Color(glow) },
    },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: [
      'uniform float uTime; uniform float uOpacity; uniform vec3 uCore; uniform vec3 uGlow;',
      'varying vec2 vUv;',
      'void main() {',
      '  float pulse = 0.55 + 0.45 * sin(vUv.y * 42.0 - uTime * 30.0);',
      '  float lanes = 0.6 + 0.4 * sin(vUv.x * 18.85 + uTime * 8.0);',
      '  float band = smoothstep(0.55, 1.0, pulse * 0.65 + lanes * 0.45);',
      '  vec3 col = mix(uGlow, uCore, band);',
      '  gl_FragColor = vec4(col * (0.85 + band * 0.9), uOpacity * (0.5 + 0.5 * pulse * lanes));',
      '}',
    ].join('\n'),
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
  });
}

// Small helper: colour a hex number into an rgb css string.
export function rgba(hex, a) {
  return `rgba(${(hex >> 16) & 255},${(hex >> 8) & 255},${hex & 255},${a})`;
}
