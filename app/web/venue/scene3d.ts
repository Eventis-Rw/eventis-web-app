import type { VenueDimensions, VenueLayoutItem } from "./types";

/**
 * Generates a self-contained Three.js interactive 3D WebGL scene HTML document
 * rendered inside a sandboxed iframe. Changes in the 2D editor stream live via
 * postMessage (`eventis:3d:update`) without reloading WebGL.
 */
export function buildVenue3DHtml(
  items: VenueLayoutItem[],
  dims: VenueDimensions,
  selectedIds: string[] = [],
  cameraPreset: "overview" | "stage" | "vip" | "top" = "overview",
): string {
  const initialPayload = JSON.stringify({ items, dims, selectedIds, cameraPreset }).replace(
    /</g,
    "\\u003c",
  );

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<style>
  html, body { margin:0; padding:0; width:100%; height:100%; overflow:hidden; background:#090b10; font-family:Inter,system-ui,sans-serif; }
  #hud { position:fixed; left:12px; bottom:12px; display:flex; gap:6px; flex-wrap:wrap; z-index:10; }
  #hud button { background:rgba(15,18,26,0.85); color:#f3f4f6; border:1px solid rgba(255,255,255,0.16); border-radius:999px; padding:6px 12px; font-size:12px; font-weight:600; cursor:pointer; backdrop-filter:blur(8px); }
  #hud button:hover { border-color:#0A84FF; color:#0A84FF; }
  #tip { position:fixed; top:12px; left:12px; background:rgba(15,18,26,0.82); color:#cbd5e1; border:1px solid rgba(255,255,255,0.12); border-radius:10px; padding:6px 10px; font-size:11px; pointer-events:none; }
  #hoverLabel { position:fixed; top:12px; right:12px; background:rgba(15,18,26,0.92); color:#0A84FF; border:1px solid rgba(10, 132, 255,0.4); border-radius:10px; padding:6px 12px; font-size:12px; font-weight:600; display:none; }
</style>
</head>
<body>
<div id="tip">Drag to orbit · Scroll to zoom · Right-drag to pan · Click object to select</div>
<div id="hoverLabel"></div>
<div id="hud">
  <button onclick="setPreset('overview')">Overview</button>
  <button onclick="setPreset('stage')">Stage View</button>
  <button onclick="setPreset('vip')">VIP Deck</button>
  <button onclick="setPreset('top')">Top-Down</button>
</div>
<script type="module">
import * as THREE from 'https://unpkg.com/three@0.170.0/build/three.module.js';
import { OrbitControls } from 'https://unpkg.com/three@0.170.0/examples/jsm/controls/OrbitControls.js';

const STATUS_HEX = {
  available: 0x22c55e,
  selected: 0x0a84ff,
  temporarily_reserved: 0x38bdf8,
  payment_pending: 0xfb923c,
  sold: 0xef4444,
  cancelled: 0x94a3b8,
  refunded: 0xa855f7,
  blocked: 0x475569,
};

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x090b10);
scene.fog = new THREE.Fog(0x090b10, 48, 120);

const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 200);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.maxPolarAngle = Math.PI / 2 - 0.04;
controls.minDistance = 6;
controls.maxDistance = 85;

// Studio + Venue Lighting
const ambient = new THREE.AmbientLight(0xdbeafe, 0.55);
scene.add(ambient);
const hemi = new THREE.HemisphereLight(0xf8fafc, 0x1e293b, 0.45);
scene.add(hemi);
const keyLight = new THREE.DirectionalLight(0xfff4d6, 1.15);
keyLight.position.set(16, 28, 18);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
scene.add(keyLight);
const stageSpot = new THREE.PointLight(0x0a84ff, 2.2, 42);
stageSpot.position.set(0, 8, -10);
scene.add(stageSpot);
const rimSpot = new THREE.PointLight(0x38bdf8, 1.4, 42);
rimSpot.position.set(-14, 7, 10);
scene.add(rimSpot);

