/* Kiki 3D-Werkstatt – Three.js WebGL studio with procedural PBR textures,
   reflections (RoomEnvironment), soft shadows, IndexedDB storage & GLB export. */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const DB_NAME = 'kiki-3d-db';
const SCENES_STORE = 'scenes';
const TEXTURES_STORE = 'textures';
const MODELS_STORE = 'models';
const RAD2DEG = 180 / Math.PI;
const DEG2RAD = Math.PI / 180;

/* ------------------------- IndexedDB Storage ------------------------- */

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB nicht verfügbar.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 2);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(SCENES_STORE)) db.createObjectStore(SCENES_STORE, { keyPath: 'name' });
      if (!db.objectStoreNames.contains(TEXTURES_STORE)) db.createObjectStore(TEXTURES_STORE, { keyPath: 'id' });
      if (!db.objectStoreNames.contains(MODELS_STORE)) db.createObjectStore(MODELS_STORE, { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function dbPutScene(record) {
  const db = await openDb();
  return new Promise((res, rej) => {
    const tx = db.transaction(SCENES_STORE, 'readwrite');
    tx.objectStore(SCENES_STORE).put(record);
    tx.oncomplete = res;
    tx.onerror = () => rej(tx.error);
  });
}

async function dbListScenes() {
  const db = await openDb();
  return new Promise((res, rej) => {
    const tx = db.transaction(SCENES_STORE, 'readonly');
    const req = tx.objectStore(SCENES_STORE).getAll();
    req.onsuccess = () => res((req.result || []).sort((a, b) => String(b.savedAt).localeCompare(String(a.savedAt))));
    req.onerror = () => rej(req.error);
  });
}

async function dbDeleteScene(name) {
  const db = await openDb();
  return new Promise((res, rej) => {
    const tx = db.transaction(SCENES_STORE, 'readwrite');
    tx.objectStore(SCENES_STORE).delete(name);
    tx.oncomplete = res;
    tx.onerror = () => rej(tx.error);
  });
}

async function dbPutTexture(id, dataUrl) {
  const db = await openDb();
  return new Promise((res, rej) => {
    const tx = db.transaction(TEXTURES_STORE, 'readwrite');
    tx.objectStore(TEXTURES_STORE).put({ id, dataUrl });
    tx.oncomplete = res;
    tx.onerror = () => rej(tx.error);
  });
}

async function dbGetTexture(id) {
  const db = await openDb();
  return new Promise((res) => {
    const tx = db.transaction(TEXTURES_STORE, 'readonly');
    const req = tx.objectStore(TEXTURES_STORE).get(id);
    req.onsuccess = () => res(req.result?.dataUrl || null);
    req.onerror = () => res(null);
  });
}

async function dbPutModel(id, buffer) {
  const db = await openDb();
  return new Promise((res, rej) => {
    const tx = db.transaction(MODELS_STORE, 'readwrite');
    tx.objectStore(MODELS_STORE).put({ id, buffer });
    tx.oncomplete = res;
    tx.onerror = () => rej(tx.error);
  });
}

async function dbGetModel(id) {
  const db = await openDb();
  return new Promise((res) => {
    const tx = db.transaction(MODELS_STORE, 'readonly');
    const req = tx.objectStore(MODELS_STORE).get(id);
    req.onsuccess = () => res(req.result?.buffer || null);
    req.onerror = () => res(null);
  });
}

/* --------------------- Procedural Canvas Textures -------------------- */

const procTexCache = new Map();
const customTexCache = new Map();

function makeProceduralTexture(kind, repeat = 1) {
  if (!kind || kind === 'none') return null;
  const key = `${kind}:${repeat}`;
  if (procTexCache.has(key)) return procTexCache.get(key);

  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');

  if (kind === 'wood') {
    g.fillStyle = '#c5925d';
    g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 2) {
      const wave = Math.sin(y * 0.08) * 18 + Math.sin(y * 0.23) * 7;
      g.fillStyle = `rgba(92, 54, 24, ${0.08 + ((Math.sin((y + wave) * 0.21) + 1) * 0.1)})`;
      g.fillRect(0, y, 256, 2);
    }
    g.strokeStyle = 'rgba(65, 38, 16, 0.28)';
    for (let x = 64; x < 256; x += 64) {
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.stroke();
    }
  } else if (kind === 'stone') {
    g.fillStyle = '#b9b4aa';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
      const x = Math.random() * 256, y = Math.random() * 256;
      const s = 2 + Math.random() * 6;
      const shade = Math.random() > 0.5 ? 255 : 70;
      g.fillStyle = `rgba(${shade},${shade},${shade},${0.06 + Math.random() * 0.08})`;
      g.fillRect(x, y, s, s);
    }
  } else if (kind === 'brick') {
    g.fillStyle = '#dfd8cc';
    g.fillRect(0, 0, 256, 256);
    const bh = 32, bw = 64;
    for (let row = 0; row < 8; row++) {
      const off = (row % 2) * (bw / 2);
      for (let col = -1; col < 5; col++) {
        const shade = Math.floor(Math.random() * 22);
        g.fillStyle = `rgb(${178 + shade}, ${92 + Math.floor(shade * 0.5)}, ${74 + Math.floor(shade * 0.4)})`;
        g.fillRect(col * bw + off + 3, row * bh + 3, bw - 6, bh - 6);
      }
    }
  } else if (kind === 'checker') {
    const s = 32;
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        g.fillStyle = (x + y) % 2 === 0 ? '#f4efe6' : '#6c6862';
        g.fillRect(x * s, y * s, s, s);
      }
    }
  } else if (kind === 'water') {
    g.fillStyle = '#4c9ed9';
    g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 16) {
      g.strokeStyle = 'rgba(220, 245, 255, 0.45)';
      g.lineWidth = 4;
      g.beginPath();
      for (let x = 0; x <= 256; x += 8) {
        const yy = y + Math.sin((x / 256) * Math.PI * 4 + y * 0.2) * 5;
        if (x === 0) g.moveTo(x, yy); else g.lineTo(x, yy);
      }
      g.stroke();
    }
  } else if (kind === 'metal') {
    g.fillStyle = '#c8cdd4';
    g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y++) {
      const v = 185 + Math.round((Math.sin(y * 0.7) * 8) + (Math.random() - 0.5) * 26);
      g.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
      g.fillRect(0, y, 256, 1);
    }
  } else if (kind === 'gold') {
    g.fillStyle = '#d9b148';
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = 'rgba(255, 242, 185, 0.55)';
    g.lineWidth = 4;
    for (let y = 32; y < 256; y += 64) {
      for (let x = 32; x < 256; x += 64) {
        g.beginPath(); g.arc(x, y, 20, 0, Math.PI * 2); g.stroke();
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  procTexCache.set(key, tex);
  return tex;
}

function makeCustomTexture(dataUrl, repeat = 1) {
  const key = `${dataUrl.slice(0, 64)}:${dataUrl.length}:${repeat}`;
  if (customTexCache.has(key)) return customTexCache.get(key);
  const img = new Image();
  const tex = new THREE.Texture(img);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.colorSpace = THREE.SRGBColorSpace;
  img.onload = () => { tex.needsUpdate = true; };
  img.src = dataUrl;
  customTexCache.set(key, tex);
  return tex;
}

/* ----------------------------- Scene Setup --------------------------- */

const viewport = document.getElementById('s3dViewport');
const statusEl = document.getElementById('s3dStatus');
const objListEl = document.getElementById('s3dObjList');
const objCountEl = document.getElementById('s3dObjCount');
const noSelEl = document.getElementById('s3dNoSel');
const selFormEl = document.getElementById('s3dSelForm');

const setStatus = (msg) => { if (statusEl) statusEl.textContent = msg; };

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
viewport.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const MOODS = {
  studio: { bg: '#ece4d7', hemiSky: '#fff7e8', hemiGnd: '#8c7d6b', hemiInt: 0.9, sunCol: '#fff3db', floor: '#dfd5c5' },
  day: { bg: '#b7d7f4', hemiSky: '#e8f4ff', hemiGnd: '#7a8a68', hemiInt: 1.05, sunCol: '#fff8e3', floor: '#c5d2ba' },
  sunset: { bg: '#d99878', hemiSky: '#ffcca3', hemiGnd: '#5c4048', hemiInt: 0.78, sunCol: '#ffae66', floor: '#bfa190' },
  night: { bg: '#161c30', hemiSky: '#586e9e', hemiGnd: '#1e1f2c', hemiInt: 0.55, sunCol: '#a7c4ff', floor: '#283044' },
};

// Reflections via RoomEnvironment (zero external HDR downloads!)
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.1, 200);
camera.position.set(6.5, 4.8, 8.2);

const orbit = new OrbitControls(camera, renderer.domElement);
orbit.enableDamping = true;
orbit.dampingFactor = 0.07;
orbit.target.set(0, 1.0, 0);
orbit.maxPolarAngle = Math.PI * 0.49;

const transform = new TransformControls(camera, renderer.domElement);
let isGizmoDragging = false;
transform.addEventListener('dragging-changed', (e) => {
  orbit.enabled = !e.value;
  isGizmoDragging = Boolean(e.value);
  if (e.value) pushUndo();
  else if (selected) updateAnimBase(selected);
});
transform.addEventListener('objectChange', () => {
  if (selected && isGizmoDragging) updateAnimBase(selected);
  syncInspectorFromSelection();
});
scene.add(transform.getHelper());

// Lighting
const hemiLight = new THREE.HemisphereLight('#fff7e8', '#8c7d6b', 0.9);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight('#fff3db', 2.2);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.near = 1;
sunLight.shadow.camera.far = 35;
const d = 10;
sunLight.shadow.camera.left = -d;
sunLight.shadow.camera.right = d;
sunLight.shadow.camera.top = d;
sunLight.shadow.camera.bottom = -d;
sunLight.shadow.bias = -0.0005;
scene.add(sunLight);

// Ground floor & grid (not exported as user objects)
const floorMat = new THREE.MeshStandardMaterial({ color: '#dfd5c5', roughness: 0.86, metalness: 0.04 });
const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), floorMat);
floorMesh.rotation.x = -Math.PI / 2;
floorMesh.receiveShadow = true;
scene.add(floorMesh);

const gridHelper = new THREE.GridHelper(24, 24, '#9b9183', '#cbc2b4');
gridHelper.position.y = 0.004;
scene.add(gridHelper);

const objectsGroup = new THREE.Group();
scene.add(objectsGroup);

/* ----------------------- Object Factory & State ---------------------- */

let nextId = 1;
let selected = null;
let currentMode = 'translate';
let currentSceneName = '';
let globalAnimPlaying = true;
let tlPlaying = false;
let tlLoop = true;
let tlTime = 0;
let tlDuration = 6;
const undoStack = [];
const lightState = { azimuth: 42, elevation: 54, intensity: 2.2, env: 0.9, shadows: true, grid: true, mood: 'studio' };
const glbAnimMap = new WeakMap();  // obj -> { mixer, clips, activeAction, activeClip }
const animBaseMap = new WeakMap(); // obj -> { pos: Vector3, rot: Euler, phase: number }

function updateAnimBase(obj) {
  if (!obj) return;
  const prev = animBaseMap.get(obj);
  animBaseMap.set(obj, {
    pos: obj.position.clone(),
    rot: obj.rotation.clone(),
    phase: prev?.phase || 0,
  });
}

function restoreAnimBase(obj) {
  const base = animBaseMap.get(obj);
  if (!base) return;
  obj.position.copy(base.pos);
  obj.rotation.copy(base.rot);
}

