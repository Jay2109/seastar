import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { buildWorld, DEMO_WORLD } from './world.js';
import { generateWorld } from './hunyuan.js';

// ---------------------------------------------------------------------------
// app.js — the engine: renderer, first-person movement, and UI wiring.
// ---------------------------------------------------------------------------

const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 400);

const EYE_HEIGHT = 1.7;

// Lighting: a soft sky/ground ambient plus a warm sun.
const hemi = new THREE.HemisphereLight(0xffffff, 0x444455, 0.9);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff2e0, 1.1);
sun.position.set(30, 60, 20);
scene.add(sun);

// The world lives under a single group so we can rebuild it cheaply.
const worldRoot = new THREE.Group();
scene.add(worldRoot);

let flickers = [];

function loadWorld(spec) {
  const meta = buildWorld(scene, worldRoot, spec);
  flickers = meta.flickers;
  hemi.color.copy(meta.skyColor);
  document.getElementById('worldName').textContent = `${meta.name} · ${meta.placed} objects`;
}

// ---- first-person controls ------------------------------------------------

const controls = new PointerLockControls(camera, document.body);
scene.add(controls.getObject());
controls.getObject().position.set(0, EYE_HEIGHT, 0);

const keys = Object.create(null);
const velocity = new THREE.Vector3();
let onGround = true;

const WALK = 28;      // acceleration
const MAX_SPEED = 9;  // m/s
const RUN_MULT = 1.9;
const GRAVITY = 24;
const JUMP = 8.5;

document.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.code === 'KeyG') toggleGen();
});
document.addEventListener('keyup', (e) => { keys[e.code] = false; });

function updateMovement(dt) {
  const forward = new THREE.Vector3();
  camera.getWorldDirection(forward);
  forward.y = 0;
  forward.normalize();
  const right = new THREE.Vector3().crossVectors(forward, camera.up).normalize();

  const wish = new THREE.Vector3();
  if (keys['KeyW'] || keys['ArrowUp']) wish.add(forward);
  if (keys['KeyS'] || keys['ArrowDown']) wish.sub(forward);
  if (keys['KeyD'] || keys['ArrowRight']) wish.add(right);
  if (keys['KeyA'] || keys['ArrowLeft']) wish.sub(right);

  const run = (keys['ShiftLeft'] || keys['ShiftRight']) ? RUN_MULT : 1;

  if (wish.lengthSq() > 0) {
    wish.normalize();
    velocity.x += wish.x * WALK * dt;
    velocity.z += wish.z * WALK * dt;
  }

  // Horizontal damping.
  velocity.x *= 0.86;
  velocity.z *= 0.86;

  const max = MAX_SPEED * run;
  const horiz = Math.hypot(velocity.x, velocity.z);
  if (horiz > max) {
    velocity.x = (velocity.x / horiz) * max;
    velocity.z = (velocity.z / horiz) * max;
  }

  // Jump + gravity.
  if ((keys['Space']) && onGround) {
    velocity.y = JUMP;
    onGround = false;
  }
  velocity.y -= GRAVITY * dt;

  const obj = controls.getObject();
  obj.position.x += velocity.x * dt;
  obj.position.z += velocity.z * dt;
  obj.position.y += velocity.y * dt;

  if (obj.position.y <= EYE_HEIGHT) {
    obj.position.y = EYE_HEIGHT;
    velocity.y = 0;
    onGround = true;
  }

  // Keep the player inside the ground plane.
  obj.position.x = THREE.MathUtils.clamp(obj.position.x, -190, 190);
  obj.position.z = THREE.MathUtils.clamp(obj.position.z, -190, 190);
}

// ---- render loop ----------------------------------------------------------

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  if (controls.isLocked) updateMovement(dt);

  // Flicker fire/lamp lights.
  const t = clock.elapsedTime;
  for (const l of flickers) {
    l.intensity = 8 + Math.sin(t * 20 + l.id) * 3 + Math.sin(t * 7) * 2;
  }

  renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---- UI wiring ------------------------------------------------------------

const playOverlay = document.getElementById('playOverlay');
const playBtn = document.getElementById('playBtn');
const genPanel = document.getElementById('genPanel');
const genStatus = document.getElementById('genStatus');
const genBtn = document.getElementById('genBtn');
const promptEl = document.getElementById('prompt');
const apiKeyEl = document.getElementById('apiKey');
const modelEl = document.getElementById('model');

// Persist key + model + last prompt in localStorage.
apiKeyEl.value = localStorage.getItem('hw_key') || '';
modelEl.value = localStorage.getItem('hw_model') || 'tencent/hy3:free';
promptEl.value = localStorage.getItem('hw_prompt') || '';
apiKeyEl.addEventListener('change', () => localStorage.setItem('hw_key', apiKeyEl.value.trim()));
modelEl.addEventListener('change', () => localStorage.setItem('hw_model', modelEl.value));

playBtn.addEventListener('click', () => controls.lock());

controls.addEventListener('lock', () => {
  document.body.classList.add('playing');
  playOverlay.classList.add('hidden');
  genPanel.classList.add('hidden');
});
controls.addEventListener('unlock', () => {
  document.body.classList.remove('playing');
  // Show the entry overlay only if the generator isn't open.
  if (genPanel.classList.contains('hidden')) playOverlay.classList.remove('hidden');
});

function toggleGen() {
  const opening = genPanel.classList.contains('hidden');
  if (opening) {
    genPanel.classList.remove('hidden');
    playOverlay.classList.add('hidden');
    if (controls.isLocked) controls.unlock();
  } else {
    genPanel.classList.add('hidden');
    if (!document.body.classList.contains('playing')) playOverlay.classList.remove('hidden');
  }
}
document.getElementById('closeGen').addEventListener('click', toggleGen);

// Quick-pick chips fill the prompt box.
document.querySelectorAll('.chip').forEach((c) => {
  c.addEventListener('click', () => { promptEl.value = c.dataset.p; });
});

genBtn.addEventListener('click', async () => {
  const prompt = promptEl.value.trim();
  if (!prompt) { setStatus('Describe a world first.', 'error'); return; }
  localStorage.setItem('hw_prompt', prompt);
  localStorage.setItem('hw_key', apiKeyEl.value.trim());
  localStorage.setItem('hw_model', modelEl.value);

  genBtn.disabled = true;
  setStatus('Asking Hunyuan to design your world…');
  try {
    const spec = await generateWorld({
      prompt,
      apiKey: apiKeyEl.value.trim(),
      model: modelEl.value,
    });
    loadWorld(spec);
    setStatus(`Built “${spec.name || 'your world'}”. Press G, then click to explore.`, 'ok');
    // Respawn at origin for the new world.
    controls.getObject().position.set(0, EYE_HEIGHT, 0);
    velocity.set(0, 0, 0);
  } catch (err) {
    setStatus(err.message || String(err), 'error');
  } finally {
    genBtn.disabled = false;
  }
});

function setStatus(msg, kind = '') {
  genStatus.textContent = msg;
  genStatus.className = 'status' + (kind ? ' ' + kind : '');
}

// ---- boot -----------------------------------------------------------------

loadWorld(DEMO_WORLD);
animate();