let roomGroup = new THREE.Group();
scene.add(roomGroup);
let interactiveMeshes = [];
let currentState = ${initialPayload};

function toWorld(xPct, yPct, dims) {
  return {
    x: ((xPct - 50) / 100) * dims.width_meters,
    z: ((yPct - 50) / 100) * dims.depth_meters,
  };
}

function buildChair(x, y, z, colorHex) {
  const g = new THREE.Group();
  const seat = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.08, 0.46),
    new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.5, metalness: 0.2 }),
  );
  seat.position.y = 0.45;
  seat.castShadow = true;
  const back = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.45, 0.08),
    new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.55 }),
  );
  back.position.set(0, 0.7, -0.2);
  g.add(seat, back);
  g.position.set(x, y, z);
  return g;
}

function renderScene(state) {
  currentState = state;
  scene.remove(roomGroup);
  roomGroup = new THREE.Group();
  interactiveMeshes = [];

  const dims = state.dims || { width_meters: 30, depth_meters: 24, ceiling_meters: 6 };
  const W = dims.width_meters;
  const D = dims.depth_meters;
  const H = Math.max(4, dims.ceiling_meters || 6);

  // Floor + subtle architectural grid + low perimeter walls
  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(W + 1, 0.3, D + 1),
    new THREE.MeshStandardMaterial({ color: 0x131722, roughness: 0.85, metalness: 0.1 }),
  );
  floor.position.y = -0.15;
  floor.receiveShadow = true;
  roomGroup.add(floor);

  const grid = new THREE.GridHelper(Math.max(W, D), Math.round(Math.max(W, D) / 2), 0x263147, 0x1a2233);
  grid.position.y = 0.01;
  roomGroup.add(grid);

  const wallMat = new THREE.MeshStandardMaterial({ color: 0x1a2030, roughness: 0.9, transparent: true, opacity: 0.55 });
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(W + 1, H * 0.55, 0.25), wallMat);
  backWall.position.set(0, H * 0.275, -D / 2 - 0.5);
  roomGroup.add(backWall);
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.25, H * 0.4, D + 1), wallMat);
  leftWall.position.set(-W / 2 - 0.5, H * 0.2, 0);
  roomGroup.add(leftWall);
  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.25, H * 0.4, D + 1), wallMat);
  rightWall.position.set(W / 2 + 0.5, H * 0.2, 0);
  roomGroup.add(rightWall);

  const selectedSet = new Set(state.selectedIds || []);

  for (const item of (state.items || [])) {
    const pos = toWorld(item.x, item.y, dims);
    const iw = Math.max(0.5, (item.width / 100) * W);
    const id = Math.max(0.5, (item.height / 100) * D);
    const baseY = item.elevation === 2 ? 0.95 : item.elevation === 1 ? 0.45 : item.elevation === 3 ? 2.4 : 0;
    const isSel = selectedSet.has(item.id);
    const status = isSel ? 'selected' : (item.availability_status || 'available');
    const colorHex = item.bookable
      ? (STATUS_HEX[status] || 0x22c55e)
      : item.kind === 'stage' || item.kind === 'dj_booth'
        ? 0xd97706
        : item.kind === 'dance_floor'
          ? 0x4f46e5
          : item.kind === 'bar'
            ? 0x0ea5e9
            : item.kind === 'entrance'
              ? 0x10b981
              : item.kind === 'emergency_exit'
                ? 0xef4444
                : 0x475569;

    const grp = new THREE.Group();
    grp.position.set(pos.x, 0, pos.z);
    grp.rotation.y = -((item.rotation || 0) * Math.PI) / 180;

    // Raised deck base for elevated VIP/stage items
    if (baseY > 0 && item.elevation < 3) {
      const deck = new THREE.Mesh(
        new THREE.BoxGeometry(iw + 0.35, baseY, id + 0.35),
        new THREE.MeshStandardMaterial({ color: item.kind === 'stage' ? 0x1f2433 : 0x241d12, roughness: 0.7, metalness: 0.25 }),
      );
      deck.position.y = baseY / 2;
      deck.receiveShadow = true;
      deck.castShadow = true;
      grp.add(deck);
    }

    let mainMesh;
    if (item.kind === 'stage' || item.kind === 'platform') {
      mainMesh = new THREE.Mesh(
        new THREE.BoxGeometry(iw, 0.22, id),
        new THREE.MeshStandardMaterial({ color: 0x292524, emissive: 0x78350f, emissiveIntensity: 0.25, roughness: 0.45 }),
      );
      mainMesh.position.y = baseY + 0.11;
      // Overhead lighting truss bar
      const truss = new THREE.Mesh(
        new THREE.BoxGeometry(iw * 0.92, 0.16, 0.16),
        new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8, roughness: 0.25 }),
      );
      truss.position.set(0, baseY + 3.4, -id * 0.35);
      grp.add(truss);
    } else if (item.kind === 'dance_floor') {
      mainMesh = new THREE.Mesh(
        new THREE.BoxGeometry(iw, 0.08, id),
        new THREE.MeshStandardMaterial({ color: 0x1e1b4b, emissive: 0x4338ca, emissiveIntensity: 0.35, roughness: 0.25, metalness: 0.5 }),
      );
      mainMesh.position.y = 0.04;
    } else if (item.kind === 'round_table') {
      const radius = Math.min(iw, id) / 2;
      mainMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(radius, radius, 0.1, 24),
        new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.35, metalness: 0.25 }),
      );
      mainMesh.position.y = baseY + 0.76;
      const leg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.28, 0.74, 12),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6 }),
      );
      leg.position.y = baseY + 0.37;
      grp.add(leg);
      const chairs = Math.min(item.seats || 6, 12);
      for (let c = 0; c < chairs; c++) {
        const ang = (2 * Math.PI * c) / chairs;
        const ch = buildChair(Math.cos(ang) * (radius + 0.45), baseY, Math.sin(ang) * (radius + 0.45), colorHex);
        ch.rotation.y = -ang - Math.PI / 2;
        grp.add(ch);
      }
    } else if (item.kind === 'square_table' || item.kind === 'rect_table' || item.kind === 'conference_table' || item.kind === 'vip_booth' || item.kind === 'vvip_section') {
      const topH = item.kind === 'vip_booth' || item.kind === 'vvip_section' ? 0.55 : 0.12;
      mainMesh = new THREE.Mesh(
        new THREE.BoxGeometry(iw * 0.85, topH, id * 0.72),
        new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.38, metalness: 0.2 }),
      );
      mainMesh.position.y = baseY + (item.kind === 'vip_booth' || item.kind === 'vvip_section' ? 0.4 : 0.75);
      const chairs = Math.min(item.seats || 4, 12);
      const top = Math.ceil(chairs / 2);
      const bot = chairs - top;
      for (let c = 0; c < top; c++) {
        const dx = top === 1 ? 0 : -iw * 0.38 + ((c + 0.5) * iw * 0.76) / top;
        grp.add(buildChair(dx, baseY, -id * 0.46, colorHex));
      }
      for (let c = 0; c < bot; c++) {
        const dx = bot === 1 ? 0 : -iw * 0.38 + ((c + 0.5) * iw * 0.76) / bot;
        const ch = buildChair(dx, baseY, id * 0.46, colorHex);
        ch.rotation.y = Math.PI;
        grp.add(ch);
      }
    } else if (item.kind === 'seat_row') {
      const chairs = Math.min(item.seats || 8, 24);
      mainMesh = new THREE.Mesh(
        new THREE.BoxGeometry(iw, 0.08, id),
        new THREE.MeshStandardMaterial({ color: colorHex, transparent: true, opacity: 0.28 }),
      );
      mainMesh.position.y = baseY + 0.04;
      for (let c = 0; c < chairs; c++) {
        const dx = chairs === 1 ? 0 : -iw / 2 + ((c + 0.5) * iw) / chairs;
        grp.add(buildChair(dx, baseY, 0, colorHex));
      }
    } else if (item.kind === 'standing_zone') {
      mainMesh = new THREE.Mesh(
        new THREE.BoxGeometry(iw, 0.12, id),
        new THREE.MeshStandardMaterial({ color: colorHex, transparent: true, opacity: 0.35, roughness: 0.5 }),
      );
      mainMesh.position.y = baseY + 0.06;
    } else if (item.kind === 'wall') {
      mainMesh = new THREE.Mesh(
        new THREE.BoxGeometry(iw, 2.4, id),
        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8 }),
      );
      mainMesh.position.y = 1.2;
    } else {
      const h = item.kind === 'bar' || item.kind === 'registration' || item.kind === 'dj_booth' ? 1.15 : item.kind === 'decoration' ? 1.6 : 0.9;
      mainMesh = new THREE.Mesh(
        item.shape === 'round' ? new THREE.CylinderGeometry(iw / 2, iw / 2, h, 20) : new THREE.BoxGeometry(iw, h, id),
        new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.45, metalness: 0.2 }),
      );
      mainMesh.position.y = baseY + h / 2;
    }

    mainMesh.castShadow = true;
    mainMesh.receiveShadow = true;
    mainMesh.userData = { itemId: item.id, label: item.label, seats: item.seats, status };
    interactiveMeshes.push(mainMesh);
    grp.add(mainMesh);

    if (isSel) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(Math.max(iw, id) * 0.54, Math.max(iw, id) * 0.62, 32),
        new THREE.MeshBasicMaterial({ color: 0x0a84ff, side: THREE.DoubleSide }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = baseY + 0.05;
      grp.add(ring);
    }

    roomGroup.add(grp);
  }
  scene.add(roomGroup);
}