function playGlbClip(obj, clipIdx) {
  const info = glbAnimMap.get(obj);
  if (!info || !info.clips.length) return;
  const idx = Math.max(0, Math.min(info.clips.length - 1, Number(clipIdx) || 0));
  if (info.activeAction) info.activeAction.stop();
  const action = info.mixer.clipAction(info.clips[idx]);
  action.reset();
  action.setLoop(THREE.LoopRepeat, Infinity);
  if (obj.userData.animPlaying !== false && globalAnimPlaying) action.play();
  info.activeAction = action;
  info.activeClip = idx;
  obj.userData.animClip = idx;
}

function makeGeometry(shape) {
  switch (shape) {
    case 'box': return new THREE.BoxGeometry(1.2, 1.2, 1.2);
    case 'sphere': return new THREE.SphereGeometry(0.68, 36, 24);
    case 'cylinder': return new THREE.CylinderGeometry(0.55, 0.55, 1.4, 32);
    case 'cone': return new THREE.ConeGeometry(0.65, 1.5, 32);
    case 'torus': return new THREE.TorusGeometry(0.6, 0.22, 22, 48);
    case 'pyramid': return new THREE.ConeGeometry(0.75, 1.4, 4);
    case 'plane': return new THREE.BoxGeometry(2.2, 0.12, 2.2);
    default: return new THREE.BoxGeometry(1, 1, 1);
  }
}

function defaultName(shape) {
  const labels = {
    box: 'Würfel', sphere: 'Kugel', cylinder: 'Zylinder', cone: 'Kegel',
    torus: 'Torus', pyramid: 'Pyramide', plane: 'Platte',
  };
  return `${labels[shape] || 'Objekt'} ${nextId++}`;
}

function applyMaterialProps(obj, overrideColorAndTex = true) {
  const u = obj.userData;
  const mats = [];
  if (obj.isMesh && obj.material) mats.push(obj.material);
  else if (obj.isGroup) {
    obj.traverse((child) => {
      if (child.isMesh && child.material) {
        if (Array.isArray(child.material)) mats.push(...child.material);
        else mats.push(child.material);
      }
    });
  }
  const rep = Math.max(1, Number(u.repeat || 1));
  const tex = u.customTexData
    ? makeCustomTexture(u.customTexData, rep)
    : (u.texture && u.texture !== 'none' ? makeProceduralTexture(u.texture, rep) : null);

  for (const mat of mats) {
    if (overrideColorAndTex && (!obj.isGroup || u.colorTouched)) {
      if (mat.color && u.color) mat.color.set(u.color);
    }
    if ('metalness' in mat) mat.metalness = Number(u.metalness ?? mat.metalness ?? 0.15);
    if ('roughness' in mat) mat.roughness = Number(u.roughness ?? mat.roughness ?? 0.45);
    const op = Number(u.opacity ?? 1);
    if ('opacity' in mat) {
      mat.opacity = op;
      mat.transparent = op < 0.99;
    }
    if (mat.emissive) {
      const em = Number(u.emissive ?? 0);
      if (overrideColorAndTex && em > 0) mat.emissive.set(u.color || '#ffffff');
      else if (overrideColorAndTex && em === 0 && !obj.isGroup) mat.emissive.set('#000000');
      mat.emissiveIntensity = em;
    }
    if ('envMapIntensity' in mat) mat.envMapIntensity = Number(lightState.env ?? 0.9);
    if (overrideColorAndTex && (!obj.isGroup || u.customTexData || (u.texture && u.texture !== 'none'))) {
      if ('map' in mat) mat.map = tex;
    }
    mat.needsUpdate = true;
  }
}

const gltfLoader = new GLTFLoader();

function loadGlbBuffer(buffer, name = 'Modell', opts = {}) {
  return new Promise((resolve, reject) => {
    gltfLoader.parse(
      buffer,
      '',
      (gltf) => {
        const wrapper = new THREE.Group();
        const root = gltf.scene || gltf.scenes?.[0];
        if (!root) { reject(new Error('Leere GLB-Datei.')); return; }

        root.traverse((child) => {
          if (child.isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
            const mats = Array.isArray(child.material) ? child.material : [child.material];
            for (const m of mats) {
              if (m && 'envMapIntensity' in m) m.envMapIntensity = lightState.env;
            }
          }
        });

        // Normalize size & rest model cleanly on floor y=0 on fresh import
        const box = new THREE.Box3().setFromObject(root);
        const size = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z, 0.001);
        if (!opts.scale) {
          const factor = (maxDim > 5.5 || maxDim < 0.45) ? (2.4 / maxDim) : 1;
          root.scale.multiplyScalar(factor);
          box.setFromObject(root);
        }
        const center = box.getCenter(new THREE.Vector3());
        root.position.x -= center.x;
        root.position.z -= center.z;
        root.position.y -= box.min.y;

        wrapper.add(root);
        const [px, py, pz] = opts.pos || [0, 0, 0];
        wrapper.position.set(px, py, pz);
        if (opts.rot) wrapper.rotation.set(opts.rot[0] * DEG2RAD, opts.rot[1] * DEG2RAD, opts.rot[2] * DEG2RAD);
        if (opts.scale) wrapper.scale.set(opts.scale[0], opts.scale[1], opts.scale[2]);
        wrapper.userData = {
          shape: 'glb',
          modelId: opts.modelId || null,
          name: opts.name || name,
          color: opts.color || '#ffffff',
          colorTouched: Boolean(opts.colorTouched),
          texture: opts.texture || 'none',
          customTexId: opts.customTexId || null,
          customTexData: opts.customTexData || null,
          metalness: opts.metalness ?? 0.2,
          roughness: opts.roughness ?? 0.45,
          opacity: opts.opacity ?? 1,
          emissive: opts.emissive ?? 0,
          repeat: opts.repeat ?? 1,
          animMode: opts.animMode || 'none',
          animSpeed: opts.animSpeed ?? 1,
          animPlaying: opts.animPlaying ?? true,
          animClip: opts.animClip ?? 0,
          keyframes: Array.isArray(opts.keyframes) ? opts.keyframes.map((k) => ({ ...k, pos: [...k.pos], rot: [...k.rot], scale: [...k.scale] })) : [],
        };
        objectsGroup.add(wrapper);
        updateAnimBase(wrapper);
        if (gltf.animations && gltf.animations.length > 0) {
          const mixer = new THREE.AnimationMixer(root);
          glbAnimMap.set(wrapper, { mixer, clips: gltf.animations, activeAction: null, activeClip: 0 });
          playGlbClip(wrapper, wrapper.userData.animClip);
          setStatus(`„${wrapper.userData.name}“ geladen (${gltf.animations.length} Animation${gltf.animations.length === 1 ? '' : 'en'}).`);
        }
        resolve(wrapper);
      },
      (err) => reject(err || new Error('GLB konnte nicht geladen werden.'))
    );
  });
}

