/* ==================================
   public/js/experience.js
   "Follow the Freight" — scroll-driven 3D warehouse journey
   Chapters: arrival → receiving → put-away → tracking → kitting → outbound → overview
   ================================== */

import * as THREE from "./vendor/three.module.min.js";

const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ----------------------------------
   Palette
   ---------------------------------- */
const C = {
  bg: 0x05080f,
  navy: 0x1b2a49,
  navyLight: 0x2c4270,
  steel: 0x39445c,
  steelDark: 0x151c2c,
  gray: 0x7e7e7e,
  orange: 0xf57c00,
  amber: 0xffb25e,
  white: 0xeef1f8,
  cardboard: 0xa9805a,
  cardboard2: 0x8d6b48,
  cardboard3: 0xbb9068,
  wood: 0x6e5638,
  belt: 0x10151f,
  floor: 0x0d1322,
  asphalt: 0x080c15,
  wall: 0x131b2d,
  trailer: 0xb9c2d4,
  hivis: 0xff8b1f,
};

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const band = (p, a, b) => clamp01((p - a) / (b - a));

/* ----------------------------------
   Renderer bootstrap
   ---------------------------------- */
let renderer = null;
const canvas = document.getElementById("scene");
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
} catch (e) {
  renderer = null;
}

if (!renderer) {
  document.body.classList.add("no-webgl");
} else {
  initScene(renderer);
}

