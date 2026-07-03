/* ==================================
   public/js/experience.js
   Scroll-driven 3D warehouse world + page interactions
   ================================== */

import * as THREE from "./vendor/three.module.min.js";

const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ----------------------------------
   Palette
   ---------------------------------- */
const COLORS = {
  bg: 0x060a13,
  navy: 0x1b2a49,
  navyLight: 0x2c4270,
  slate: 0x3a4a6b,
  gray: 0x7e7e7e,
  orange: 0xf57c00,
  orangeSoft: 0xffab5e,
  white: 0xe9edf6,
};

/* ----------------------------------
   Renderer / scene setup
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
  renderer.setClearColor(COLORS.bg);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(COLORS.bg, 0.016);

  const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 300);
  camera.position.set(0, 3.2, 26);

  /* ---------- Lights ---------- */
  scene.add(new THREE.HemisphereLight(0x33507e, 0x0a0e1a, 1.1));

  const dir = new THREE.DirectionalLight(0xdfe8ff, 0.85);
  dir.position.set(14, 26, 12);
  scene.add(dir);

  const glow = new THREE.PointLight(COLORS.orange, 60, 55, 1.8);
  glow.position.set(0, 6, 10);
  scene.add(glow);

  const glow2 = new THREE.PointLight(COLORS.orange, 45, 60, 1.8);
  glow2.position.set(0, 8, -58);
  scene.add(glow2);

  /* ---------- Grid floor ---------- */
  const grid = new THREE.GridHelper(360, 90, COLORS.navyLight, 0x131d33);
  grid.material.fog = true;
  grid.material.transparent = true;
  grid.material.opacity = 0.55;
  scene.add(grid);

  /* ---------- Warehouse container field (instanced) ---------- */
  const BOX = 2.2;
  const boxGeo = new THREE.BoxGeometry(BOX, BOX, BOX);
  const boxMat = new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0.25 });

  // Build stacks along aisles either side of a clear central corridor
  const lanes = [5.5, 9.2, 13.0, 16.8, 20.6];
  const positions = [];
  for (const lane of lanes) {
    for (let z = 22; z > -92; z -= BOX + 1.4) {
      for (const side of [-1, 1]) {
        if (Math.random() < 0.22) continue; // gaps keep it organic
        const stack = 1 + Math.floor(Math.random() * 3);
        for (let level = 0; level < stack; level++) {
          positions.push({
            x: side * lane + (Math.random() - 0.5) * 0.25,
            y: BOX / 2 + level * (BOX + 0.06),
            z: z + (Math.random() - 0.5) * 0.3,
          });
        }
      }
    }
  }

  const maxInstances = isMobile ? 420 : positions.length;
  const count = Math.min(positions.length, maxInstances);
  const containers = new THREE.InstancedMesh(boxGeo, boxMat, count);

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const palette = [COLORS.navy, COLORS.navy, COLORS.navyLight, COLORS.slate, COLORS.gray, COLORS.orange];

  for (let i = 0; i < count; i++) {
    const p = positions[i];
    dummy.position.set(p.x, p.y, p.z);
    dummy.rotation.y = (Math.random() - 0.5) * 0.04;
    dummy.updateMatrix();
    containers.setMatrixAt(i, dummy.matrix);
    // Orange is rare so it reads as an accent, not noise
    const pick = palette[Math.floor(Math.random() * palette.length)];
    color.setHex(pick === COLORS.orange && Math.random() < 0.6 ? COLORS.navy : pick);
    color.multiplyScalar(0.75 + Math.random() * 0.5);
    containers.setColorAt(i, color);
  }
  containers.instanceMatrix.needsUpdate = true;
  if (containers.instanceColor) containers.instanceColor.needsUpdate = true;
  scene.add(containers);

  /* ---------- Hero centerpiece: holographic container ---------- */
  const heroGroup = new THREE.Group();
  heroGroup.position.set(0, 4.2, 10);

  const holoCore = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 3.4, 3.4),
    new THREE.MeshStandardMaterial({
      color: COLORS.navy,
      roughness: 0.3,
      metalness: 0.6,
      transparent: true,
      opacity: 0.85,
      emissive: COLORS.navy,
      emissiveIntensity: 0.35,
    })
  );
  heroGroup.add(holoCore);

  const holoWire = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(4.4, 4.4, 4.4)),
    new THREE.LineBasicMaterial({ color: COLORS.orange, transparent: true, opacity: 0.9 })
  );
  heroGroup.add(holoWire);

  const holoWireOuter = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(5.6, 5.6, 5.6)),
    new THREE.LineBasicMaterial({ color: COLORS.orangeSoft, transparent: true, opacity: 0.28 })
  );
  heroGroup.add(holoWireOuter);

  const ringGeo = new THREE.RingGeometry(3.6, 3.75, 64);
  const ring = new THREE.Mesh(
    ringGeo,
    new THREE.MeshBasicMaterial({
      color: COLORS.orange,
      transparent: true,
      opacity: 0.5,
      side: THREE.DoubleSide,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = -4.0;
  heroGroup.add(ring);
  scene.add(heroGroup);

  // A few satellite cubes orbiting the centerpiece
  const satellites = [];
  for (let i = 0; i < 6; i++) {
    const s = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.55, 0.55),
      new THREE.MeshStandardMaterial({
        color: i % 2 ? COLORS.orange : COLORS.white,
        emissive: i % 2 ? COLORS.orange : COLORS.navyLight,
        emissiveIntensity: 0.6,
        roughness: 0.4,
      })
    );
    s.userData = {
      radius: 4.6 + Math.random() * 2.2,
      speed: 0.25 + Math.random() * 0.3,
      phase: (i / 6) * Math.PI * 2,
      yAmp: 1.2 + Math.random() * 1.4,
    };
    heroGroup.add(s);
    satellites.push(s);
  }

  /* ---------- Dust particles ---------- */
  const particleCount = isMobile ? 350 : 750;
  const pGeo = new THREE.BufferGeometry();
  const pPos = new Float32Array(particleCount * 3);
  for (let i = 0; i < particleCount; i++) {
    pPos[i * 3] = (Math.random() - 0.5) * 120;
    pPos[i * 3 + 1] = Math.random() * 30;
    pPos[i * 3 + 2] = 30 - Math.random() * 140;
  }
  pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
  const particles = new THREE.Points(
    pGeo,
    new THREE.PointsMaterial({
      color: COLORS.orangeSoft,
      size: 0.14,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    })
  );
  scene.add(particles);

  /* ---------- Network beacons (facility locations) ---------- */
  const beaconDefs = [
    { x: -11, z: -56, label: "Hampton Roads, VA" },
    { x: 4, z: -72, label: "Lenoir County, NC" },
    { x: 15, z: -50, label: "Pitt County, NC" },
  ];

  const networkGroup = new THREE.Group();
  const beaconPts = [];
  const labelMats = [];
  const pillarMats = [];

  for (const b of beaconDefs) {
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.42, 16, 12, 1, true),
      new THREE.MeshBasicMaterial({
        color: COLORS.orange,
        transparent: true,
        opacity: 0.35,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    pillar.position.set(b.x, 8, b.z);
    networkGroup.add(pillar);
    pillarMats.push(pillar.material);

    const base = new THREE.Mesh(
      new THREE.SphereGeometry(0.55, 16, 16),
      new THREE.MeshBasicMaterial({ color: COLORS.orangeSoft })
    );
    base.position.set(b.x, 0.55, b.z);
    networkGroup.add(base);

    const haloGeo = new THREE.RingGeometry(1.2, 1.45, 48);
    const halo = new THREE.Mesh(
      haloGeo,
      new THREE.MeshBasicMaterial({
        color: COLORS.orange,
        transparent: true,
        opacity: 0.6,
        side: THREE.DoubleSide,
      })
    );
    halo.rotation.x = -Math.PI / 2;
    halo.position.set(b.x, 0.06, b.z);
    halo.userData.pulse = Math.random() * Math.PI * 2;
    networkGroup.add(halo);

    const sprite = makeTextSprite(b.label);
    sprite.position.set(b.x, 17.6, b.z);
    networkGroup.add(sprite);
    labelMats.push(sprite.material);

    beaconPts.push(new THREE.Vector3(b.x, 0.55, b.z));
  }

  // Freight routes: glowing dashed arcs connecting the facilities and running out to the corridor
  const routeMats = [];
  const routePairs = [
    [beaconPts[0], beaconPts[1]],
    [beaconPts[1], beaconPts[2]],
    [beaconPts[2], beaconPts[0]],
    [beaconPts[0], new THREE.Vector3(0, 0.5, 24)],
  ];
  for (const [a, b] of routePairs) {
    const mid = a.clone().add(b).multiplyScalar(0.5);
    mid.y = a.distanceTo(b) * 0.22 + 2;
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    const geo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(60));
    const mat = new THREE.LineDashedMaterial({
      color: COLORS.orangeSoft,
      transparent: true,
      opacity: 0.75,
      dashSize: 0.9,
      gapSize: 0.55,
    });
    const line = new THREE.Line(geo, mat);
    line.computeLineDistances();
    networkGroup.add(line);
    routeMats.push(mat);
  }
  scene.add(networkGroup);

  function makeTextSprite(text) {
    const cv = document.createElement("canvas");
    const ctx = cv.getContext("2d");
    const fontSize = 44;
    ctx.font = `700 ${fontSize}px Inter, Arial, sans-serif`;
    const w = Math.ceil(ctx.measureText(text).width) + 48;
    cv.width = w;
    cv.height = 88;
    ctx.font = `700 ${fontSize}px Inter, Arial, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.shadowColor = "rgba(245,124,0,0.9)";
    ctx.shadowBlur = 16;
    ctx.fillStyle = "#ffffff";
    ctx.fillText(text, w / 2, 44);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false })
    );
    const scale = 0.035;
    sprite.scale.set(w * scale, 88 * scale, 1);
    return sprite;
  }

  /* ---------- Camera flight path ---------- */
  // One keyframe per page section; scroll progress sweeps the camera through them.
  const posCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(0, 3.4, 27), // hero: eye-level in the corridor
      new THREE.Vector3(0, 16, 17), // stats: rise above the field
      new THREE.Vector3(-14, 10.5, 4), // story: sweep above the stacks
      new THREE.Vector3(0, 5, -10), // services: fly down the aisle
      new THREE.Vector3(2, 30, -26), // network: high overview of the beacons
      new THREE.Vector3(18, 13, -40), // contact: settle beside the network
    ],
    false,
    "catmullrom",
    0.35
  );

  const lookCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(0, 4.2, 10), // hologram
      new THREE.Vector3(0, 2, -12),
      new THREE.Vector3(2, 3, -10),
      new THREE.Vector3(0, 4, -46),
      new THREE.Vector3(3, 1, -60),
      new THREE.Vector3(0, 6, -66),
    ],
    false,
    "catmullrom",
    0.35
  );

  /* ---------- Scroll + pointer state ---------- */
  let scrollP = 0;
  let smoothP = 0;
  let mouseX = 0;
  let mouseY = 0;
  let smX = 0;
  let smY = 0;

  function readScroll() {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    scrollP = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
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

  /* ---------- Render loop ---------- */
  // 1 inside [a,b], ramping down to `floor` over `edge` outside the band
  function bandFade(p, a, b, edge, floor) {
    let v = 1;
    if (p < a) v = Math.max(0, 1 - (a - p) / edge);
    else if (p > b) v = Math.max(0, 1 - (p - b) / edge);
    return floor + (1 - floor) * v;
  }

  const camPos = new THREE.Vector3();
  const camLook = new THREE.Vector3();
  const clock = new THREE.Clock();

  function render() {
    const dt = Math.min(clock.getDelta(), 0.1);
    const t = clock.getElapsedTime();

    // Exponential damping scaled by frame time, so the camera feels the
    // same at 20fps as at 144fps
    const kCam = 1 - Math.exp(-3.4 * dt);
    const kPtr = 1 - Math.exp(-2.4 * dt);
    smoothP += (scrollP - smoothP) * kCam;
    smX += (mouseX - smX) * kPtr;
    smY += (mouseY - smY) * kPtr;

    posCurve.getPoint(smoothP, camPos);
    lookCurve.getPoint(smoothP, camLook);

    camera.position.set(camPos.x + smX * 1.4, camPos.y - smY * 0.9, camPos.z);
    camera.lookAt(camLook);

    // Hero hologram: slow spin + bob
    heroGroup.rotation.y = t * 0.22;
    heroGroup.position.y = 4.2 + Math.sin(t * 0.8) * 0.25;
    holoWire.rotation.x = t * 0.14;
    holoWireOuter.rotation.z = -t * 0.1;
    ring.rotation.z = t * 0.3;

    for (const s of satellites) {
      const u = s.userData;
      const a = t * u.speed + u.phase;
      s.position.set(Math.cos(a) * u.radius, Math.sin(a * 1.4) * u.yAmp, Math.sin(a) * u.radius);
      s.rotation.x = a;
      s.rotation.y = a * 0.7;
    }

    // Location labels and light pillars belong to the network chapter:
    // full strength there, faded elsewhere so they never fight the copy
    const labelFade = bandFade(smoothP, 0.58, 0.87, 0.09, 0.05);
    for (const m of labelMats) m.opacity = labelFade;
    const pillarFade = bandFade(smoothP, 0.55, 0.9, 0.12, 0.3);
    for (const m of pillarMats) m.opacity = 0.35 * pillarFade;

    // Beacon halos pulse; routes flow
    networkGroup.traverse((o) => {
      if (o.userData.pulse !== undefined) {
        const k = 1 + Math.sin(t * 2 + o.userData.pulse) * 0.25;
        o.scale.set(k, k, 1);
        o.material.opacity = 0.35 + Math.sin(t * 2 + o.userData.pulse) * 0.2 + 0.2;
      }
    });
    for (const m of routeMats) m.dashOffset = -t * 1.6;

    // Dust drifts upward and recycles
    const arr = particles.geometry.attributes.position.array;
    for (let i = 0; i < particleCount; i++) {
      arr[i * 3 + 1] += 0.5 * dt;
      if (arr[i * 3 + 1] > 30) arr[i * 3 + 1] = 0;
    }
    particles.geometry.attributes.position.needsUpdate = true;

    glow.position.x = Math.sin(t * 0.4) * 4;

    renderer.render(scene, camera);
  }

  if (prefersReducedMotion) {
    // Static composition: render on scroll only, no continuous animation
    render();
    window.addEventListener("scroll", () => {
      smoothP = scrollP;
      render();
    }, { passive: true });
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