async function importGlbFile(file) {
  if (!file) return;
  setStatus(`Lade „${file.name}“…`);
  try {
    const buffer = await file.arrayBuffer();
    const modelId = `glb_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    try { await dbPutModel(modelId, buffer); } catch {}
    pushUndo();
    const cleanName = file.name.replace(/\.(glb|gltf)$/i, '') || 'GLB-Modell';
    const group = await loadGlbBuffer(buffer, cleanName, { modelId });
    selectObject(group);
    setStatus(`„${cleanName}“ importiert & in IndexedDB gespeichert.`);
  } catch (err) {
    setStatus(`GLB-Import fehlgeschlagen: ${err?.message || err}`);
  }
}

function addShape(shape, opts = {}) {
  const geom = makeGeometry(shape);
  const mat = new THREE.MeshStandardMaterial({ color: opts.color || '#e8734a', roughness: 0.42, metalness: 0.15 });
  const mesh = new THREE.Mesh(geom, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  const [px, py, pz] = opts.pos || [0, shape === 'plane' ? 0.06 : 0.7, 0];
  mesh.position.set(px, py, pz);
  if (opts.rot) mesh.rotation.set(opts.rot[0] * DEG2RAD, opts.rot[1] * DEG2RAD, opts.rot[2] * DEG2RAD);
  if (opts.scale) mesh.scale.set(opts.scale[0], opts.scale[1], opts.scale[2]);
  mesh.userData = {
    shape,
    name: opts.name || defaultName(shape),
    color: opts.color || '#e8734a',
    texture: opts.texture || 'none',
    customTexId: opts.customTexId || null,
    customTexData: opts.customTexData || null,
    metalness: opts.metalness ?? 0.15,
    roughness: opts.roughness ?? 0.42,
    opacity: opts.opacity ?? 1,
    emissive: opts.emissive ?? 0,
    repeat: opts.repeat ?? 1,
    animMode: opts.animMode || 'none',
    animSpeed: opts.animSpeed ?? 1,
    animPlaying: opts.animPlaying ?? true,
    keyframes: Array.isArray(opts.keyframes) ? opts.keyframes.map((k) => ({ ...k, pos: [...k.pos], rot: [...k.rot], scale: [...k.scale] })) : [],
  };
  applyMaterialProps(mesh);
  objectsGroup.add(mesh);
  updateAnimBase(mesh);
  return mesh;
}

async function addBuiltinMecha(offsetX = 0, offsetZ = 0) {
  setStatus('Lade Mecha-Ritter (mit 26 Animationen)…');
  try {
    const modelId = 'builtin_mecha';
    let buf = await dbGetModel(modelId).catch(() => null);
    if (!buf) {
      const res = await fetch('/models/mecha.glb');
      if (!res.ok) throw new Error('mecha.glb konnte nicht geladen werden.');
      buf = await res.arrayBuffer();
      try { await dbPutModel(modelId, buf); } catch {}
    }
    pushUndo();
    const group = await loadGlbBuffer(buf, 'Mecha-Ritter', {
      modelId,
      pos: [offsetX, 0, offsetZ],
      color: '#9e262e',
      colorTouched: true,
      metalness: 0.72,
      roughness: 0.16,
      opacity: 0.88,
    });
    applyMaterialProps(group, true);
    // Start with Idle_1 if available so the figure breathes right away
    const info = glbAnimMap.get(group);
    if (info?.clips?.length) {
      const idleIdx = info.clips.findIndex((c) => /^idle/i.test(c.name || ''));
      if (idleIdx >= 0) playGlbClip(group, idleIdx);
    }
    selectObject(group);
    setStatus(`Mecha-Ritter bereit (${info?.clips?.length || 0} Animationen rechts im Inspector!).`);
  } catch (err) {
    setStatus(`Mecha konnte nicht geladen werden: ${err?.message || err}`);
  }
}

function addPreset(preset, offsetX = 0, offsetZ = 0) {
  if (preset === 'mecha') {
    addBuiltinMecha(offsetX, offsetZ);
    return;
  }
  pushUndo();
  let last = null;
  if (preset === 'robot') {
    addShape('box', { name: 'Rumpf', pos: [offsetX, 1.45, offsetZ], scale: [1.0, 1.15, 0.65], color: '#4a7ec8', texture: 'metal', metalness: 0.78, roughness: 0.22 });
    addShape('box', { name: 'Kopf', pos: [offsetX, 2.55, offsetZ], scale: [0.68, 0.62, 0.62], color: '#d7dce3', texture: 'metal', metalness: 0.85, roughness: 0.18 });
    addShape('sphere', { name: 'Auge L', pos: [offsetX - 0.16, 2.6, offsetZ + 0.36], scale: [0.16, 0.16, 0.12], color: '#43f0ff', emissive: 1.4, roughness: 0.15 });
    addShape('sphere', { name: 'Auge R', pos: [offsetX + 0.16, 2.6, offsetZ + 0.36], scale: [0.16, 0.16, 0.12], color: '#43f0ff', emissive: 1.4, roughness: 0.15 });
    addShape('cylinder', { name: 'Antenne', pos: [offsetX, 3.12, offsetZ], scale: [0.09, 0.32, 0.09], color: '#f0b94b', metalness: 0.9, roughness: 0.16 });
    addShape('cylinder', { name: 'Arm L', pos: [offsetX - 0.82, 1.48, offsetZ], scale: [0.28, 0.72, 0.28], rot: [0, 0, 12], color: '#e8734a', metalness: 0.55, roughness: 0.3 });
    addShape('cylinder', { name: 'Arm R', pos: [offsetX + 0.82, 1.48, offsetZ], scale: [0.28, 0.72, 0.28], rot: [0, 0, -12], color: '#e8734a', metalness: 0.55, roughness: 0.3 });
    addShape('cylinder', { name: 'Bein L', pos: [offsetX - 0.3, 0.42, offsetZ], scale: [0.34, 0.6, 0.34], color: '#4a5568', metalness: 0.7, roughness: 0.28 });
    last = addShape('cylinder', { name: 'Bein R', pos: [offsetX + 0.3, 0.42, offsetZ], scale: [0.34, 0.6, 0.34], color: '#4a5568', metalness: 0.7, roughness: 0.28 });
  } else if (preset === 'tree') {
    addShape('cylinder', { name: 'Stamm', pos: [offsetX, 0.9, offsetZ], scale: [0.42, 1.3, 0.42], color: '#8a5a32', texture: 'wood', roughness: 0.85, metalness: 0.02 });
    addShape('cone', { name: 'Krone unten', pos: [offsetX, 2.0, offsetZ], scale: [1.5, 1.15, 1.5], color: '#3f7f4c', roughness: 0.78 });
    last = addShape('cone', { name: 'Krone oben', pos: [offsetX, 2.85, offsetZ], scale: [1.05, 1.0, 1.05], color: '#4fa15e', roughness: 0.72 });
  } else if (preset === 'house') {
    addShape('box', { name: 'Wände', pos: [offsetX, 0.9, offsetZ], scale: [1.9, 1.5, 1.7], color: '#e8dfd1', texture: 'brick', repeat: 2, roughness: 0.82 });
    addShape('pyramid', { name: 'Dach', pos: [offsetX, 2.4, offsetZ], rot: [0, 45, 0], scale: [2.2, 1.1, 2.0], color: '#a84735', texture: 'stone', roughness: 0.72 });
    last = addShape('box', { name: 'Tür', pos: [offsetX, 0.48, offsetZ + 1.04], scale: [0.42, 0.78, 0.08], color: '#7a4b25', texture: 'wood', roughness: 0.68 });
  }
  refreshObjectList();
  if (last) selectObject(last);
  setStatus(`Vorlage „${preset}“ hinzugefügt.`);
}

function loadStarterScene() {
  clearAllObjects(false);
  addPreset('robot', -1.2, 0);
  addShape('sphere', { name: 'Goldkugel', pos: [1.55, 0.72, 0.4], scale: [1.05, 1.05, 1.05], color: '#f0c24d', texture: 'gold', metalness: 0.95, roughness: 0.14 });
  addShape('torus', { name: 'Glasring', pos: [1.4, 1.95, -0.55], rot: [22, -28, 0], scale: [0.95, 0.95, 0.95], color: '#7cd8ff', metalness: 0.12, roughness: 0.06, opacity: 0.62 });
  addShape('box', { name: 'Sockel', pos: [1.55, 0.25, -0.3], scale: [2.1, 0.42, 2.1], color: '#d8d0c4', texture: 'checker', repeat: 1, roughness: 0.52, metalness: 0.08 });
  selectObject(objectsGroup.children[0] || null);
  refreshObjectList();
  applyLighting();
  undoStack.length = 0;
  setStatus('Demo-Szene geladen · Klicken, bewegen (G), drehen (R), skalieren (S)');
}

function clearAllObjects(recordUndo = true) {
  if (recordUndo) pushUndo();
  transform.detach();
  selected = null;
  while (objectsGroup.children.length) {
    const m = objectsGroup.children[0];
    objectsGroup.remove(m);
    m.geometry?.dispose?.();
    m.material?.dispose?.();
  }
  refreshObjectList();
  syncInspectorFromSelection();
  renderTimelineMarkers();
}

function serializeScene() {
  return {
    version: 1,
    timelineDuration: tlDuration,
    light: { ...lightState },
    objects: objectsGroup.children.map((m) => ({
      pos: [m.position.x, m.position.y, m.position.z],
      rot: [m.rotation.x * RAD2DEG, m.rotation.y * RAD2DEG, m.rotation.z * RAD2DEG],
      scale: [m.scale.x, m.scale.y, m.scale.z],
      shape: m.userData.shape,
      modelId: m.userData.modelId || null,
      colorTouched: Boolean(m.userData.colorTouched),
      name: m.userData.name,
      color: m.userData.color,
      texture: m.userData.texture,
      customTexId: m.userData.customTexId || null,
      metalness: m.userData.metalness,
      roughness: m.userData.roughness,
      opacity: m.userData.opacity,
      emissive: m.userData.emissive,
      repeat: m.userData.repeat,
      reliefDepth: m.userData.reliefDepth,
      reliefSegs: m.userData.reliefSegs,
      reliefBase: m.userData.reliefBase,
      animMode: m.userData.animMode || 'none',
      animSpeed: m.userData.animSpeed ?? 1,
      animPlaying: m.userData.animPlaying ?? true,
      animClip: m.userData.animClip ?? 0,
      keyframes: Array.isArray(m.userData.keyframes) ? m.userData.keyframes : [],
    })),
  };
}

async function deserializeScene(data, embeddedTextures = null) {
  clearAllObjects(false);
  if (Number.isFinite(data.timelineDuration) && data.timelineDuration >= 2) {
    tlDuration = Number(data.timelineDuration);
    if (el('tlDuration')) el('tlDuration').value = String(tlDuration);
    if (el('tlScrub')) el('tlScrub').max = String(tlDuration);
  }
  if (data.light) Object.assign(lightState, data.light);
  syncLightControls();
  applyLighting();
  for (const obj of data.objects || []) {
    let customTexData = null;
    if (obj.customTexId) {
      customTexData = embeddedTextures?.[obj.customTexId] || (await dbGetTexture(obj.customTexId).catch(() => null));
    }
    if (obj.shape === 'relief' && customTexData) {
      const grp = await buildReliefStandee(customTexData, obj);
      if (grp) continue;
    }
    if (obj.shape === 'glb' && obj.modelId) {
      let buf = await dbGetModel(obj.modelId).catch(() => null);
      if (!buf && obj.modelId === 'builtin_mecha') {
        const res = await fetch('/models/mecha.glb').catch(() => null);
        if (res?.ok) {
          buf = await res.arrayBuffer();
          try { await dbPutModel(obj.modelId, buf); } catch {}
        }
      }
      if (buf) {
        const grp = await loadGlbBuffer(buf, obj.name || 'GLB-Modell', { ...obj, customTexData });
        if (obj.colorTouched || obj.customTexData || (obj.texture && obj.texture !== 'none')) {
          applyMaterialProps(grp, true);
        }
      }
      continue;
    }
    addShape(obj.shape || 'box', { ...obj, customTexData });
  }
  refreshObjectList();
  selectObject(objectsGroup.children[0] || null);
}

function pushUndo() {
  undoStack.push(JSON.stringify(serializeScene()));
  if (undoStack.length > 25) undoStack.shift();
}

async function doUndo() {
  const raw = undoStack.pop();
  if (!raw) return;
  await deserializeScene(JSON.parse(raw));
  setStatus('Rückgängig ausgeführt.');
}

/* ------------------------ Selection & Inspector ---------------------- */

function selectObject(mesh) {
  selected = mesh || null;
  if (selected && currentMode !== 'select') {
    transform.setMode(currentMode);
    transform.attach(selected);
  } else {
    transform.detach();
  }
  refreshObjectList();
  syncInspectorFromSelection();
  renderTimelineMarkers();
}

function setMode(mode) {
  currentMode = mode;
  document.querySelectorAll('[data-mode]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.mode === mode));
  });
  if (selected && mode !== 'select') {
    transform.setMode(mode);
    transform.attach(selected);
  } else {
    transform.detach();
  }
}

function refreshObjectList() {
  objListEl.innerHTML = '';
  objCountEl.textContent = String(objectsGroup.children.length);
  for (const mesh of objectsGroup.children) {
    const li = document.createElement('li');
    li.textContent = mesh.userData.name || 'Objekt';
    if (mesh === selected) li.classList.add('active');
    li.addEventListener('click', () => selectObject(mesh));
    objListEl.append(li);
  }
}

const el = (id) => document.getElementById(id);

function syncInspectorFromSelection() {
  if (!selected) {
    noSelEl.hidden = false;
    selFormEl.hidden = true;
    return;
  }
  noSelEl.hidden = true;
  selFormEl.hidden = false;
  const u = selected.userData;
  el('pName').value = u.name || '';
  el('pPosX').value = selected.position.x.toFixed(2);
  el('pPosY').value = selected.position.y.toFixed(2);
  el('pPosZ').value = selected.position.z.toFixed(2);
  el('pRotX').value = Math.round(selected.rotation.x * RAD2DEG);
  el('pRotY').value = Math.round(selected.rotation.y * RAD2DEG);
  el('pRotZ').value = Math.round(selected.rotation.z * RAD2DEG);
  el('pSclX').value = selected.scale.x.toFixed(2);
  el('pSclY').value = selected.scale.y.toFixed(2);
  el('pSclZ').value = selected.scale.z.toFixed(2);
  el('pColor').value = u.color || '#e8734a';
  el('pTexture').value = u.texture || 'none';
  el('pMetal').value = String(u.metalness ?? 0.15);
  el('pMetalVal').textContent = Number(u.metalness ?? 0.15).toFixed(2);
  el('pRough').value = String(u.roughness ?? 0.45);
  el('pRoughVal').textContent = Number(u.roughness ?? 0.45).toFixed(2);
  el('pOpacity').value = String(u.opacity ?? 1);
  el('pOpacityVal').textContent = Number(u.opacity ?? 1).toFixed(2);
  el('pEmissive').value = String(u.emissive ?? 0);
  el('pEmissiveVal').textContent = Number(u.emissive ?? 0).toFixed(2);
  el('pRepeat').value = String(u.repeat ?? 1);
  el('pRepeatVal').textContent = `${u.repeat ?? 1}×`;
  el('pAnimMode').value = u.animMode || 'none';
  el('pAnimSpeed').value = String(u.animSpeed ?? 1);
  el('pAnimSpeedVal').textContent = `${Number(u.animSpeed ?? 1).toFixed(1)}×`;
  el('pAnimToggle').textContent = (u.animPlaying !== false) ? '⏸ Pause' : '▶ Abspielen';

  const clipWrap = el('pGlbAnimWrap');
  const clipSel = el('pAnimClip');
  const info = glbAnimMap.get(selected);
  if (info && info.clips.length > 0) {
    clipWrap.hidden = false;
    clipSel.innerHTML = '';
    info.clips.forEach((clip, idx) => {
      const opt = document.createElement('option');
      opt.value = String(idx);
      opt.textContent = clip.name || `Clip ${idx + 1}`;
      clipSel.append(opt);
    });
    clipSel.value = String(info.activeClip ?? u.animClip ?? 0);
  } else {
    clipWrap.hidden = true;
    clipSel.innerHTML = '';
  }
}

function applyLighting() {
  const m = MOODS[lightState.mood] || MOODS.studio;
  scene.background = new THREE.Color(m.bg);
  hemiLight.color.set(m.hemiSky);
  hemiLight.groundColor.set(m.hemiGnd);
  hemiLight.intensity = m.hemiInt;
  sunLight.color.set(m.sunCol);
  sunLight.intensity = lightState.intensity;
  const az = lightState.azimuth * DEG2RAD;
  const elv = lightState.elevation * DEG2RAD;
  const r = 13;
  sunLight.position.set(
    Math.cos(elv) * Math.sin(az) * r,
    Math.sin(elv) * r,
    Math.cos(elv) * Math.cos(az) * r
  );
  sunLight.castShadow = Boolean(lightState.shadows);
  renderer.shadowMap.enabled = Boolean(lightState.shadows);
  floorMat.color.set(m.floor);
  gridHelper.visible = Boolean(lightState.grid);
  objectsGroup.children.forEach((obj) => {
    obj.traverse((child) => {
      if (child.isMesh && child.material && 'envMapIntensity' in child.material) {
        child.material.envMapIntensity = lightState.env;
      }
    });
  });
}

function syncLightControls() {
  el('lAzimuth').value = String(lightState.azimuth);
  el('lAzimuthVal').textContent = `${Math.round(lightState.azimuth)}°`;
  el('lElevation').value = String(lightState.elevation);
  el('lElevationVal').textContent = `${Math.round(lightState.elevation)}°`;
  el('lIntensity').value = String(lightState.intensity);
  el('lIntensityVal').textContent = Number(lightState.intensity).toFixed(1);
  el('lEnv').value = String(lightState.env);
  el('lEnvVal').textContent = Number(lightState.env).toFixed(2);
  el('lShadows').checked = Boolean(lightState.shadows);
  el('lGrid').checked = Boolean(lightState.grid);
  el('lMood').value = lightState.mood || 'studio';
}

/* ----------------------------- Picking ------------------------------ */

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let downPos = null;

renderer.domElement.addEventListener('pointerdown', (e) => {
  downPos = { x: e.clientX, y: e.clientY };
});
renderer.domElement.addEventListener('pointerup', (e) => {
  if (!downPos || Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 5) return;
  if (transform.dragging) return;
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(objectsGroup.children, true);
  if (!hits.length) {
    selectObject(null);
    return;
  }
  let target = hits[0].object;
  while (target.parent && target.parent !== objectsGroup) target = target.parent;
  selectObject(target);
});

/* -------------------------- UI Wire-Up ------------------------------- */

document.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));
document.querySelectorAll('[data-add]').forEach((b) => {
  b.addEventListener('click', () => {
    pushUndo();
    const jitter = () => (Math.random() - 0.5) * 1.4;
    const mesh = addShape(b.dataset.add, { pos: [jitter(), b.dataset.add === 'plane' ? 0.06 : 0.75, jitter()] });
    selectObject(mesh);
    setStatus(`${mesh.userData.name} hinzugefügt.`);
  });
});
document.querySelectorAll('[data-preset]').forEach((b) => {
  b.addEventListener('click', () => addPreset(b.dataset.preset, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2));
});

const bindNum = (id, fn) => el(id).addEventListener('input', () => {
  if (!selected) return;
  fn(parseFloat(el(id).value) || 0);
  updateAnimBase(selected);
});
el('pName').addEventListener('input', () => {
  if (!selected) return;
  selected.userData.name = el('pName').value;
  refreshObjectList();
});
bindNum('pPosX', (v) => { selected.position.x = v; });
bindNum('pPosY', (v) => { selected.position.y = v; });
bindNum('pPosZ', (v) => { selected.position.z = v; });
bindNum('pRotX', (v) => { selected.rotation.x = v * DEG2RAD; });
bindNum('pRotY', (v) => { selected.rotation.y = v * DEG2RAD; });
bindNum('pRotZ', (v) => { selected.rotation.z = v * DEG2RAD; });
bindNum('pSclX', (v) => { selected.scale.x = Math.max(0.05, v); });
bindNum('pSclY', (v) => { selected.scale.y = Math.max(0.05, v); });
bindNum('pSclZ', (v) => { selected.scale.z = Math.max(0.05, v); });

const bindMat = (id, key, fmt) => el(id).addEventListener('input', () => {
  if (!selected) return;
  if (key === 'color') selected.userData.colorTouched = true;
  selected.userData[key] = el(id).type === 'range' ? parseFloat(el(id).value) : el(id).value;
  if (fmt) el(`${id}Val`).textContent = fmt(selected.userData[key]);
  applyMaterialProps(selected);
});
bindMat('pColor', 'color');
bindMat('pTexture', 'texture');
bindMat('pMetal', 'metalness', (v) => v.toFixed(2));
bindMat('pRough', 'roughness', (v) => v.toFixed(2));
bindMat('pOpacity', 'opacity', (v) => v.toFixed(2));
bindMat('pEmissive', 'emissive', (v) => v.toFixed(2));
bindMat('pRepeat', 'repeat', (v) => `${v}×`);

// Animation controls
el('pAnimMode').addEventListener('change', () => {
  if (!selected) return;
  const next = el('pAnimMode').value;
  selected.userData.animMode = next;
  if (next === 'none') restoreAnimBase(selected);
  else {
    updateAnimBase(selected);
    selected.userData.animPlaying = true;
    if (!globalAnimPlaying) {
      globalAnimPlaying = true;
      el('s3dPlayAll').textContent = '⏸';
    }
  }
  syncInspectorFromSelection();
});
el('pAnimClip').addEventListener('change', () => {
  if (!selected) return;
  selected.userData.animPlaying = true;
  playGlbClip(selected, Number(el('pAnimClip').value));
  syncInspectorFromSelection();
});
el('pAnimSpeed').addEventListener('input', () => {
  if (!selected) return;
  const sp = parseFloat(el('pAnimSpeed').value) || 1;
  selected.userData.animSpeed = sp;
  el('pAnimSpeedVal').textContent = `${sp.toFixed(1)}×`;
});
el('pAnimToggle').addEventListener('click', () => {
  if (!selected) return;
  const next = selected.userData.animPlaying === false;
  selected.userData.animPlaying = next;
  const info = glbAnimMap.get(selected);
  if (info?.activeAction) {
    if (next && globalAnimPlaying) { info.activeAction.paused = false; info.activeAction.play(); }
    else info.activeAction.paused = true;
  }
  if (!next && (selected.userData.animMode || 'none') !== 'none') restoreAnimBase(selected);
  syncInspectorFromSelection();
});
el('s3dPlayAll').addEventListener('click', () => {
  globalAnimPlaying = !globalAnimPlaying;
  el('s3dPlayAll').textContent = globalAnimPlaying ? '⏸' : '▶';
  for (const obj of objectsGroup.children) {
    const info = glbAnimMap.get(obj);
    if (info?.activeAction) {
      if (globalAnimPlaying && obj.userData.animPlaying !== false) { info.activeAction.paused = false; info.activeAction.play(); }
      else info.activeAction.paused = true;
    }
  }
  setStatus(globalAnimPlaying ? 'Animationen laufen.' : 'Animationen pausiert.');
});

el('pTexUpload').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  e.target.value = '';
  if (!file || !selected) return;
  const reader = new FileReader();
  reader.onload = async () => {
    const dataUrl = String(reader.result || '');
    const id = `tex_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    try { await dbPutTexture(id, dataUrl); } catch {}
    selected.userData.customTexId = id;
    selected.userData.customTexData = dataUrl;
    applyMaterialProps(selected);
    setStatus(`Eigene Textur „${file.name}“ gespeichert (IndexedDB).`);
  };
  reader.readAsDataURL(file);
});

