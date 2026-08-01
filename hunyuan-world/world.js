import * as THREE from 'three';

// ---------------------------------------------------------------------------
// world.js — turns a plain-JSON "world spec" into Three.js geometry.
//
// A world spec looks like:
//   {
//     "name": "Misty Lakeside Village",
//     "skyColor":    "#8fb8de",
//     "fogColor":    "#c9d6df",
//     "groundColor": "#4a7c40",
//     "objects": [
//       { "type": "tree",  "x": 10, "z": -5, "scale": 1.2, "color": "#2d5a27" },
//       { "type": "house", "x": -8, "z": 4,  "rotation": 0.5 },
//       { "type": "water", "x": 0,  "z": -30, "width": 40, "depth": 40 },
//       ...
//     ]
//   }
//
// Every object is placed on the ground plane (y = 0) at (x, z). Builders below
// keep geometry deliberately low-poly so hundreds of objects stay smooth.
// ---------------------------------------------------------------------------

// A safe, self-contained demo world so the app is fun before any API key.
export const DEMO_WORLD = {
  name: 'Lakeside Village (demo)',
  skyColor: '#8fb8de',
  fogColor: '#bcd0e0',
  groundColor: '#4f8a45',
  objects: [
    { type: 'water', x: -2, z: -38, width: 60, depth: 44, color: '#2f6f9e' },
    { type: 'hill', x: -34, z: -30, scale: 4, color: '#3f7a3a' },
    { type: 'hill', x: 32, z: -34, scale: 5, color: '#3a6f38' },
    { type: 'tower', x: 6, z: -14, color: '#8a8375' },
    { type: 'house', x: -10, z: 6, rotation: 0.4 },
    { type: 'house', x: -16, z: -2, rotation: -0.3, color: '#b5651d' },
    { type: 'house', x: 9, z: 8, rotation: 0.9 },
    { type: 'house', x: 16, z: 2, rotation: -0.6, color: '#9c6b3f' },
    { type: 'tree', x: -4, z: 10, scale: 1.3 },
    { type: 'tree', x: 2, z: 13, scale: 1.0 },
    { type: 'tree', x: 12, z: 12, scale: 1.5 },
    { type: 'tree', x: -20, z: 8, scale: 1.1 },
    { type: 'tree', x: 22, z: -6, scale: 1.2 },
    { type: 'tree', x: 26, z: 6, scale: 0.9 },
    { type: 'rock', x: 0, z: 4, scale: 0.8 },
    { type: 'rock', x: -12, z: 12, scale: 1.2 },
    { type: 'rock', x: 18, z: -10, scale: 1.0 },
    { type: 'lamp', x: -3, z: 3 },
    { type: 'lamp', x: 5, z: 5 },
    { type: 'campfire', x: 0, z: 9 },
  ],
};

// ---- helpers --------------------------------------------------------------

function color(value, fallback) {
  try {
    return new THREE.Color(value || fallback);
  } catch {
    return new THREE.Color(fallback);
  }
}

function mat(c, opts = {}) {
  return new THREE.MeshStandardMaterial({ color: c, flatShading: true, ...opts });
}

// A small deterministic pseudo-random so a given (x,z) always jitters the same
// way (keeps regenerated worlds stable frame-to-frame).
function jitter(x, z, n) {
  const s = Math.sin(x * 12.9898 + z * 78.233 + n * 3.17) * 43758.5453;
  return s - Math.floor(s);
}

// ---- object builders ------------------------------------------------------
// Each builder returns a THREE.Group standing on y = 0.

function buildTree(o) {
  const g = new THREE.Group();
  const trunkH = 1.6;
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.26, trunkH, 6),
    mat(color('#6b4a2b'))
  );
  trunk.position.y = trunkH / 2;
  g.add(trunk);

  const leafColor = color(o.color, '#2d5a27');
  for (let i = 0; i < 3; i++) {
    const r = 1.3 - i * 0.32;
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(r, 1.2, 7),
      mat(leafColor.clone().offsetHSL(0, 0, i * 0.04))
    );
    cone.position.y = trunkH + 0.4 + i * 0.75;
    g.add(cone);
  }
  return g;
}

function buildRock(o) {
  const g = new THREE.Group();
  const rock = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.8, 0),
    mat(color(o.color, '#8a8a8f'), { roughness: 1 })
  );
  rock.position.y = 0.5;
  rock.rotation.set(jitter(o.x, o.z, 1) * 3, jitter(o.x, o.z, 2) * 3, 0);
  g.add(rock);
  return g;
}

function buildHouse(o) {
  const g = new THREE.Group();
  const wall = color(o.color, '#c9a066');
  const w = 3, d = 3.4, h = 2.2;
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(wall));
  body.position.y = h / 2;
  g.add(body);

  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(w * 0.92, 1.6, 4),
    mat(color('#7a3b2e'))
  );
  roof.position.y = h + 0.8;
  roof.rotation.y = Math.PI / 4;
  g.add(roof);

  const door = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.3, 0.1), mat(color('#4a2f1c')));
  door.position.set(0, 0.65, d / 2 + 0.02);
  g.add(door);
  return g;
}

function buildTower(o) {
  const g = new THREE.Group();
  const stone = color(o.color, '#8a8375');
  const h = 8;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.7, h, 10), mat(stone));
  body.position.y = h / 2;
  g.add(body);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.9, 2.4, 10), mat(color('#5a3f7a')));
  roof.position.y = h + 1.2;
  g.add(roof);
  return g;
}