window.setPreset = function(preset) {
  const dims = currentState.dims || { width_meters: 30, depth_meters: 24 };
  const s = Math.max(dims.width_meters, dims.depth_meters);
  if (preset === 'stage') {
    camera.position.set(0, 6.5, s * 0.58);
    controls.target.set(0, 1.2, -dims.depth_meters * 0.35);
  } else if (preset === 'vip') {
    camera.position.set(-s * 0.55, 8.5, s * 0.15);
    controls.target.set(0, 1, -2);
  } else if (preset === 'top') {
    camera.position.set(0, s * 1.15, 0.01);
    controls.target.set(0, 0, 0);
  } else {
    camera.position.set(s * 0.55, s * 0.62, s * 0.68);
    controls.target.set(0, 0.5, 0);
  }
  controls.update();
};

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const hoverEl = document.getElementById('hoverLabel');

renderer.domElement.addEventListener('pointermove', (e) => {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(interactiveMeshes, false);
  if (hits.length > 0) {
    const d = hits[0].object.userData;
    hoverEl.style.display = 'block';
    hoverEl.textContent = d.label + (d.seats ? ' · ' + d.seats + ' seats' : '');
    renderer.domElement.style.cursor = 'pointer';
  } else {
    hoverEl.style.display = 'none';
    renderer.domElement.style.cursor = 'grab';
  }
});

renderer.domElement.addEventListener('click', (e) => {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(interactiveMeshes, false);
  if (hits.length > 0) {
    window.parent.postMessage({ type: 'eventis:3d:select', itemId: hits[0].object.userData.itemId }, '*');
  }
});

window.addEventListener('message', (e) => {
  if (e.data && e.data.type === 'eventis:3d:update') {
    renderScene(e.data.payload);
    if (e.data.payload.cameraPreset) window.setPreset(e.data.payload.cameraPreset);
  }
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

renderScene(currentState);
window.setPreset(currentState.cameraPreset || 'overview');

function animate() {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
}
animate();
</script>
</body>
</html>`;
}