el('pTexClear').addEventListener('click', () => {
  if (!selected) return;
  selected.userData.customTexId = null;
  selected.userData.customTexData = null;
  applyMaterialProps(selected);
  setStatus('Eigene Textur entfernt.');
});

// Lighting controls
const bindLight = (id, key, fmt) => el(id).addEventListener('input', () => {
  lightState[key] = el(id).type === 'range' ? parseFloat(el(id).value) : el(id).value;
  if (fmt) el(`${id}Val`).textContent = fmt(lightState[key]);
  applyLighting();
});
bindLight('lAzimuth', 'azimuth', (v) => `${Math.round(v)}°`);
bindLight('lElevation', 'elevation', (v) => `${Math.round(v)}°`);
bindLight('lIntensity', 'intensity', (v) => v.toFixed(1));
bindLight('lEnv', 'env', (v) => v.toFixed(2));
el('lShadows').addEventListener('change', () => { lightState.shadows = el('lShadows').checked; applyLighting(); });
el('lGrid').addEventListener('change', () => { lightState.grid = el('lGrid').checked; applyLighting(); });
el('lMood').addEventListener('change', () => { lightState.mood = el('lMood').value; applyLighting(); });

// Actions
el('s3dUndo').addEventListener('click', doUndo);
el('s3dResetCam').addEventListener('click', () => { camera.position.set(6.5, 4.8, 8.2); orbit.target.set(0, 1, 0); orbit.update(); });
el('s3dDuplicate').addEventListener('click', async () => {
  if (!selected) return;
  pushUndo();
  const u = selected.userData;
  let copy;
  if (u.shape === 'relief' && u.customTexData) {
    copy = await buildReliefStandee(u.customTexData, {
      ...u,
      name: `${u.name} Kopie`,
      pos: [selected.position.x + 0.8, selected.position.y, selected.position.z + 0.4],
      rot: [selected.rotation.x * RAD2DEG, selected.rotation.y * RAD2DEG, selected.rotation.z * RAD2DEG],
      scale: [selected.scale.x, selected.scale.y, selected.scale.z],
    });
  } else if (u.shape === 'glb' && u.modelId) {
    const buf = await dbGetModel(u.modelId).catch(() => null);
    if (buf) {
      copy = await loadGlbBuffer(buf, `${u.name} Kopie`, {
        ...u,
        name: `${u.name} Kopie`,
        pos: [selected.position.x + 0.8, selected.position.y, selected.position.z + 0.4],
        rot: [selected.rotation.x * RAD2DEG, selected.rotation.y * RAD2DEG, selected.rotation.z * RAD2DEG],
        scale: [selected.scale.x, selected.scale.y, selected.scale.z],
      });
    }
  }
  if (!copy && u.shape === 'glb') {
    copy = selected.clone(true);
    copy.position.set(selected.position.x + 0.8, selected.position.y, selected.position.z + 0.4);
    copy.userData = { ...u, name: `${u.name} Kopie` };
    objectsGroup.add(copy);
    updateAnimBase(copy);
  } else if (!copy) {
    copy = addShape(u.shape, {
      ...u,
      name: `${u.name} Kopie`,
      pos: [selected.position.x + 0.8, selected.position.y, selected.position.z + 0.4],
      rot: [selected.rotation.x * RAD2DEG, selected.rotation.y * RAD2DEG, selected.rotation.z * RAD2DEG],
      scale: [selected.scale.x, selected.scale.y, selected.scale.z],
    });
  }
  selectObject(copy);
  setStatus(`„${copy.userData.name}“ erstellt.`);
});
el('s3dDelete').addEventListener('click', () => {
  if (!selected) return;
  pushUndo();
  const target = selected;
  const name = target.userData.name;
  transform.detach();
  selected = null;
  objectsGroup.remove(target);
  target.geometry?.dispose?.();
  target.material?.dispose?.();
  refreshObjectList();
  syncInspectorFromSelection();
  setStatus(`„${name}“ gelöscht.`);
});
el('s3dNew').addEventListener('click', () => {
  if (objectsGroup.children.length && !confirm('Aktuelle 3D-Szene leeren und neu starten?')) return;
  currentSceneName = '';
  clearAllObjects(true);
  setStatus('Neue leere 3D-Szene.');
});