function buildTallBuilding(o) {
  const g = new THREE.Group();
  const h = 6 + jitter(o.x, o.z, 3) * 16 * (o.scale || 1);
  const w = 2.4 + jitter(o.x, o.z, 4) * 2;
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, w),
    mat(color(o.color, '#2b3a55'), { metalness: 0.3, roughness: 0.4 })
  );
  body.position.y = h / 2;
  g.add(body);

  // Emissive "windows".
  const winMat = new THREE.MeshStandardMaterial({
    color: color(o.color, '#66d9ff'),
    emissive: color('#66d9ff'),
    emissiveIntensity: 0.9,
  });
  const rows = Math.floor(h / 1.4);
  for (let r = 1; r < rows; r++) {
    if (jitter(o.x + r, o.z, 5) < 0.35) continue;
    const strip = new THREE.Mesh(new THREE.BoxGeometry(w + 0.02, 0.5, w + 0.02), winMat);
    strip.position.y = r * 1.4;
    g.add(strip);
  }
  return g;
}

function buildLamp(o) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3, 6), mat(color('#333')));
  pole.position.y = 1.5;
  g.add(pole);
  const glowColor = color(o.color, '#ffd27f');
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 10, 10),
    new THREE.MeshStandardMaterial({ color: glowColor, emissive: glowColor, emissiveIntensity: 1.4 })
  );
  bulb.position.y = 3.05;
  g.add(bulb);
  const light = new THREE.PointLight(glowColor, 8, 14, 2);
  light.position.y = 3.05;
  g.add(light);
  return g;
}

function buildCrystal(o) {
  const g = new THREE.Group();
  const c = color(o.color, '#8affea');
  const h = 2 + jitter(o.x, o.z, 6) * 2.5;
  const crystal = new THREE.Mesh(
    new THREE.ConeGeometry(0.5 * (o.scale || 1), h, 5),
    new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.6, flatShading: true })
  );
  crystal.position.y = h / 2;
  g.add(crystal);
  const light = new THREE.PointLight(c, 4, 10, 2);
  light.position.y = h;
  g.add(light);
  return g;
}

function buildHill(o) {
  const g = new THREE.Group();
  const s = o.scale || 3;
  const hill = new THREE.Mesh(
    new THREE.SphereGeometry(s, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
    mat(color(o.color, '#3f7a3a'))
  );
  g.add(hill);
  return g;
}

function buildWater(o) {
  const g = new THREE.Group();
  const w = o.width || 30, d = o.depth || 30;
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(w, d),
    new THREE.MeshStandardMaterial({
      color: color(o.color, '#2f6f9e'),
      transparent: true,
      opacity: 0.82,
      metalness: 0.4,
      roughness: 0.25,
    })
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.05;
  g.add(water);
  return g;
}

function buildCampfire(o) {
  const g = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1, 5), mat(color('#5a3a1e')));
    log.position.set(Math.cos(a) * 0.3, 0.15, Math.sin(a) * 0.3);
    log.rotation.z = Math.PI / 2.4;
    log.rotation.y = a;
    g.add(log);
  }
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.35, 1.1, 6),
    new THREE.MeshStandardMaterial({ color: '#ff7a1a', emissive: '#ff5a00', emissiveIntensity: 1.6 })
  );
  flame.position.y = 0.75;
  g.add(flame);
  const light = new THREE.PointLight('#ff7b2e', 10, 12, 2);
  light.position.y = 1;
  g.add(light);
  g.userData.flicker = light;
  return g;
}

const BUILDERS = {
  tree: buildTree,
  rock: buildRock,
  house: buildHouse,
  tower: buildTower,
  building: buildTallBuilding,
  skyscraper: buildTallBuilding,
  lamp: buildLamp,
  crystal: buildCrystal,
  hill: buildHill,
  mountain: buildHill,
  water: buildWater,
  lake: buildWater,
  campfire: buildCampfire,
};

// The set of object types we advertise to the language model.
export const KNOWN_TYPES = Object.keys(BUILDERS);

// Build (or rebuild) the whole world into `root`, returning metadata.
// `root` is a THREE.Group that the caller owns; we clear it first.
export function buildWorld(scene, root, spec) {
  // Dispose previous geometry/materials to avoid GPU leaks on regenerate.
  root.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((m) => m.dispose());
    }
  });
  root.clear();

  const sky = color(spec.skyColor, '#8fb8de');
  const fog = color(spec.fogColor, spec.skyColor || '#bcd0e0');
  const ground = color(spec.groundColor, '#4f8a45');

  scene.background = sky;
  scene.fog = new THREE.Fog(fog, 40, 160);

  // Ground plane.
  const groundMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(400, 400),
    mat(ground, { roughness: 1 })
  );
  groundMesh.rotation.x = -Math.PI / 2;
  groundMesh.receiveShadow = true;
  root.add(groundMesh);

  const flickers = [];
  const objects = Array.isArray(spec.objects) ? spec.objects : [];
  let placed = 0;
  for (const o of objects) {
    const builder = BUILDERS[(o.type || '').toLowerCase()];
    if (!builder) continue;
    const group = builder(o);
    const s = o.scale && o.type !== 'building' && o.type !== 'water' && o.type !== 'hill'
      ? o.scale
      : 1;
    if (o.type !== 'water') group.scale.setScalar(typeof s === 'number' ? s : 1);
    group.position.set(Number(o.x) || 0, 0, Number(o.z) || 0);
    if (typeof o.rotation === 'number') group.rotation.y = o.rotation;
    root.add(group);
    if (group.userData.flicker) flickers.push(group.userData.flicker);
    placed++;
  }

  return {
    name: spec.name || 'Untitled world',
    placed,
    skyColor: sky,
    flickers,
  };
}