function initScene(renderer) {
  const isMobile = window.innerWidth < 768;

  renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile ? 1.5 : 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setClearColor(C.bg);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(C.bg, 0.012);

  const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 400);
  camera.position.set(14, 6, 62);

  /* ================= LIGHTS ================= */
  scene.add(new THREE.HemisphereLight(0x35507c, 0x0a0d16, 0.85));

  const key = new THREE.DirectionalLight(0xcfe0ff, 0.9);
  key.position.set(18, 34, 16);
  scene.add(key);

  const warm = (x, y, z, intensity = 55, dist = 42, color = 0xffb066) => {
    const l = new THREE.PointLight(color, intensity, dist, 1.8);
    l.position.set(x, y, z);
    scene.add(l);
    return l;
  };
  warm(-4, 12, 18); // receiving
  warm(0, 12, -12); // aisles
  const scanLight = warm(0, 10, -37, 45, 30, 0x7aa7ff); // tracking — cool tech blue
  warm(0, 12, -56); // kitting
  warm(0, 10, -80); // outbound
  const lotLight = warm(-6, 12, 52, 40, 55, 0xffc98a); // exterior yard

  /* ================= SHARED HELPERS ================= */
  const geoBox = new THREE.BoxGeometry(1, 1, 1);

  function mat(color, opts = {}) {
    return new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.15, ...opts });
  }

  function box(w, h, d, material, x = 0, y = 0, z = 0, parent = scene) {
    const m = new THREE.Mesh(geoBox, material);
    m.scale.set(w, h, d);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }

  // Soft contact shadow (radial gradient decal) — cheap, everywhere
  const blobTex = (() => {
    const cv = document.createElement("canvas");
    cv.width = cv.height = 128;
    const g = cv.getContext("2d");
    const grad = g.createRadialGradient(64, 64, 8, 64, 64, 64);
    grad.addColorStop(0, "rgba(0,0,0,0.55)");
    grad.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(cv);
  })();

  function blob(w, d, x, z, parent = scene, y = 0.02) {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false })
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }

  function canvasTexture(w, h, draw) {
    const cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h;
    draw(cv.getContext("2d"), w, h);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const matCardboard = [mat(C.cardboard), mat(C.cardboard2), mat(C.cardboard3)];
  const matWood = mat(C.wood, { roughness: 0.85 });
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  // Pallet with a small stack of cartons; returns group
  function palletLoad(parent, x, y, z, layers = 2) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    box(1.6, 0.14, 1.3, matWood, 0, 0.07, 0, g);
    for (let l = 0; l < layers; l++) {
      const n = l === layers - 1 ? 2 : 4;
      for (let i = 0; i < n; i++) {
        const bw = rand(0.55, 0.75), bh = rand(0.42, 0.55), bd = rand(0.5, 0.62);
        box(
          bw, bh, bd, pick(matCardboard),
          (i % 2) * 0.72 - 0.36 + rand(-0.04, 0.04),
          0.14 + l * 0.52 + bh / 2,
          Math.floor(i / 2) * 0.62 - 0.31 + rand(-0.04, 0.04),
          g
        );
      }
    }
    parent.add(g);
    return g;
  }

  /* ================= GROUND ================= */
  // Interior slab
  const floorMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(64, 132),
    mat(C.floor, { roughness: 0.32, metalness: 0.25 })
  );
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.set(0, 0, -32);
  scene.add(floorMesh);

  // Exterior asphalt yard
  const yard = new THREE.Mesh(new THREE.PlaneGeometry(130, 70), mat(C.asphalt, { roughness: 0.9 }));
  yard.rotation.x = -Math.PI / 2;
  yard.position.set(-10, -0.01, 65);
  scene.add(yard);

  // Yard lane markings (dashed drive lane along x)
  const laneMat = new THREE.MeshBasicMaterial({ color: 0x8a93a8, transparent: true, opacity: 0.35 });
  for (let x = -56; x < 20; x += 6) {
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(3, 0.28), laneMat);
    dash.rotation.set(-Math.PI / 2, 0, 0);
    dash.position.set(x, 0.01, 42);
    scene.add(dash);
  }

  // Interior safety lines along the main aisle
  const safety = new THREE.MeshBasicMaterial({ color: 0xd7a54a, transparent: true, opacity: 0.5 });
  for (const sx of [-3.6, 3.6]) {
    const line = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 100), safety);
    line.rotation.x = -Math.PI / 2;
    line.position.set(sx, 0.015, -32);
    scene.add(line);
  }

  /* ================= FACADE (inbound wall) ================= */
  const wallMat = mat(C.wall, { roughness: 0.8 });
  const FZ = 30; // facade z
  // Wall segments leaving two dock openings: A (docked trailer) x[-10.5,-5.5], B (drive-in) x[3,16]
  const wallDefs = [
    { x: -23, w: 25 }, // -35.5..-10.5
    { x: -1.25, w: 8.5 }, // -5.5..3
    { x: 20, w: 8 }, // 16..24
  ];
  for (const s of wallDefs) box(s.w, 14, 0.8, wallMat, s.x, 7, FZ);
  // Lintels above openings
  box(5, 9, 0.8, wallMat, -8, 9.5, FZ); // above A (door h=5)
  box(13, 5, 0.8, wallMat, 9.5, 11.5, FZ); // above B (opening h=9)
  // Door frames (orange trim)
  const trim = new THREE.MeshBasicMaterial({ color: C.orange });
  for (const [dx, dw, dh] of [[-8, 5, 5], [9.5, 13, 9]]) {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(dw + 0.3, 0.18), trim);
    f.position.set(dx, dh + 0.1, FZ + 0.42);
    scene.add(f);
  }
  // Facade ribs for texture
  {
    const rib = new THREE.InstancedMesh(geoBox, mat(0x0f1626, { roughness: 0.85 }), 40);
    const d = new THREE.Object3D();
    let i = 0;
    for (let x = -35; x <= 24 && i < 40; x += 1.6) {
      if ((x > -11.5 && x < -4.5) || (x > 2 && x < 17)) continue;
      d.position.set(x, 7, FZ + 0.45);
      d.scale.set(0.18, 13.6, 0.12);
      d.updateMatrix();
      rib.setMatrixAt(i++, d.matrix);
    }
    rib.count = i;
    scene.add(rib);
  }

  // Illuminated sign above the doors
  const signTex = canvasTexture(1024, 160, (g, w, h) => {
    g.fillStyle = "rgba(6,10,18,0.92)";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "rgba(245,124,0,0.85)";
    g.lineWidth = 6;
    g.strokeRect(6, 6, w - 12, h - 12);
    g.font = "900 92px Inter, Arial, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.shadowColor = "rgba(245,124,0,0.95)";
    g.shadowBlur = 26;
    g.fillStyle = "#ffe6c4";
    g.fillText("GSC 360°  LOGISTICS", w / 2, h / 2 + 4);
  });
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(15, 2.35),
    new THREE.MeshBasicMaterial({ map: signTex, transparent: true })
  );
  sign.position.set(0, 11.6, FZ + 0.5);
  scene.add(sign);

  // Yard light pole
  box(0.22, 11, 0.22, mat(C.steelDark), -20, 5.5, 55);
  box(1.6, 0.25, 0.5, new THREE.MeshBasicMaterial({ color: 0xffd9a0 }), -20, 11, 55);

  /* ================= INTERIOR SHELL ================= */
  // Columns
  const colMat = mat(C.steelDark, { roughness: 0.5, metalness: 0.5 });
  for (let z = 24; z >= -80; z -= 16) {
    for (const x of [-17, 17]) box(0.5, 15, 0.5, colMat, x, 7.5, z);
  }
  // High-bay light fixtures
  let fixMat = null;
  {
    fixMat = new THREE.MeshBasicMaterial({ color: 0xffedd2, transparent: true });
    const fix = new THREE.InstancedMesh(geoBox, fixMat, 80);
    const d = new THREE.Object3D();
    let i = 0;
    for (let z = 26; z >= -86 && i < 80; z -= 8) {
      for (const x of [-12, -6, 0, 6, 12]) {
        if (i >= 80) break;
        d.position.set(x, 15, z);
        d.scale.set(2.6, 0.12, 0.5);
        d.updateMatrix();
        fix.setMatrixAt(i++, d.matrix);
      }
    }
    fix.count = i;
    scene.add(fix);
  }

  // Volumetric-ish light cones over key stations
  const cones = [];
  function lightCone(x, z, r = 5, h = 13, color = 0xffb066, opacity = 0.07) {
    const cone = new THREE.Mesh(
      new THREE.CylinderGeometry(0.4, r, h, 24, 1, true),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    cone.position.set(x, h / 2 + 1, z);
    cone.userData.baseOpacity = opacity;
    cones.push(cone);
    scene.add(cone);
    return cone;
  }
  lightCone(-6, 18); // receiving
  lightCone(0, -37, 4.5, 12, 0x7aa7ff, 0.09); // scan gate
  lightCone(-2, -56); // pack line
  lightCone(0, -80); // outbound

  /* ================= TRUCK BUILDER ================= */
  // Forward = +z in local space
  function buildTruck({ cabColor = C.orange, withTrailer = true } = {}) {
    const g = new THREE.Group();
    const dark = mat(0x0c0f16, { roughness: 0.5 });
    // cab
    const cab = new THREE.Group();
    box(2.3, 1.5, 2.6, mat(cabColor, { roughness: 0.35, metalness: 0.4 }), 0, 1.75, 0, cab);
    box(2.3, 1.05, 1.5, mat(cabColor, { roughness: 0.35, metalness: 0.4 }), 0, 3.0, -0.5, cab);
    box(2.1, 0.8, 0.1, mat(0x0e1420, { roughness: 0.1, metalness: 0.8 }), 0, 3.1, 0.28, cab); // windshield
    box(2.4, 0.5, 2.7, dark, 0, 0.85, 0, cab); // chassis skirt
    // headlights
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff3d6 });
    box(0.35, 0.18, 0.06, lampMat, -0.8, 1.15, 1.32, cab);
    box(0.35, 0.18, 0.06, lampMat, 0.8, 1.15, 1.32, cab);
    g.add(cab);
    cab.position.z = withTrailer ? 5.6 : 0;

    if (withTrailer) {
      box(2.5, 3.0, 9.2, mat(C.trailer, { roughness: 0.45, metalness: 0.3 }), 0, 2.35, 0, g);
      // trailer stripe + rear doors
      box(2.52, 0.5, 9.2, mat(C.navy), 0, 1.1, 0, g);
      box(2.3, 2.6, 0.08, mat(0x9aa4b8, { roughness: 0.6 }), 0, 2.35, -4.62, g);
    }
    // wheels
    const wheelGeo = new THREE.CylinderGeometry(0.52, 0.52, 0.42, 18);
    const wheelMat = mat(0x0a0d13, { roughness: 0.9 });
    const hubMat = mat(0x39445c, { metalness: 0.7, roughness: 0.3 });
    const wheelZs = withTrailer ? [5.9, 4.7, -2.6, -3.7] : [0.9, -0.9];
    for (const wz of wheelZs) {
      for (const wx of [-1.15, 1.15]) {
        const w = new THREE.Mesh(wheelGeo, wheelMat);
        w.rotation.z = Math.PI / 2;
        w.position.set(wx, 0.52, wz);
        g.add(w);
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.46, 12), hubMat);
        hub.rotation.z = Math.PI / 2;
        hub.position.set(wx, 0.52, wz);
        g.add(hub);
      }
    }
    blob(4.2, withTrailer ? 14 : 5.4, 0, withTrailer ? 1.4 : 0, g, 0.03);
    return g;
  }

  // Hero truck — drives across the yard toward the docks (scroll-driven)
  const heroTruck = buildTruck({ cabColor: C.orange, withTrailer: true });
  heroTruck.rotation.y = Math.PI / 2; // facing +x
  heroTruck.position.set(-24, 0, 46);
  scene.add(heroTruck);
  const heroHeadlight = new THREE.PointLight(0xffe9bf, 30, 26, 2);
  heroHeadlight.position.set(2.2, 1.4, 0);
  heroTruck.add(heroHeadlight);
  heroHeadlight.position.set(0, 1.4, 8.4); // ahead of cab in local +z

  // Docked trailer at door A (rear through the wall)
  const dockedTrailer = new THREE.Group();
  box(2.5, 3.0, 8.6, mat(C.trailer, { roughness: 0.45, metalness: 0.3 }), 0, 2.35, 0, dockedTrailer);
  box(2.52, 0.5, 8.6, mat(C.navy), 0, 1.1, 0, dockedTrailer);
  for (const wz of [1.6, 2.7]) {
    for (const wx of [-1.15, 1.15]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.42, 18), mat(0x0a0d13));
      w.rotation.z = Math.PI / 2;
      w.position.set(wx, 0.52, wz);
      dockedTrailer.add(w);
    }
  }
  box(0.14, 1.0, 0.14, mat(0x39445c), -0.9, 0.5, -1.5, dockedTrailer); // landing legs
  box(0.14, 1.0, 0.14, mat(0x39445c), 0.9, 0.5, -1.5, dockedTrailer);
  dockedTrailer.position.set(-8, 0, 34.6);
  dockedTrailer.rotation.y = Math.PI; // rear faces the wall (-z now local +z)
  scene.add(dockedTrailer);
  blob(4, 11, -8, 34.6);

  /* ================= RECEIVING (inside door A) ================= */
  // Cartons spilling from the trailer mouth + staged pallets
  const recvGroup = new THREE.Group();
  scene.add(recvGroup);
  // dock light bathing the trailer mouth so the unload reads
  warm(-7, 6.5, 24, 38, 26);
  // door A trim visible from inside + trailer-mouth glow
  {
    const inTrim = new THREE.Mesh(new THREE.PlaneGeometry(5.3, 0.18), trim);
    inTrim.position.set(-8, 5.1, FZ - 0.42);
    inTrim.rotation.y = Math.PI;
    scene.add(inTrim);
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 5.1), trim);
      post.position.set(-8 + side * 2.6, 2.55, FZ - 0.42);
      post.rotation.y = Math.PI;
      scene.add(post);
    }
    // warm glow plane inside the trailer mouth
    const glow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.3, 2.6),
      new THREE.MeshBasicMaterial({ color: 0xffc07a, transparent: true, opacity: 0.32 })
    );
    glow.position.set(-8, 1.9, FZ + 0.2);
    glow.rotation.y = Math.PI;
    scene.add(glow);
  }
  for (let i = 0; i < 7; i++) {
    box(
      rand(0.5, 0.72), rand(0.42, 0.55), rand(0.5, 0.65), pick(matCardboard),
      -8 + rand(-1.4, 1.4), 0.28, 27.5 - i * 0.9 + rand(-0.2, 0.2),
      recvGroup
    );
  }
  palletLoad(recvGroup, -4.6, 0, 20, 2);
  palletLoad(recvGroup, -6.6, 0, 19.4, 3);
  palletLoad(recvGroup, -2.7, 0, 18.2, 1);
  blob(6, 5, -4.8, 19.4);

  // Hand pallet jack (simple)
  {
    const pj = new THREE.Group();
    box(0.18, 0.1, 1.4, mat(C.orange), -0.3, 0.18, 0, pj);
    box(0.18, 0.1, 1.4, mat(C.orange), 0.3, 0.18, 0, pj);
    box(0.5, 0.7, 0.16, mat(C.steelDark), 0, 0.55, -0.85, pj);
    pj.position.set(-2.2, 0, 22.5);
    pj.rotation.y = 0.6;
    recvGroup.add(pj);
  }

  /* ================= WORKERS ================= */
  const workers = [];
  function buildWorker(a, b, speed = 0.55, carries = true) {
    const g = new THREE.Group();
    const skin = mat(0xcfa184);
    const vest = mat(C.hivis, { emissive: C.hivis, emissiveIntensity: 0.22 });
    const pants = mat(0x232b3d);
    box(0.34, 0.55, 0.2, pants, 0, 0.62, 0, g); // legs
    box(0.5, 0.62, 0.3, vest, 0, 1.2, 0, g); // torso
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 12), skin);
    head.position.set(0, 1.68, 0);
    g.add(head);
    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.19, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
      mat(C.orange, { roughness: 0.3 })
    );
    helmet.position.set(0, 1.7, 0);
    g.add(helmet);
    // arms
    box(0.12, 0.5, 0.12, vest, -0.32, 1.18, 0.08, g);
    box(0.12, 0.5, 0.12, vest, 0.32, 1.18, 0.08, g);
    // carried carton
    const carry = box(0.5, 0.4, 0.42, pick(matCardboard), 0, 1.15, 0.38, g);
    carry.visible = carries;
    blob(1.2, 1.2, 0, 0, g, 0.03);
    scene.add(g);
    const w = { g, a: new THREE.Vector3(...a), b: new THREE.Vector3(...b), speed, carry, phase: Math.random() * 2 };
    workers.push(w);
    return w;
  }
  // Receiving crew: trailer mouth -> staging pallets
  buildWorker([-8, 0, 26.5], [-5.2, 0, 20.6], 0.5);
  buildWorker([-7.2, 0, 25.8], [-3.2, 0, 18.9], 0.42);
  // Packing crew (staged near the line, defined below)
  buildWorker([-4.5, 0, -54.2], [-4.5, 0, -54.2], 0, false); // stationary packer
  buildWorker([3.5, 0, -58], [8.5, 0, -58], 0.35); // runner along the line

  /* ================= RACKING ================= */
  const rackRows = [-13.4, -8.6, 8.6, 13.4];
  const RACK_Z0 = 8, RACK_Z1 = -22, BAY = 3.0, LEVELS = [0, 2.3, 4.6, 6.9];
  {
    const postMat = mat(C.navyLight, { roughness: 0.5, metalness: 0.4 });
    const beamMat = mat(C.orange, { roughness: 0.45, metalness: 0.3, emissive: C.orange, emissiveIntensity: 0.06 });
    const nBays = Math.floor((RACK_Z0 - RACK_Z1) / BAY);
    const posts = new THREE.InstancedMesh(geoBox, postMat, rackRows.length * (nBays + 1) * 2);
    const beams = new THREE.InstancedMesh(geoBox, beamMat, rackRows.length * nBays * (LEVELS.length - 1) * 2);
    const d = new THREE.Object3D();
    let pi = 0, bi = 0;
    for (const rx of rackRows) {
      for (let b = 0; b <= nBays; b++) {
        const z = RACK_Z0 - b * BAY;
        for (const dx of [-0.62, 0.62]) {
          d.position.set(rx + dx, 4.0, z);
          d.scale.set(0.14, 8, 0.14);
          d.updateMatrix();
          posts.setMatrixAt(pi++, d.matrix);
        }
      }
      for (let b = 0; b < nBays; b++) {
        const z = RACK_Z0 - b * BAY - BAY / 2;
        for (const lv of LEVELS.slice(1)) {
          for (const dx of [-0.62, 0.62]) {
            d.position.set(rx + dx, lv, z);
            d.scale.set(0.1, 0.16, BAY - 0.25);
            d.updateMatrix();
            beams.setMatrixAt(bi++, d.matrix);
          }
        }
      }
      blob(3.4, RACK_Z0 - RACK_Z1 + 1, rx, (RACK_Z0 + RACK_Z1) / 2);
    }
    scene.add(posts, beams);

    // Stored pallets + cartons (instanced)
    const palGeo = new THREE.BoxGeometry(1.6, 0.14, 1.2);
    const maxSlots = rackRows.length * nBays * LEVELS.length;
    const pallets = new THREE.InstancedMesh(palGeo, matWood, maxSlots);
    const cartons = new THREE.InstancedMesh(geoBox, mat(0xffffff), maxSlots * 2);
    const cc = new THREE.Color();
    const shades = [C.cardboard, C.cardboard2, C.cardboard3, C.navyLight];
    let li = 0, ci = 0;
    const fill = isMobile ? 0.5 : 0.68;
    for (const rx of rackRows) {
      for (let b = 0; b < nBays; b++) {
        const z = RACK_Z0 - b * BAY - BAY / 2;
        for (const lv of LEVELS) {
          if (Math.random() > fill) continue;
          const y = lv + 0.18;
          d.position.set(rx, y, z);
          d.scale.set(1, 1, 1);
          d.rotation.set(0, 0, 0);
          d.updateMatrix();
          pallets.setMatrixAt(li++, d.matrix);
          const n = 1 + Math.floor(Math.random() * 2);
          for (let k = 0; k < n; k++) {
            d.position.set(rx + (k ? 0.4 : -0.35) + rand(-0.05, 0.05), y + 0.45, z + rand(-0.15, 0.15));
            d.scale.set(rand(0.6, 0.8), rand(0.6, 0.85), rand(0.7, 0.95));
            d.updateMatrix();
            cartons.setMatrixAt(ci, d.matrix);
            cc.setHex(pick(shades)).multiplyScalar(rand(0.85, 1.15));
            cartons.setColorAt(ci++, cc);
          }
        }
      }
    }
    pallets.count = li;
    cartons.count = ci;
    if (cartons.instanceColor) cartons.instanceColor.needsUpdate = true;
    scene.add(pallets, cartons);
  }

  /* ================= FORKLIFTS ================= */
  const forklifts = [];
  function buildForklift() {
    const g = new THREE.Group();
    const body = mat(C.orange, { roughness: 0.4, metalness: 0.35 });
    box(1.1, 0.75, 1.7, body, 0, 0.75, -0.1, g); // chassis
    box(0.95, 0.5, 0.8, mat(C.steelDark), 0, 1.35, -0.35, g); // seat block
    // overhead guard
    for (const [gx, gz] of [[-0.45, 0.3], [0.45, 0.3], [-0.45, -0.75], [0.45, -0.75]])
      box(0.07, 1.1, 0.07, mat(C.steelDark), gx, 1.9, gz, g);
    box(1.0, 0.06, 1.15, mat(C.steelDark), 0, 2.48, -0.22, g);
    // mast
    box(0.09, 2.6, 0.09, mat(C.steel, { metalness: 0.7, roughness: 0.3 }), -0.32, 1.5, 0.78, g);
    box(0.09, 2.6, 0.09, mat(C.steel, { metalness: 0.7, roughness: 0.3 }), 0.32, 1.5, 0.78, g);
    // carriage + forks (animatable)
    const carriage = new THREE.Group();
    box(0.8, 0.35, 0.08, mat(C.steelDark), 0, 0, 0.82, carriage);
    box(0.16, 0.07, 1.05, mat(0x222a3c, { metalness: 0.6 }), -0.28, -0.18, 1.35, carriage);
    box(0.16, 0.07, 1.05, mat(0x222a3c, { metalness: 0.6 }), 0.28, -0.18, 1.35, carriage);
    carriage.position.y = 0.55;
    g.add(carriage);
    // wheels
    for (const [wx, wz] of [[-0.55, 0.55], [0.55, 0.55], [-0.55, -0.7], [0.55, -0.7]]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.24, 14), mat(0x0a0d13));
      w.rotation.z = Math.PI / 2;
      w.position.set(wx, 0.32, wz);
      g.add(w);
    }
    // beacon
    const beacon = box(0.12, 0.12, 0.12, new THREE.MeshBasicMaterial({ color: C.amber }), 0, 2.6, -0.22, g);
    blob(2.2, 3.2, 0, 0.3, g, 0.03);
    scene.add(g);
    return { g, carriage, beacon };
  }

  // Patrolling forklifts (one in the main aisle, one in a side corridor) + a stationary lifter
  {
    const f1 = buildForklift();
    forklifts.push({ ...f1, type: "patrol", x: -3.1, z0: 0, z1: -16, speed: 2.4, offset: 0, load: palletLoad(f1.carriage, 0, -0.12, 1.35, 1) });
    const f2 = buildForklift();
    forklifts.push({ ...f2, type: "patrol", x: 11, z0: -20, z1: 6, speed: 2.6, offset: 7, load: null });
    const f3 = buildForklift();
    f3.g.position.set(5.4, 0, -9);
    f3.g.rotation.y = Math.PI / 2; // facing +x toward rack row 8.6
    forklifts.push({ ...f3, type: "lifter", load: palletLoad(f3.carriage, 0, -0.12, 1.35, 2) });
  }

  /* ================= TRACKING STATION ================= */
  const SCAN_Z = -37;
  // Short conveyor along z
  function conveyor(parent, len, x, y, z, alongX = false) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    if (alongX) g.rotation.y = Math.PI / 2;
    box(1.6, 0.12, len, mat(C.belt, { roughness: 0.35, metalness: 0.4 }), 0, y, 0, g);
    box(0.12, 0.3, len, mat(C.steel), -0.85, y, 0, g);
    box(0.12, 0.3, len, mat(C.steel), 0.85, y, 0, g);
    for (let lz = -len / 2 + 0.6; lz < len / 2; lz += 2.2) {
      box(0.1, y - 0.1, 0.1, mat(C.steelDark), -0.7, (y - 0.1) / 2, lz, g);
      box(0.1, y - 0.1, 0.1, mat(C.steelDark), 0.7, (y - 0.1) / 2, lz, g);
    }
    parent.add(g);
    blob(2.6, alongX ? 2.6 : len + 1, x, z, parent);
    return g;
  }
  conveyor(scene, 10, 0, 1.1, SCAN_Z);

  // Scan gate arch
  const gateMat = mat(C.steelDark, { metalness: 0.6, roughness: 0.3 });
  box(0.25, 3.4, 0.25, gateMat, -1.35, 1.7, SCAN_Z);
  box(0.25, 3.4, 0.25, gateMat, 1.35, 1.7, SCAN_Z);
  box(3.0, 0.25, 0.3, gateMat, 0, 3.4, SCAN_Z);
  box(2.6, 0.08, 0.12, new THREE.MeshBasicMaterial({ color: 0x7aa7ff }), 0, 3.28, SCAN_Z);

  // Laser sheet
  const laser = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 1.9),
    new THREE.MeshBasicMaterial({
      color: 0xff9330,
      transparent: true,
      opacity: 0.3,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  laser.position.set(0, 2.2, SCAN_Z);
  scene.add(laser);

  // Box riding the scan conveyor, with barcode label
  const barcodeTex = canvasTexture(256, 160, (g, w, h) => {
    g.fillStyle = "#f4efe6";
    g.fillRect(0, 0, w, h);
    let x = 18;
    while (x < w - 18) {
      const bw = 2 + Math.floor(Math.random() * 6);
      g.fillStyle = "#141414";
      g.fillRect(x, 16, bw, 86);
      x += bw + 2 + Math.floor(Math.random() * 5);
    }
    g.fillStyle = "#141414";
    g.font = "700 26px monospace";
    g.textAlign = "center";
    g.fillText("GSC-4180-2247", w / 2, 138);
  });
  const scanBox = new THREE.Group();
  box(0.9, 0.75, 0.8, matCardboard[0], 0, 0.38, 0, scanBox);
  const label = new THREE.Mesh(
    new THREE.PlaneGeometry(0.55, 0.34),
    new THREE.MeshBasicMaterial({ map: barcodeTex })
  );
  label.position.set(-0.46, 0.42, 0);
  label.rotation.y = -Math.PI / 2;
  scanBox.add(label);
  scanBox.position.set(0, 1.16, SCAN_Z + 4);
  scene.add(scanBox);

  /* ---------- Holographic data panels ---------- */
  function holoPanel(tex, w, h, x, y, z, lookFrom) {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false })
    );
    m.position.set(x, y, z);
    m.lookAt(lookFrom);
    scene.add(m);
    return m;
  }
  const holoBG = (g, w, h) => {
    g.fillStyle = "rgba(7,13,26,0.88)";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "rgba(122,167,255,0.8)";
    g.lineWidth = 3;
    g.strokeRect(4, 4, w - 8, h - 8);
    g.fillStyle = "rgba(122,167,255,0.16)";
    g.fillRect(4, 4, w - 8, 44);
  };
  const scanCamPos = new THREE.Vector3(-7, 4.5, -28);

  const panelScan = holoPanel(
    canvasTexture(512, 320, (g, w, h) => {
      holoBG(g, w, h);
      g.fillStyle = "#bcd2ff";
      g.font = "700 26px monospace";
      g.fillText("INBOUND SCAN — LIVE", 22, 34);
      // barcode
      let x = 30;
      while (x < 300) {
        const bw = 2 + Math.floor(Math.random() * 6);
        g.fillStyle = "#e8f0ff";
        g.fillRect(x, 70, bw, 90);
        x += bw + 2 + Math.floor(Math.random() * 5);
      }
      g.font = "600 24px monospace";
      g.fillStyle = "#e8f0ff";
      g.fillText("SKU GSC-4180-2247", 30, 196);
      g.fillText("LOT 26-118  ·  QTY 48", 30, 228);
      g.fillStyle = "#5ad18a";
      g.font = "800 30px monospace";
      g.fillText("✓ RECEIVED 09:42", 30, 280);
      g.fillStyle = "rgba(90,209,138,0.2)";
      g.fillRect(330, 60, 156, 110);
      g.strokeStyle = "#5ad18a";
      g.strokeRect(330, 60, 156, 110);
      g.fillStyle = "#5ad18a";
      g.font = "800 60px monospace";
      g.fillText("OK", 378, 132);
    }),
    3.4, 2.15, -3.6, 5.2, SCAN_Z - 1.5, scanCamPos
  );

  const panelChart = holoPanel(
    canvasTexture(512, 320, (g, w, h) => {
      holoBG(g, w, h);
      g.fillStyle = "#bcd2ff";
      g.font = "700 26px monospace";
      g.fillText("PERFORMANCE — Q2", 22, 34);
      // bars
      const vals = [0.62, 0.74, 0.68, 0.83, 0.9, 0.97];
      vals.forEach((v, i) => {
        g.fillStyle = i === vals.length - 1 ? "#f57c00" : "rgba(122,167,255,0.75)";
        const bh = v * 150;
        g.fillRect(40 + i * 55, 230 - bh, 34, bh);
      });
      g.strokeStyle = "rgba(232,240,255,0.4)";
      g.beginPath();
      g.moveTo(30, 230);
      g.lineTo(390, 230);
      g.stroke();
      g.fillStyle = "#ffe6c4";
      g.font = "800 40px monospace";
      g.fillText("99.8%", 360, 90);
      g.font = "600 20px monospace";
      g.fillStyle = "#bcd2ff";
      g.fillText("ON-TIME", 362, 116);
      g.fillText("ORDERS SHIPPED ▲", 40, 268);
    }),
    3.2, 2.0, 4.4, 5.6, SCAN_Z - 0.5, scanCamPos
  );

  const panelOrders = holoPanel(
    canvasTexture(512, 300, (g, w, h) => {
      holoBG(g, w, h);
      g.fillStyle = "#bcd2ff";
      g.font = "700 26px monospace";
      g.fillText("ORDER FEED", 22, 34);
      const rows = [
        ["#88214", "PICKED", "#7aa7ff"],
        ["#88215", "PACKED", "#ffb25e"],
        ["#88216", "SHIPPED", "#5ad18a"],
        ["#88217", "SHIPPED", "#5ad18a"],
        ["#88218", "PICKED", "#7aa7ff"],
      ];
      g.font = "600 24px monospace";
      rows.forEach((r, i) => {
        const y = 86 + i * 42;
        g.fillStyle = "#e8f0ff";
        g.fillText(r[0], 30, y);
        g.fillStyle = r[2];
        g.fillText(r[1], 200, y);
        g.fillStyle = "rgba(232,240,255,0.35)";
        g.fillRect(360, y - 16, 120, 8);
      });
    }),
    2.9, 1.75, 0.4, 7.3, SCAN_Z - 3, scanCamPos
  );

  const holoPanels = [panelScan, panelChart, panelOrders];

  /* ================= KITTING LINE ================= */
  const KIT_Z = -56;
  conveyor(scene, 26, 0, 1.1, KIT_Z, true); // along x

  // Boxes flowing down the line
  const lineBoxes = [];
  for (let i = 0; i < 8; i++) {
    const b = box(rand(0.55, 0.8), rand(0.45, 0.6), rand(0.5, 0.7), pick(matCardboard), 0, 0, 0);
    lineBoxes.push({ m: b, off: i * 3.4 });
  }

  // Pack station: frame + tape flash
  const packFrame = new THREE.Group();
  box(0.18, 2.6, 0.18, gateMat, -1.2, 1.3, 0, packFrame);
  box(0.18, 2.6, 0.18, gateMat, 1.2, 1.3, 0, packFrame);
  box(2.6, 0.2, 0.4, gateMat, 0, 2.6, 0, packFrame);
  const taper = box(1.2, 0.12, 0.3, new THREE.MeshBasicMaterial({ color: C.amber }), 0, 2.1, 0, packFrame);
  packFrame.position.set(-2, 0, KIT_Z);
  packFrame.rotation.y = Math.PI / 2;
  scene.add(packFrame);

  // Finished goods: shrink-wrapped pallet + stacks
  {
    const wrapped = palletLoad(scene, -6.5, 0, KIT_Z - 3.4, 3);
    const wrap = new THREE.Mesh(
      new THREE.BoxGeometry(1.75, 1.9, 1.45),
      new THREE.MeshStandardMaterial({
        color: 0xdce6f5, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.32,
      })
    );
    wrap.position.set(0, 1.15, 0);
    wrapped.add(wrap);
    palletLoad(scene, -6.5, 0, KIT_Z - 5.6, 2);
    palletLoad(scene, 7.5, 0, KIT_Z + 3.2, 2);
    palletLoad(scene, -10.5, 0, KIT_Z - 2.2, 2);
    palletLoad(scene, -9, 0, KIT_Z + 3.6, 1);
    // loose cartons around the pack station
    for (let i = 0; i < 5; i++) {
      box(rand(0.5, 0.7), rand(0.4, 0.55), rand(0.5, 0.62), pick(matCardboard),
        -3.2 + rand(-0.8, 0.8), 0.28, KIT_Z + 2.2 + rand(-0.6, 0.6));
    }
    blob(6, 7, -6.5, KIT_Z - 4.5);
  }

  /* ================= OUTBOUND ================= */
  const OUT_Z = -86;
  // Outbound wall with door openings at x=-12, 0, 12 (w 6, h 6)
  {
    const segs = [
      { x: -21, w: 12 }, // -27..-15
      { x: -6, w: 6 }, // -9..-3
      { x: 6, w: 6 }, // 3..9
      { x: 21, w: 12 }, // 15..27
    ];
    for (const s of segs) box(s.w, 14, 0.8, wallMat, s.x, 7, OUT_Z);
    const dockGreen = new THREE.MeshBasicMaterial({ color: 0x4fdc82 });
    for (const dx of [-12, 0, 12]) {
      box(6, 8, 0.8, wallMat, dx, 10, OUT_Z); // lintel above 6h door
      // full illuminated door frame
      const top = new THREE.Mesh(new THREE.PlaneGeometry(6.3, 0.18), trim);
      top.position.set(dx, 6.1, OUT_Z + 0.42);
      scene.add(top);
      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 6.2), trim);
        post.position.set(dx + side * 3.07, 3.05, OUT_Z + 0.42);
        scene.add(post);
      }
      // dock-ready status light
      box(0.2, 0.2, 0.12, dockGreen, dx + 3.5, 4.6, OUT_Z + 0.48);
    }
    // closed roll-up doors at ±12
    const doorMat = mat(0x232d42, { metalness: 0.5, roughness: 0.4 });
    for (const dx of [-12, 12]) box(5.6, 5.8, 0.18, doorMat, dx, 3, OUT_Z + 0.1);
    // yard light beyond the doors so departures read
    warm(0, 7, OUT_Z - 8, 32, 34);
    warm(13, 6, OUT_Z - 7, 22, 26);
  }

  // Loading conveyor running out the center door into a docked trailer
  conveyor(scene, 14, 0, 1.1, OUT_Z + 3.5);
  const outTrailer = new THREE.Group();
  box(2.5, 3.0, 9, mat(C.trailer, { roughness: 0.45, metalness: 0.3 }), 0, 2.35, 0, outTrailer);
  box(2.52, 0.5, 9, mat(C.navy), 0, 1.1, 0, outTrailer);
  outTrailer.position.set(0, 0, OUT_Z - 5.2);
  scene.add(outTrailer);

  // Boxes sliding out through the door into the trailer
  const outBoxes = [];
  for (let i = 0; i < 6; i++) {
    const b = box(rand(0.55, 0.75), rand(0.45, 0.6), rand(0.5, 0.65), pick(matCardboard), 0, 0, 0);
    outBoxes.push({ m: b, off: i * 2.3 });
  }

  // Departing truck (scroll-driven) leaving from the right-hand door
  const outTruck = buildTruck({ cabColor: C.navyLight, withTrailer: true });
  outTruck.rotation.y = Math.PI; // facing -z (away)
  outTruck.position.set(12, 0, OUT_Z - 8);
  // rear marker lights so the departure reads in the dark
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xff5340 });
  box(0.34, 0.12, 0.07, tailMat, -0.95, 1.02, -4.7, outTruck);
  box(0.34, 0.12, 0.07, tailMat, 0.95, 1.02, -4.7, outTruck);
  scene.add(outTruck);

  // Staged outbound pallets
  palletLoad(scene, -6, 0, OUT_Z + 6, 2);
  palletLoad(scene, -8, 0, OUT_Z + 7.5, 3);
  palletLoad(scene, 6.5, 0, OUT_Z + 8, 2);
  blob(7, 6, -7, OUT_Z + 6.6);

  /* ================= DUST ================= */
  const particleCount = isMobile ? 320 : 700;
  const pGeo = new THREE.BufferGeometry();
  const pPos = new Float32Array(particleCount * 3);
  for (let i = 0; i < particleCount; i++) {
    pPos[i * 3] = rand(-30, 30);
    pPos[i * 3 + 1] = rand(0, 16);
    pPos[i * 3 + 2] = rand(-95, 65);
  }
  pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
  const particles = new THREE.Points(
    pGeo,
    new THREE.PointsMaterial({
      color: 0xffcf9e,
      size: 0.1,
      transparent: true,
      opacity: 0.4,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    })
  );
  scene.add(particles);

  /* ================= CAMERA FLIGHT ================= */
  // 8 keyframes — one per page section
  const posCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(15, 6.5, 63), // hero: yard, watching the truck arrive
      new THREE.Vector3(5, 4.2, 11), // receiving: inside, looking back at the dock
      new THREE.Vector3(1.2, 3.6, 5), // put-away: center aisle
      new THREE.Vector3(-7, 4.5, -28), // tracking: beside the scan gate
      new THREE.Vector3(8, 5, -47), // kitting: over the line
      new THREE.Vector3(-7, 4.6, -70), // outbound: watching the docks
      new THREE.Vector3(18, 22, -52), // scale: dollhouse aerial over the floor
      new THREE.Vector3(20, 13, -106), // contact: wide settle outside the out-gates
    ],
    false,
    "catmullrom",
    0.32
  );

  const lookCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(-6, 4.8, 34), // facade + inbound truck
      new THREE.Vector3(-9, 2.5, 22), // unloading crew at the dock mouth
      new THREE.Vector3(0, 4.5, -20), // down the aisle
      new THREE.Vector3(0.5, 3.2, -37.5), // scan gate
      new THREE.Vector3(-3, 2, -57.5), // pack station
      new THREE.Vector3(2, 4, -86), // out the docks
      new THREE.Vector3(-6, 0, -68), // floor overview
      new THREE.Vector3(0, 4.5, -84), // final gaze back at the operation
    ],
    false,
    "catmullrom",
    0.32
  );

  /* ================= SCROLL / POINTER ================= */
  let scrollP = 0, smoothP = 0;
  let mouseX = 0, mouseY = 0, smX = 0, smY = 0;

  function readScroll() {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    scrollP = max > 0 ? clamp01(window.scrollY / max) : 0;
  }
  window.addEventListener("scroll", readScroll, { passive: true });
  readScroll();

  window.addEventListener("pointermove", (e) => {
    mouseX = (e.clientX / window.innerWidth) * 2 - 1;
    mouseY = (e.clientY / window.innerHeight) * 2 - 1;
  });

  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  /* ================= RENDER LOOP ================= */
  function bandFade(p, a, b, edge, floor) {
    let v = 1;
    if (p < a) v = Math.max(0, 1 - (a - p) / edge);
    else if (p > b) v = Math.max(0, 1 - (p - b) / edge);
    return floor + (1 - floor) * v;
  }

  const camPos = new THREE.Vector3();
  const camLook = new THREE.Vector3();
  const clock = new THREE.Clock();
  const easeInOut = (u) => u * u * (3 - 2 * u);

  function render() {
    const dt = Math.min(clock.getDelta(), 0.1);
    const t = clock.getElapsedTime();

    const kCam = 1 - Math.exp(-3.4 * dt);
    const kPtr = 1 - Math.exp(-2.4 * dt);
    smoothP += (scrollP - smoothP) * kCam;
    smX += (mouseX - smX) * kPtr;
    smY += (mouseY - smY) * kPtr;

    posCurve.getPoint(smoothP, camPos);
    lookCurve.getPoint(smoothP, camLook);
    camera.position.set(camPos.x + smX * 1.3, camPos.y - smY * 0.8, camPos.z);
    camera.lookAt(camLook);

    /* --- Chapter choreography --- */

    // Hero truck rolls across the yard and stops short of the docks
    const tin = easeInOut(band(smoothP, 0.0, 0.13));
    heroTruck.position.x = -24 + tin * 26; // -24 → 2
    heroTruck.position.z = 46 - tin * 4;
    heroHeadlight.intensity = 24 + Math.sin(t * 30) * 2;

    // Workers walk their routes (ping-pong, carton visible on the way out)
    for (const w of workers) {
      if (w.speed === 0) {
        // stationary packer: lean/lift bob
        w.g.position.copy(w.a);
        w.g.position.y = Math.abs(Math.sin(t * 2 + w.phase)) * 0.05;
        w.g.rotation.y = Math.sin(t * 1.2 + w.phase) * 0.3;
        continue;
      }
      const u = (t * w.speed * 0.5 + w.phase) % 2;
      const forward = u < 1;
      const k = easeInOut(forward ? u : 2 - u);
      w.g.position.lerpVectors(w.a, w.b, k);
      w.g.position.y = Math.abs(Math.sin(t * 6 + w.phase)) * 0.045;
      if (w.carry) w.carry.visible = forward;
      const dir = forward ? 1 : -1;
      const ang = Math.atan2((w.b.x - w.a.x) * dir, (w.b.z - w.a.z) * dir);
      w.g.rotation.y += (ang - w.g.rotation.y) * Math.min(1, dt * 6);
    }

    // Forklifts
    for (const f of forklifts) {
      f.beacon.material.color.setHex(Math.sin(t * 8) > 0 ? 0xffb25e : 0x7a4400);
      if (f.type === "patrol") {
        const span = Math.abs(f.z1 - f.z0);
        const u = ((t * f.speed + f.offset) / span) % 2;
        const fwd = u < 1;
        const k = fwd ? u : 2 - u;
        const z = f.z0 + (f.z1 - f.z0) * k;
        f.g.position.set(f.x, 0, z);
        const targetYaw = (f.z1 < f.z0 ? 1 : -1) * (fwd ? Math.PI : 0);
        f.g.rotation.y += (targetYaw - f.g.rotation.y) * Math.min(1, dt * 3);
        f.carriage.position.y = 0.55;
      } else {
        // lifter: raise/lower a pallet at the rack face
        const cyc = (Math.sin(t * 0.7) + 1) / 2;
        f.carriage.position.y = 0.4 + easeInOut(cyc) * 3.6;
      }
    }

    // Scan station: box rides the belt, laser pulses when box is under the gate
    const su = (t * 0.5) % 1;
    scanBox.position.z = SCAN_Z + 4.4 - su * 8.8;
    const nearGate = Math.max(0, 1 - Math.abs(scanBox.position.z - SCAN_Z) / 1.1);
    laser.material.opacity = 0.08 + nearGate * (0.4 + 0.25 * Math.abs(Math.sin(t * 14)));
    scanLight.intensity = 30 + nearGate * 40;

    // Holo panels: bob + fade to the tracking chapter
    const holoVis = bandFade(smoothP, 0.36, 0.52, 0.08, 0.0);
    holoPanels.forEach((p, i) => {
      p.material.opacity = 0.95 * holoVis;
      p.position.y += Math.sin(t * 1.4 + i * 2.1) * 0.0012;
      p.visible = holoVis > 0.01;
    });

    // Kitting line: boxes flow along x, pause-free loop; tape head flashes
    for (const lb of lineBoxes) {
      const lu = ((t * 1.1 + lb.off) % 24) - 12;
      lb.m.position.set(lu, 1.16 + lb.m.scale.y / 2, KIT_Z);
      lb.m.visible = true;
    }
    taper.material.color.setHex(Math.sin(t * 5) > 0.4 ? 0xffd9a0 : 0xb56a10);

    // Outbound: boxes ride out through the door into the trailer
    for (const ob of outBoxes) {
      const ou = ((t * 1.3 + ob.off) % 14);
      ob.m.position.set(0, 1.16 + ob.m.scale.y / 2, OUT_Z + 10 - ou);
      ob.m.visible = ou < 12.5;
    }

    // Departing truck pulls away during the outbound chapter
    const tout = easeInOut(band(smoothP, 0.66, 0.8));
    outTruck.position.z = OUT_Z - 8 - tout * 30;

    // Finale: thin out ceiling fixtures and light cones so the aerial reads
    fixMat.opacity = bandFade(smoothP, 0, 0.76, 0.06, 0.25);
    const coneVis = bandFade(smoothP, 0, 0.78, 0.06, 0);
    for (const cn of cones) cn.material.opacity = cn.userData.baseOpacity * coneVis;

    // Dust drift
    const arr = particles.geometry.attributes.position.array;
    for (let i = 0; i < particleCount; i++) {
      arr[i * 3 + 1] += 0.35 * dt;
      if (arr[i * 3 + 1] > 16) arr[i * 3 + 1] = 0;
    }
    particles.geometry.attributes.position.needsUpdate = true;

    lotLight.intensity = 36 + Math.sin(t * 0.8) * 4;

    renderer.render(scene, camera);
  }

  if (prefersReducedMotion) {
    render();
    window.addEventListener(
      "scroll",
      () => {
        smoothP = scrollP;
        render();
      },
      { passive: true }
    );
  } else {
    renderer.setAnimationLoop(render);
  }
}