// ✨ Bild → 3D (Gemini Vision builds the uploaded photo/drawing from 3D primitives)
function resizeImageToJpegDataUrl(file, maxSide = 1024) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Bild konnte nicht gelesen werden.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Ungültiges Bildformat.'));
      img.onload = () => {
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        c.getContext('2d').drawImage(img, 0, 0, w, h);
        resolve(c.toDataURL('image/jpeg', 0.84));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

let pendingImageFile = null;
const imgModal = el('s3dImgModal');
const imgModeSel = el('s3dImgMode');
const imgDetailSel = el('s3dImgDetail');
const imgHintInput = el('s3dImgHint');
const reliefOptsEl = el('s3dReliefOpts');
const blocksOptsEl = el('s3dBlocksOpts');

function syncImgModeUI() {
  const isRelief = (imgModeSel?.value || 'relief') === 'relief';
  if (reliefOptsEl) reliefOptsEl.hidden = !isRelief;
  if (blocksOptsEl) blocksOptsEl.hidden = isRelief;
}
imgModeSel?.addEventListener('change', syncImgModeUI);
el('s3dReliefDepth')?.addEventListener('input', () => {
  el('s3dReliefDepthVal').textContent = Number(el('s3dReliefDepth').value).toFixed(2);
});

/** Flood-fills uniform corner background colors to transparent with soft edge feathering. */
function removeBackgroundFromCanvas(c) {
  const g = c.getContext('2d');
  const w = c.width;
  const h = c.height;
  const imgData = g.getImageData(0, 0, w, h);
  const d = imgData.data;

  // Sample average of 4 corners
  const sample = (x, y) => {
    const i = (y * w + x) * 4;
    return [d[i], d[i + 1], d[i + 2], d[i + 3]];
  };
  const corners = [
    sample(2, 2),
    sample(Math.max(0, w - 3), 2),
    sample(2, Math.max(0, h - 3)),
    sample(Math.max(0, w - 3), Math.max(0, h - 3)),
  ];
  // Already transparent PNG? Keep its alpha!
  if (corners.every((p) => p[3] < 40)) return imgData;

  // Pick dominant corner color (most common similar background)
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  let bg = corners[0];
  let bestCount = -1;
  for (const c0 of corners) {
    const cnt = corners.filter((c1) => dist(c0, c1) < 35).length;
    if (cnt > bestCount) { bestCount = cnt; bg = c0; }
  }
  // Only run flood-fill when background looks reasonably uniform (at least 2 matching corners)
  if (bestCount < 2) return imgData;

  const hardTol = 38;
  const softTol = 68;
  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h * 2);
  let qh = 0;
  let qt = 0;
  const push = (x, y) => {
    const idx = y * w + x;
    if (visited[idx]) return;
    visited[idx] = 1;
    queue[qt++] = idx;
  };
  for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
  for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }

  while (qh < qt) {
    const idx = queue[qh++];
    const i = idx * 4;
    const dd = Math.hypot(d[i] - bg[0], d[i + 1] - bg[1], d[i + 2] - bg[2]);
    if (dd <= hardTol) {
      d[i + 3] = 0;
      const x = idx % w;
      const y = (idx - x) / w;
      if (x > 0) push(x - 1, y);
      if (x < w - 1) push(x + 1, y);
      if (y > 0) push(x, y - 1);
      if (y < h - 1) push(x, y + 1);
    } else if (dd <= softTol) {
      const fade = (dd - hardTol) / (softTol - hardTol);
      d[i + 3] = Math.round(d[i + 3] * fade);
    }
  }
  g.putImageData(imgData, 0, 0);
  return imgData;
}

function loadImageFromDataUrl(dataUrl) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Bild-Decode fehlgeschlagen.'));
    img.src = dataUrl;
  });
}

function cropUvTexture(img, uv, outSize = 256) {
  if (!img || !Array.isArray(uv) || uv.length !== 4) return null;
  let [x1, y1, x2, y2] = uv;
  const w = Math.max(0.02, x2 - x1);
  const h = Math.max(0.02, y2 - y1);
  const padX = w * 0.08;
  const padY = h * 0.08;
  const sx = Math.max(0, (x1 + padX) * img.width);
  const sy = Math.max(0, (y1 + padY) * img.height);
  const sw = Math.max(4, Math.min(img.width - sx, (w - padX * 2) * img.width));
  const sh = Math.max(4, Math.min(img.height - sy, (h - padY * 2) * img.height));
  const c = document.createElement('canvas');
  c.width = outSize;
  c.height = outSize;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  g.drawImage(img, sx, sy, sw, sh, 0, 0, outSize, outSize);
  return c.toDataURL('image/jpeg', 0.86);
}

/** Builds a watertight sculpted 2.5D relief standee + optional pedestal from any image dataUrl. */
async function buildReliefStandee(dataUrl, opts = {}) {
  const img = await loadImageFromDataUrl(dataUrl);
  const maxDim = 512;
  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const cw = Math.max(8, Math.round(img.width * scale));
  const ch = Math.max(8, Math.round(img.height * scale));
  const c = document.createElement('canvas');
  c.width = cw;
  c.height = ch;
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0, cw, ch);

  const imgData = g.getImageData(0, 0, cw, ch);
  const px = imgData.data;

  // Build smoothed luminance heightmap at vertex resolution
  const segs = Math.max(24, Math.min(160, Number(opts.reliefSegs) || 84));
  const ar = cw / Math.max(1, ch);
  const worldH = 3.0;
  const worldW = worldH * ar;
  const segX = Math.max(20, Math.round(ar >= 1 ? segs : segs * ar));
  const segY = Math.max(20, Math.round(ar >= 1 ? segs / ar : segs));
  const depth = Math.max(0.05, Math.min(1.0, Number(opts.reliefDepth) || 0.22));

  const frontGeom = new THREE.PlaneGeometry(worldW, worldH, segX, segY);
  const backGeom = new THREE.PlaneGeometry(worldW, worldH, segX, segY);
  const fPos = frontGeom.attributes.position;
  const bPos = backGeom.attributes.position;
  const fUv = frontGeom.attributes.uv;

  const cols = segX + 1;
  const rows = segY + 1;
  const inside = new Uint8Array(cols * rows);
  const lumGrid = new Float32Array(cols * rows);

  // Sample mask & luminance on the vertex grid
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const idx = r * cols + col;
      const u = fUv.getX(idx);
      const v = fUv.getY(idx);
      const x = Math.max(0, Math.min(cw - 1, Math.round(u * (cw - 1))));
      const y = Math.max(0, Math.min(ch - 1, Math.round((1 - v) * (ch - 1))));
      const pi = (y * cw + x) * 4;
      if (px[pi + 3] >= 120) {
        inside[idx] = 1;
        lumGrid[idx] = (0.299 * px[pi] + 0.587 * px[pi + 1] + 0.114 * px[pi + 2]) / 255;
      }
    }
  }

  // Two-pass Chamfer distance transform inside silhouette (smooth rounded 3D pillow inflation!)
  const distGrid = new Float32Array(cols * rows);
  const INF = 1e6;
  for (let i = 0; i < distGrid.length; i++) distGrid[i] = inside[i] ? INF : 0;
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const idx = r * cols + col;
      if (!inside[idx]) continue;
      let d = distGrid[idx];
      if (r > 0) d = Math.min(d, distGrid[idx - cols] + 1);
      if (col > 0) d = Math.min(d, distGrid[idx - 1] + 1);
      if (r > 0 && col > 0) d = Math.min(d, distGrid[idx - cols - 1] + 1.414);
      if (r > 0 && col < cols - 1) d = Math.min(d, distGrid[idx - cols + 1] + 1.414);
      distGrid[idx] = d;
    }
  }
  for (let r = rows - 1; r >= 0; r--) {
    for (let col = cols - 1; col >= 0; col--) {
      const idx = r * cols + col;
      if (!inside[idx]) continue;
      let d = distGrid[idx];
      if (r < rows - 1) d = Math.min(d, distGrid[idx + cols] + 1);
      if (col < cols - 1) d = Math.min(d, distGrid[idx + 1] + 1);
      if (r < rows - 1 && col < cols - 1) d = Math.min(d, distGrid[idx + cols + 1] + 1.414);
      if (r < rows - 1 && col > 0) d = Math.min(d, distGrid[idx + cols - 1] + 1.414);
      distGrid[idx] = d;
    }
  }

  // Smooth luminance heavily (prevents dark eyes/outlines from creating pinched craters!)
  let smoothLum = new Float32Array(lumGrid);
  const tmpLum = new Float32Array(lumGrid.length);
  for (let pass = 0; pass < 4; pass++) {
    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        const idx = r * cols + col;
        if (!inside[idx]) { tmpLum[idx] = 0; continue; }
        let sum = smoothLum[idx] * 2;
        let cnt = 2;
        if (r > 0 && inside[idx - cols]) { sum += smoothLum[idx - cols]; cnt++; }
        if (r < rows - 1 && inside[idx + cols]) { sum += smoothLum[idx + cols]; cnt++; }
        if (col > 0 && inside[idx - 1]) { sum += smoothLum[idx - 1]; cnt++; }
        if (col < cols - 1 && inside[idx + 1]) { sum += smoothLum[idx + 1]; cnt++; }
        tmpLum[idx] = sum / cnt;
      }
    }
    smoothLum = new Float32Array(tmpLum);
  }

  // 78% smooth rounded pillow inflation + 22% tapered luminance detail, then 3 smoothing passes
  const radiusScale = Math.max(4, segs * 0.085);
  let rawZ = new Float32Array(fPos.count);
  for (let i = 0; i < rawZ.length; i++) {
    if (!inside[i]) { rawZ[i] = 0; continue; }
    const edgeT = Math.max(0, Math.min(1, distGrid[i] / radiusScale));
    const pillow = Math.pow(edgeT, 0.58);
    const detail = (smoothLum[i] - 0.5) * 0.22 * edgeT;
    rawZ[i] = Math.max(0, (pillow * 0.78 + Math.max(0, pillow * 0.22 + detail)) * depth);
  }
  const tmpZ = new Float32Array(rawZ.length);
  for (let pass = 0; pass < 3; pass++) {
    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        const idx = r * cols + col;
        if (!inside[idx]) { tmpZ[idx] = 0; continue; }
        let sum = rawZ[idx] * 2;
        let cnt = 2;
        if (r > 0) { sum += rawZ[idx - cols]; cnt++; }
        if (r < rows - 1) { sum += rawZ[idx + cols]; cnt++; }
        if (col > 0) { sum += rawZ[idx - 1]; cnt++; }
        if (col < cols - 1) { sum += rawZ[idx + 1]; cnt++; }
        tmpZ[idx] = sum / cnt;
      }
    }
    rawZ = new Float32Array(tmpZ);
  }

  // Ensure the outermost silhouette ring is welded at z = 0 so front & back shells close watertight with zero gap!
  const isBorder = new Uint8Array(cols * rows);
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const idx = r * cols + col;
      if (!inside[idx]) continue;
      if (
        r === 0 || r === rows - 1 || col === 0 || col === cols - 1 ||
        !inside[idx - cols] || !inside[idx + cols] || !inside[idx - 1] || !inside[idx + 1]
      ) {
        isBorder[idx] = 1;
      }
    }
  }

  for (let i = 0; i < fPos.count; i++) {
    const z = isBorder[i] ? 0 : rawZ[i];
    fPos.setZ(i, z);
    const row = Math.floor(i / cols);
    const col = i % cols;
    const mirrorIdx = row * cols + (segX - col);
    const mirrorZ = isBorder[mirrorIdx] ? 0 : rawZ[mirrorIdx];
    bPos.setZ(i, mirrorZ * 0.72);
  }
  frontGeom.computeVertexNormals();
  backGeom.computeVertexNormals();
  backGeom.rotateY(Math.PI);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;

  const backTex = tex.clone();
  backTex.wrapS = THREE.RepeatWrapping;
  backTex.repeat.x = -1;
  backTex.offset.x = 1;
  backTex.needsUpdate = true;

  const frontMat = new THREE.MeshStandardMaterial({
    map: tex,
    alphaTest: 0.45,
    roughness: Number(opts.roughness ?? 0.34),
    metalness: Number(opts.metalness ?? 0.06),
    side: THREE.DoubleSide,
    envMapIntensity: lightState.env,
  });
  const backMat = new THREE.MeshStandardMaterial({
    map: backTex,
    color: new THREE.Color('#7a7066'),
    alphaTest: 0.45,
    roughness: 0.58,
    metalness: 0.12,
    side: THREE.DoubleSide,
    envMapIntensity: lightState.env,
  });

  const wrapper = new THREE.Group();
  const frontMesh = new THREE.Mesh(frontGeom, frontMat);
  const backMesh = new THREE.Mesh(backGeom, backMat);
  frontMesh.castShadow = true;
  frontMesh.receiveShadow = true;
  backMesh.castShadow = true;
  backMesh.receiveShadow = true;
  wrapper.add(frontMesh, backMesh);

  // Measure actual non-transparent bottom edge so the figure rests cleanly on pedestal/floor
  let minRow = ch, maxRow = 0;
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      if (px[(y * cw + x) * 4 + 3] > 60) {
        if (y < minRow) minRow = y;
        if (y > maxRow) maxRow = y;
        break;
      }
    }
  }
  const bottomFrac = maxRow > minRow ? (ch - 1 - maxRow) / ch : 0;
  const baseH = opts.reliefBase ? 0.18 : 0;
  const liftY = worldH / 2 - bottomFrac * worldH + baseH;
  frontMesh.position.y = liftY;
  backMesh.position.y = liftY;

  if (opts.reliefBase) {
    const baseRadius = Math.max(0.85, Math.min(1.8, worldW * 0.48));
    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(baseRadius, baseRadius * 1.08, baseH, 40),
      new THREE.MeshStandardMaterial({ color: '#3b3530', roughness: 0.35, metalness: 0.45, envMapIntensity: lightState.env })
    );
    ped.position.y = baseH / 2;
    ped.castShadow = true;
    ped.receiveShadow = true;
    wrapper.add(ped);
  }

  const [px0, py0, pz0] = opts.pos || [0, 0, 0];
  wrapper.position.set(px0, py0, pz0);
  if (opts.rot) wrapper.rotation.set(opts.rot[0] * DEG2RAD, opts.rot[1] * DEG2RAD, opts.rot[2] * DEG2RAD);
  if (opts.scale) wrapper.scale.set(opts.scale[0], opts.scale[1], opts.scale[2]);
  wrapper.userData = {
    shape: 'relief',
    name: opts.name || '3D-Relief-Figur',
    color: opts.color || '#ffffff',
    colorTouched: false,
    texture: 'none',
    customTexId: opts.customTexId || null,
    customTexData: dataUrl,
    metalness: opts.metalness ?? 0.08,
    roughness: opts.roughness ?? 0.32,
    opacity: opts.opacity ?? 1,
    emissive: opts.emissive ?? 0,
    repeat: 1,
    reliefDepth: depth,
    reliefSegs: segs,
    reliefBase: Boolean(opts.reliefBase),
    animMode: opts.animMode || 'none',
    animSpeed: opts.animSpeed ?? 1,
    animPlaying: opts.animPlaying ?? true,
    keyframes: Array.isArray(opts.keyframes) ? opts.keyframes : [],
  };
  objectsGroup.add(wrapper);
  updateAnimBase(wrapper);
  return wrapper;
}

el('s3dImageTo3d')?.addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  e.target.value = '';
  if (!file) return;
  pendingImageFile = file;
  if (imgHintInput) imgHintInput.value = '';
  syncImgModeUI();
  if (imgModal) imgModal.hidden = false;
});

el('s3dImgCancel')?.addEventListener('click', () => {
  pendingImageFile = null;
  if (imgModal) imgModal.hidden = true;
});
imgModal?.addEventListener('click', (e) => {
  if (e.target === imgModal) {
    pendingImageFile = null;
    imgModal.hidden = true;
  }
});

el('s3dImgStart')?.addEventListener('click', async () => {
  const file = pendingImageFile;
  if (!file) return;
  pendingImageFile = null;
  if (imgModal) imgModal.hidden = true;

  const mode = imgModeSel?.value || 'relief';
  const detail = imgDetailSel?.value || 'medium';

  if (mode === 'relief') {
    const segMap = { low: 48, medium: 84, high: 120, ultra: 160 };
    const reliefSegs = segMap[detail] || 84;
    const reliefDepth = parseFloat(el('s3dReliefDepth')?.value || '0.22') || 0.22;
    const cutBg = el('s3dReliefCutBg')?.checked !== false;
    const reliefBase = el('s3dReliefBase')?.checked !== false;
    setStatus('🗿 Erstelle plastische 3D-Relief-Figur…');
    try {
      const rawDataUrl = await resizeImageToJpegDataUrl(file, 768);
      const srcImg = await loadImageFromDataUrl(rawDataUrl);
      const c = document.createElement('canvas');
      c.width = srcImg.width;
      c.height = srcImg.height;
      c.getContext('2d').drawImage(srcImg, 0, 0);
      if (cutBg) removeBackgroundFromCanvas(c);
      const pngDataUrl = c.toDataURL('image/png');
      const texId = `tex_relief_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      try { await dbPutTexture(texId, pngDataUrl); } catch {}
      const cleanName = file.name.replace(/\.[a-z0-9]+$/i, '').slice(0, 32) || '3D-Figur';
      pushUndo();
      const grp = await buildReliefStandee(pngDataUrl, {
        name: cleanName,
        customTexId: texId,
        reliefSegs,
        reliefDepth,
        reliefBase,
        pos: [0, 0, 0],
      });
      selectObject(grp);
      currentSceneName = cleanName;
      setStatus(`🗿 „${cleanName}“ als 3D-Relief-Figur erstellt${reliefBase ? ' (mit Sockel)' : ''}!`);
    } catch (err) {
      setStatus(`Relief-Fehler: ${err?.message || err}`);
    }
    return;
  }

  // Fallback mode: Gemini Vision primitive blocks
  let childId = null;
  try { childId = localStorage.getItem('ks_child_id'); } catch {}
  if (!childId) {
    setStatus('Für den Baustein-Modus bitte zuerst im Chat ein Profil auswählen.');
    return;
  }
  const hint = imgHintInput?.value?.trim() || '';
  const copyTex = el('s3dImgCopyTex')?.checked !== false;
  const detailLabel = { low: 'Einfach', medium: 'Mittel', high: 'Hoch', ultra: 'Ultra' }[detail] || 'Mittel';

  setStatus(`✨ Kiki baut dein 3D-Modell (Detailgrad: ${detailLabel})…`);
  try {
    const dataUrl = await resizeImageToJpegDataUrl(file, 1024);
    const res = await fetch('/api/readalong/image-to-3d', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ childId, images: [dataUrl], hint, detail }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !Array.isArray(data.objects) || !data.objects.length) {
      throw new Error(data.error || 'Kein 3D-Modell erhalten.');
    }

    const sourceImg = copyTex ? await loadImageFromDataUrl(dataUrl).catch(() => null) : null;

    pushUndo();
    const shouldReplace = objectsGroup.children.length === 0 || confirm(`Aktuelle Szene durch „${data.title}“ ersetzen? (Abbrechen = daneben hinzufügen)`);
    let offsetX = 0;
    if (shouldReplace) {
      clearAllObjects(false);
    } else {
      offsetX = 3.2;
    }

    const created = [];
    let mappedCount = 0;
    for (let i = 0; i < data.objects.length; i++) {
      const o = data.objects[i];
      let customTexId = null;
      let customTexData = null;
      let useColor = o.color || '#d99b66';
      if (copyTex && sourceImg && Array.isArray(o.uv) && o.uv.length === 4) {
        const cropUrl = cropUvTexture(sourceImg, o.uv, 256);
        if (cropUrl) {
          customTexId = `tex_uv_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 5)}`;
          customTexData = cropUrl;
          // Use white base tint so the copied photo texture renders in its true colors
          useColor = '#ffffff';
          dbPutTexture(customTexId, cropUrl).catch(() => {});
          mappedCount += 1;
        }
      }
      const m = addShape(o.shape || 'box', {
        ...o,
        color: useColor,
        customTexId,
        customTexData,
        pos: [(o.pos?.[0] || 0) + offsetX, o.pos?.[1] || 0.7, o.pos?.[2] || 0],
      });
      created.push(m);
    }

    // Ground the generated assembly cleanly so its lowest point sits at y = 0
    if (created.length) {
      const box = new THREE.Box3();
      created.forEach((m) => box.expandByObject(m));
      if (Number.isFinite(box.min.y) && Math.abs(box.min.y) > 0.02) {
        created.forEach((m) => {
          m.position.y -= box.min.y;
          updateAnimBase(m);
        });
      }
      selectObject(created[0]);
    }
    if (shouldReplace) currentSceneName = data.title || '';
    refreshObjectList();
    setStatus(
      mappedCount
        ? `✨ „${data.title}“ (${detailLabel}) · ${created.length} Teile (${mappedCount}× Bild-Textur kopiert)!`
        : `✨ „${data.title}“ (${detailLabel}) aus ${created.length} 3D-Teilen gebaut!`
    );
  } catch (err) {
    setStatus(`Bild→3D fehlgeschlagen: ${err?.message || err}`);
  }
});

// Save / Open (IndexedDB)
function captureThumb() {
  renderer.render(scene, camera);
  return renderer.domElement.toDataURL('image/jpeg', 0.72);
}

el('s3dSave').addEventListener('click', async () => {
  const def = currentSceneName || `Szene ${new Date().toLocaleString('de-AT', { dateStyle: 'short', timeStyle: 'short' })}`;
  const name = prompt('Name für deine 3D-Szene:', def)?.trim();
  if (!name) return;
  try {
    const thumb = captureThumb();
    await dbPutScene({ name, savedAt: new Date().toISOString(), thumb, data: serializeScene() });
    currentSceneName = name;
    setStatus(`„${name}“ lokal in IndexedDB gespeichert.`);
  } catch (err) {
    setStatus(`Speichern fehlgeschlagen: ${err.message}`);
  }
});

const libModal = el('s3dLibraryModal');
const savedList = el('s3dSavedList');

async function openLibrary() {
  savedList.innerHTML = '';
  try {
    const list = await dbListScenes();
    if (!list.length) {
      const li = document.createElement('li');
      li.className = 'muted';
      li.textContent = 'Noch keine 3D-Szenen gespeichert.';
      savedList.append(li);
    } else {
      for (const rec of list) {
        const li = document.createElement('li');
        const img = document.createElement('img');
        img.src = rec.thumb || '';
        img.alt = '';
        const meta = document.createElement('div');
        meta.className = 'meta';
        const strong = document.createElement('strong');
        strong.textContent = rec.name;
        const small = document.createElement('small');
        small.textContent = rec.savedAt ? new Date(rec.savedAt).toLocaleString('de-AT', { dateStyle: 'short', timeStyle: 'short' }) : '';
        meta.append(strong, small);
        const loadBtn = document.createElement('button');
        loadBtn.className = 'btn small';
        loadBtn.textContent = 'Laden';
        loadBtn.addEventListener('click', async () => {
          currentSceneName = rec.name;
          await deserializeScene(rec.data || {});
          libModal.hidden = true;
          setStatus(`„${rec.name}“ geladen.`);
        });
        const delBtn = document.createElement('button');
        delBtn.className = 'btn small ghost';
        delBtn.textContent = '🗑';
        delBtn.addEventListener('click', async () => {
          if (!confirm(`„${rec.name}“ löschen?`)) return;
          await dbDeleteScene(rec.name);
          openLibrary();
        });
        li.append(img, meta, loadBtn, delBtn);
        savedList.append(li);
      }
    }
  } catch (err) {
    savedList.textContent = err.message;
  }
  libModal.hidden = false;
}
el('s3dOpen').addEventListener('click', openLibrary);
el('s3dLibClose').addEventListener('click', () => { libModal.hidden = true; });
libModal.addEventListener('click', (e) => { if (e.target === libModal) libModal.hidden = true; });

// Export .json (incl. embedded textures) & .glb (for Blender) & PNG screenshot
el('s3dExportJson').addEventListener('click', async () => {
  const data = serializeScene();
  const textures = {};
  for (const m of objectsGroup.children) {
    if (m.userData.customTexId && m.userData.customTexData) {
      textures[m.userData.customTexId] = m.userData.customTexData;
    }
  }
  const blob = new Blob([JSON.stringify({ ...data, textures })], { type: 'application/json' });
  downloadBlob(blob, `${(currentSceneName || 'kiki-3d-szene').replace(/[^a-zA-Z0-9_-]+/g, '_')}.kiki3d.json`);
  setStatus('.kiki3d.json exportiert.');
});

el('s3dImportJson').addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  e.target.value = '';
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async () => {
    try {
      const parsed = JSON.parse(String(reader.result || '{}'));
      await deserializeScene(parsed, parsed.textures || null);
      libModal.hidden = true;
      setStatus(`„${file.name}“ importiert.`);
    } catch (err) {
      setStatus(`Import fehlgeschlagen: ${err.message}`);
    }
  };
  reader.readAsText(file);
});

el('s3dImportGlb').addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  e.target.value = '';
  if (file) importGlbFile(file);
});

// Drag & Drop .glb / .gltf directly onto the 3D viewport
viewport.addEventListener('dragover', (e) => {
  e.preventDefault();
});
viewport.addEventListener('drop', (e) => {
  e.preventDefault();
  const file = [...(e.dataTransfer?.files || [])].find((f) => /\.(glb|gltf)$/i.test(f.name));
  if (file) importGlbFile(file);
});

function buildExportAnimationClips() {
  const clips = [];
  const sampleRate = 12;

  objectsGroup.children.forEach((obj, objIdx) => {
    // Ensure a unique node name so glTF tracks bind cleanly in Blender/viewers
    const safeName = (obj.userData.name || `Objekt_${objIdx + 1}`).replace(/[^a-zA-Z0-9_-]+/g, '_');
    obj.name = `${safeName}_${objIdx}`;

    // 1) Forward any embedded GLB clips
    const info = glbAnimMap.get(obj);
    if (info?.clips?.length) {
      for (const clip of info.clips) clips.push(clip);
    }

    // 2) Bake timeline keyframes into a smooth THREE.AnimationClip
    const keys = obj.userData.keyframes;
    if (!Array.isArray(keys) || keys.length < 2) return;

    const startT = keys[0].t;
    const endT = keys[keys.length - 1].t;
    const span = Math.max(0.1, endT - startT);
    const steps = Math.max(2, Math.ceil(span * sampleRate));
    const times = [];
    const posVals = [];
    const quatVals = [];
    const sclVals = [];

    for (let s = 0; s <= steps; s++) {
      const t = startT + (span * s) / steps;
      times.push(t);

      let a = keys[0];
      let b = keys[1];
      for (let i = 0; i < keys.length - 1; i++) {
        if (t >= keys[i].t && t <= keys[i + 1].t) {
          a = keys[i];
          b = keys[i + 1];
          break;
        }
      }
      const rawU = (t - a.t) / Math.max(0.0001, b.t - a.t);
      const u = smoothstep(Math.max(0, Math.min(1, rawU)));

      posVals.push(
        a.pos[0] + (b.pos[0] - a.pos[0]) * u,
        a.pos[1] + (b.pos[1] - a.pos[1]) * u,
        a.pos[2] + (b.pos[2] - a.pos[2]) * u
      );
      tmpE1.set(a.rot[0] * DEG2RAD, a.rot[1] * DEG2RAD, a.rot[2] * DEG2RAD);
      tmpE2.set(b.rot[0] * DEG2RAD, b.rot[1] * DEG2RAD, b.rot[2] * DEG2RAD);
      tmpQ1.setFromEuler(tmpE1);
      tmpQ2.setFromEuler(tmpE2);
      tmpQ1.slerp(tmpQ2, u);
      quatVals.push(tmpQ1.x, tmpQ1.y, tmpQ1.z, tmpQ1.w);

      sclVals.push(
        a.scale[0] + (b.scale[0] - a.scale[0]) * u,
        a.scale[1] + (b.scale[1] - a.scale[1]) * u,
        a.scale[2] + (b.scale[2] - a.scale[2]) * u
      );
    }

    const tracks = [
      new THREE.VectorKeyframeTrack(`${obj.name}.position`, times, posVals),
      new THREE.QuaternionKeyframeTrack(`${obj.name}.quaternion`, times, quatVals),
      new THREE.VectorKeyframeTrack(`${obj.name}.scale`, times, sclVals),
    ];
    clips.push(new THREE.AnimationClip(`KikiAnim_${obj.name}`, endT, tracks));
  });

  return clips;
}

el('s3dExportGlb').addEventListener('click', () => {
  const exporter = new GLTFExporter();
  const animations = buildExportAnimationClips();
  setStatus(animations.length ? `Exportiere .glb inkl. ${animations.length} Animation(en)…` : 'Exportiere .glb für Blender…');
  exporter.parse(
    objectsGroup,
    (result) => {
      const blob = new Blob([result], { type: 'model/gltf-binary' });
      downloadBlob(blob, `${(currentSceneName || 'kiki-3d-modell').replace(/[^a-zA-Z0-9_-]+/g, '_')}.glb`);
      setStatus(animations.length
        ? `.glb inkl. ${animations.length} Animation(en) exportiert!`
        : '.glb exportiert (direkt in Blender importierbar)!');
    },
    (err) => setStatus(`GLB-Export-Fehler: ${err?.message || err}`),
    { binary: true, animations }
  );
});

// Video recording (MediaRecorder -> .mp4 on Safari or .webm on Chrome/Firefox)
let activeRecorder = null;
let recordTimer = null;

function stopVideoRecording() {
  if (recordTimer) { clearTimeout(recordTimer); recordTimer = null; }
  if (activeRecorder && activeRecorder.state !== 'inactive') {
    activeRecorder.stop();
  }
}

el('s3dRecordVideo')?.addEventListener('click', () => {
  const btn = el('s3dRecordVideo');
  if (activeRecorder && activeRecorder.state !== 'inactive') {
    stopVideoRecording();
    return;
  }
  if (typeof MediaRecorder === 'undefined' || typeof renderer.domElement.captureStream !== 'function') {
    setStatus('Video-Aufnahme wird von diesem Browser nicht unterstützt.');
    return;
  }

  const mimeCandidates = [
    'video/mp4',
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
  ];
  const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported?.(m)) || '';
  const ext = mimeType.includes('mp4') ? 'mp4' : 'webm';

  const wasSelected = selected;
  const wasGizmo = transform.visible;
  transform.detach();

  const hasTimelineKeys = objectsGroup.children.some((o) => Array.isArray(o.userData.keyframes) && o.userData.keyframes.length >= 2);
  const autoDurMs = Math.max(2000, Math.round(tlDuration * 1000));
  if (hasTimelineKeys) {
    tlTime = 0;
    applyKeyframesAt(0);
    tlPlaying = true;
    updateTimelineUI();
  }
  if (!globalAnimPlaying) {
    globalAnimPlaying = true;
    if (el('s3dPlayAll')) el('s3dPlayAll').textContent = '⏸';
  }

  const stream = renderer.domElement.captureStream(30);
  const chunks = [];
  const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
  activeRecorder = recorder;
  recorder.ondataavailable = (ev) => { if (ev.data?.size) chunks.push(ev.data); };
  recorder.onstop = () => {
    activeRecorder = null;
    if (recordTimer) { clearTimeout(recordTimer); recordTimer = null; }
    if (btn) btn.textContent = '🎥 Video';
    if (wasSelected && currentMode !== 'select' && wasGizmo) transform.attach(wasSelected);
    stream.getTracks().forEach((tr) => tr.stop());
    if (chunks.length) {
      const blob = new Blob(chunks, { type: mimeType || 'video/webm' });
      downloadBlob(blob, `${(currentSceneName || 'kiki-3d-animation').replace(/[^a-zA-Z0-9_-]+/g, '_')}.${ext}`);
      setStatus(`Video (.${ext}) gespeichert!`);
    } else {
      setStatus('Keine Videodaten aufgenommen.');
    }
  };

  recorder.start();
  if (btn) btn.textContent = '⏹ Stop';
  setStatus(`⏺ Aufnahme läuft (${Math.round(autoDurMs / 1000)} s, klicken zum Stoppen)…`);
  recordTimer = setTimeout(stopVideoRecording, autoDurMs);
});

el('s3dScreenshot').addEventListener('click', () => {
  const wasGizmo = transform.visible;
  transform.detach();
  renderer.render(scene, camera);
  renderer.domElement.toBlob((blob) => {
    if (blob) downloadBlob(blob, `${(currentSceneName || 'kiki-3d').replace(/[^a-zA-Z0-9_-]+/g, '_')}.png`);
    if (selected && currentMode !== 'select' && wasGizmo) transform.attach(selected);
    setStatus('Bild als PNG gespeichert.');
  });
});

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Keyboard shortcuts (Blender-style G/R/S + Delete + Undo + Duplicate)
window.addEventListener('keydown', (e) => {
  if (e.target.matches('input, textarea, select')) return;
  const k = e.key.toLowerCase();
  if (k === 'q') setMode('select');
  else if (k === 'g') setMode('translate');
  else if (k === 'r') setMode('rotate');
  else if (k === 's') setMode('scale');
  else if (k === 'k') { e.preventDefault(); addKeyframeAtCurrentTime(); }
  else if (k === ' ' && e.shiftKey) { e.preventDefault(); toggleTimelinePlay(); }
  else if (k === ' ') { e.preventDefault(); el('s3dPlayAll').click(); }
  else if (k === 'delete' || k === 'backspace') el('s3dDelete').click();
  else if ((e.metaKey || e.ctrlKey) && k === 'z') { e.preventDefault(); doUndo(); }
  else if ((e.metaKey || e.ctrlKey) && k === 'd') { e.preventDefault(); el('s3dDuplicate').click(); }
});

/* ----------------------- Mini Keyframe Timeline ---------------------- */

const tmpQ1 = new THREE.Quaternion();
const tmpQ2 = new THREE.Quaternion();
const tmpE1 = new THREE.Euler();
const tmpE2 = new THREE.Euler();

function smoothstep(t) {
  return t * t * (3 - 2 * t);
}

function getKeyframes(obj) {
  if (!obj) return [];
  if (!Array.isArray(obj.userData.keyframes)) obj.userData.keyframes = [];
  return obj.userData.keyframes;
}

function applyKeyframesAt(t) {
  for (const obj of objectsGroup.children) {
    if (obj === selected && isGizmoDragging) continue;
    const keys = obj.userData.keyframes;
    if (!Array.isArray(keys) || keys.length === 0) continue;
    if (keys.length === 1 || t <= keys[0].t) {
      const k = keys[0];
      obj.position.set(k.pos[0], k.pos[1], k.pos[2]);
      obj.rotation.set(k.rot[0] * DEG2RAD, k.rot[1] * DEG2RAD, k.rot[2] * DEG2RAD);
      obj.scale.set(k.scale[0], k.scale[1], k.scale[2]);
      updateAnimBase(obj);
      continue;
    }
    const last = keys[keys.length - 1];
    if (t >= last.t) {
      obj.position.set(last.pos[0], last.pos[1], last.pos[2]);
      obj.rotation.set(last.rot[0] * DEG2RAD, last.rot[1] * DEG2RAD, last.rot[2] * DEG2RAD);
      obj.scale.set(last.scale[0], last.scale[1], last.scale[2]);
      updateAnimBase(obj);
      continue;
    }
    let a = keys[0];
    let b = keys[1];
    for (let i = 0; i < keys.length - 1; i++) {
      if (t >= keys[i].t && t <= keys[i + 1].t) {
        a = keys[i];
        b = keys[i + 1];
        break;
      }
    }
    const rawU = (t - a.t) / Math.max(0.0001, b.t - a.t);
    const u = smoothstep(Math.max(0, Math.min(1, rawU)));
    obj.position.set(
      a.pos[0] + (b.pos[0] - a.pos[0]) * u,
      a.pos[1] + (b.pos[1] - a.pos[1]) * u,
      a.pos[2] + (b.pos[2] - a.pos[2]) * u
    );
    tmpE1.set(a.rot[0] * DEG2RAD, a.rot[1] * DEG2RAD, a.rot[2] * DEG2RAD);
    tmpE2.set(b.rot[0] * DEG2RAD, b.rot[1] * DEG2RAD, b.rot[2] * DEG2RAD);
    tmpQ1.setFromEuler(tmpE1);
    tmpQ2.setFromEuler(tmpE2);
    tmpQ1.slerp(tmpQ2, u);
    obj.quaternion.copy(tmpQ1);
    obj.scale.set(
      a.scale[0] + (b.scale[0] - a.scale[0]) * u,
      a.scale[1] + (b.scale[1] - a.scale[1]) * u,
      a.scale[2] + (b.scale[2] - a.scale[2]) * u
    );
    updateAnimBase(obj);
  }
  if (selected && !isGizmoDragging) syncInspectorFromSelection();
}

function updateTimelineUI() {
  const lbl = el('tlTimeLabel');
  const scrub = el('tlScrub');
  if (lbl) lbl.textContent = `${tlTime.toFixed(1)} s / ${tlDuration.toFixed(1)} s`;
  if (scrub) scrub.value = String(tlTime);
  const playBtn = el('tlPlay');
  if (playBtn) playBtn.textContent = tlPlaying ? '⏸' : '▶';
}

function renderTimelineMarkers() {
  const wrap = el('tlMarkers');
  const countEl = el('tlKeyCount');
  if (!wrap) return;
  wrap.innerHTML = '';
  const keys = getKeyframes(selected);
  if (countEl) countEl.textContent = `${keys.length} Key${keys.length === 1 ? '' : 's'}`;
  for (const k of keys) {
    const pct = Math.max(0, Math.min(100, (k.t / Math.max(0.1, tlDuration)) * 100));
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.className = 'tl-key-dot';
    dot.style.left = `${pct}%`;
    dot.title = `Key bei ${k.t.toFixed(2)} s (klicken zum Springen)`;
    dot.addEventListener('click', () => {
      tlPlaying = false;
      tlTime = k.t;
      applyKeyframesAt(tlTime);
      updateTimelineUI();
    });
    wrap.append(dot);
  }
}

function addKeyframeAtCurrentTime() {
  if (!selected) { setStatus('Bitte zuerst ein Objekt auswählen.'); return; }
  pushUndo();
  const keys = getKeyframes(selected);
  const t = Math.round(tlTime * 20) / 20;
  const entry = {
    t,
    pos: [+selected.position.x.toFixed(3), +selected.position.y.toFixed(3), +selected.position.z.toFixed(3)],
    rot: [+(selected.rotation.x * RAD2DEG).toFixed(1), +(selected.rotation.y * RAD2DEG).toFixed(1), +(selected.rotation.z * RAD2DEG).toFixed(1)],
    scale: [+selected.scale.x.toFixed(3), +selected.scale.y.toFixed(3), +selected.scale.z.toFixed(3)],
  };
  const idx = keys.findIndex((k) => Math.abs(k.t - t) < 0.08);
  if (idx >= 0) keys[idx] = entry;
  else keys.push(entry);
  keys.sort((a, b) => a.t - b.t);
  updateAnimBase(selected);
  renderTimelineMarkers();
  setStatus(`Keyframe bei ${t.toFixed(2)} s für „${selected.userData.name}“ gesetzt (${keys.length} gesamt).`);
}

function toggleTimelinePlay() {
  const hasAnyKeys = objectsGroup.children.some((o) => Array.isArray(o.userData.keyframes) && o.userData.keyframes.length >= 2);
  if (!tlPlaying && !hasAnyKeys) {
    setStatus('Setze erst mindestens 2 Keyframes (Objekt bewegen → ◆ + Key).');
    return;
  }
  tlPlaying = !tlPlaying;
  if (tlPlaying && tlTime >= tlDuration - 0.01) tlTime = 0;
  updateTimelineUI();
}

el('tlPlay')?.addEventListener('click', toggleTimelinePlay);
el('tlStop')?.addEventListener('click', () => {
  tlPlaying = false;
  tlTime = 0;
  applyKeyframesAt(0);
  updateTimelineUI();
});
el('tlLoop')?.addEventListener('click', () => {
  tlLoop = !tlLoop;
  el('tlLoop').setAttribute('aria-pressed', String(tlLoop));
});
el('tlDuration')?.addEventListener('change', () => {
  tlDuration = Math.max(2, Number(el('tlDuration').value) || 6);
  const scrub = el('tlScrub');
  if (scrub) scrub.max = String(tlDuration);
  if (tlTime > tlDuration) tlTime = tlDuration;
  renderTimelineMarkers();
  updateTimelineUI();
});
el('tlScrub')?.addEventListener('input', () => {
  tlPlaying = false;
  tlTime = parseFloat(el('tlScrub').value) || 0;
  applyKeyframesAt(tlTime);
  updateTimelineUI();
});
el('tlAddKey')?.addEventListener('click', addKeyframeAtCurrentTime);
el('tlDelKey')?.addEventListener('click', () => {
  if (!selected) return;
  const keys = getKeyframes(selected);
  const idx = keys.findIndex((k) => Math.abs(k.t - tlTime) < 0.2);
  if (idx < 0) { setStatus('Kein Keyframe nahe der aktuellen Zeit.'); return; }
  pushUndo();
  keys.splice(idx, 1);
  renderTimelineMarkers();
  setStatus('Keyframe gelöscht.');
});
el('tlClearKeys')?.addEventListener('click', () => {
  if (!selected) return;
  const keys = getKeyframes(selected);
  if (!keys.length) return;
  if (!confirm(`Alle ${keys.length} Keyframes von „${selected.userData.name}“ löschen?`)) return;
  pushUndo();
  selected.userData.keyframes = [];
  renderTimelineMarkers();
  setStatus('Alle Keyframes gelöscht.');
});

// Resize & Render loop
function handleResize() {
  const w = Math.max(100, viewport.clientWidth);
  const h = Math.max(100, viewport.clientHeight);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
}
window.addEventListener('resize', handleResize);
if (typeof ResizeObserver !== 'undefined') new ResizeObserver(handleResize).observe(viewport);
handleResize();
loadStarterScene();
updateTimelineUI();
renderTimelineMarkers();

const animClock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, animClock.getDelta());

  if (tlPlaying) {
    tlTime += dt;
    if (tlTime >= tlDuration) {
      if (tlLoop) tlTime = tlTime % tlDuration;
      else { tlTime = tlDuration; tlPlaying = false; }
    }
    applyKeyframesAt(tlTime);
    updateTimelineUI();
  }

  if (globalAnimPlaying) {
    for (const obj of objectsGroup.children) {
      const u = obj.userData;
      const speed = Math.max(0.1, Number(u.animSpeed ?? 1));
      const playing = u.animPlaying !== false;
      if (!playing) continue;

      // 1) Embedded GLB AnimationMixer
      const info = glbAnimMap.get(obj);
      if (info?.mixer) {
        info.mixer.update(dt * speed);
      }

      // 2) Simple procedural click animations (skipped while dragging or timeline owns keys)
      const mode = u.animMode || 'none';
      const hasTimelineKeys = tlPlaying && Array.isArray(u.keyframes) && u.keyframes.length >= 2;
      if (mode !== 'none' && !hasTimelineKeys && !(obj === selected && isGizmoDragging)) {
        let base = animBaseMap.get(obj);
        if (!base) { updateAnimBase(obj); base = animBaseMap.get(obj); }
        base.phase += dt * speed;
        const p = base.phase;
        if (mode === 'spin') {
          obj.position.copy(base.pos);
          obj.rotation.set(base.rot.x, base.rot.y + p * 1.15, base.rot.z);
        } else if (mode === 'float') {
          obj.position.set(base.pos.x, base.pos.y + Math.sin(p * 2.1) * 0.28, base.pos.z);
          obj.rotation.set(base.rot.x + Math.sin(p * 1.1) * 0.04, base.rot.y, base.rot.z + Math.cos(p * 0.9) * 0.04);
        } else if (mode === 'bounce') {
          obj.position.set(base.pos.x, base.pos.y + Math.abs(Math.sin(p * 3.2)) * 0.62, base.pos.z);
          obj.rotation.copy(base.rot);
        } else if (mode === 'sway') {
          obj.position.copy(base.pos);
          obj.rotation.set(base.rot.x, base.rot.y, base.rot.z + Math.sin(p * 2.6) * 0.32);
        }
      }
    }
  }

  orbit.update();
  renderer.render(scene, camera);
}
animate();