/* ----------------------------------
   Page interactions (independent of WebGL)
   ---------------------------------- */

/* Header background on scroll */
const header = document.getElementById("siteHeader");
function headerState() {
  header.classList.toggle("scrolled", window.scrollY > 40);
}
window.addEventListener("scroll", headerState, { passive: true });
headerState();

/* Section reveal + active dot */
const dots = {};
document.querySelectorAll(".dots a").forEach((a) => (dots[a.dataset.dot] = a));

const sections = document.querySelectorAll("[data-section]");
const revealObs = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.querySelectorAll(".reveal").forEach((el) => el.classList.add("in"));
      }
    }
  },
  { threshold: 0.25 }
);

const dotObs = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        const key = entry.target.dataset.section;
        Object.values(dots).forEach((d) => d.classList.remove("active"));
        if (dots[key]) dots[key].classList.add("active");
      }
    }
  },
  { threshold: 0.5 }
);

sections.forEach((s) => {
  revealObs.observe(s);
  dotObs.observe(s);
});

/* Animated counters */
function animateCount(el) {
  const target = parseFloat(el.dataset.target);
  const decimals = parseInt(el.dataset.decimals || "0", 10);
  const suffix = el.dataset.suffix || "";
  const dur = 1800;
  const start = performance.now();

  function fmt(v) {
    return v.toLocaleString("en-US", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
  }

  if (prefersReducedMotion) {
    el.textContent = fmt(target) + suffix;
    return;
  }

  function tick(now) {
    const p = Math.min(1, (now - start) / dur);
    const eased = 1 - Math.pow(1 - p, 3);
    el.textContent = fmt(target * eased) + suffix;
    if (p < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

const countObs = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        animateCount(entry.target);
        countObs.unobserve(entry.target);
      }
    }
  },
  { threshold: 0.6 }
);
document.querySelectorAll(".count").forEach((el) => countObs.observe(el));

/* Contact form -> existing /send-email endpoint */
const contactForm = document.getElementById("contactForm");
if (contactForm) {
  contactForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const status = document.getElementById("contactStatus");
    const name = document.getElementById("contactName").value.trim();
    const email = document.getElementById("contactEmail").value.trim();
    const message = document.getElementById("contactMessage").value.trim();

    if (!name || !email || !message) {
      status.innerHTML = `<p class="err">Please fill in all fields.</p>`;
      return;
    }

    status.innerHTML = `<p>Sending&hellip;</p>`;
    try {
      const response = await fetch("/send-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, message }),
      });
      const result = await response.json();
      if (response.ok) {
        status.innerHTML = `<p class="ok">${result.message}</p>`;
        contactForm.reset();
      } else {
        status.innerHTML = `<p class="err">Error: ${result.error}</p>`;
      }
    } catch (err) {
      console.error("Contact form error:", err);
      status.innerHTML = `<p class="err">An unexpected error occurred. Please try again.</p>`;
    }
  });
}
