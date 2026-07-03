/* Thimar Foods — ambient WebGL layer
   Floating chickpeas + brand leaves across the page, and a 3D product tub
   that assembles and rotates through the "Signature" section (scroll-driven). */
import * as THREE from "three";

const canvas = document.getElementById("gl");
const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
} catch (e) {
  canvas.style.display = "none";
  window.THIMAR_SCENE = { setSpotlight() {}, setScroll() {} };
  throw e;
}

renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 0, 10);

/* ---------- Lights (brand-tinted studio) ---------- */
scene.add(new THREE.HemisphereLight(0xffffff, 0x4d267d, 1.1));
const key = new THREE.DirectionalLight(0xfff4e0, 2.2);
key.position.set(4, 6, 6);
scene.add(key);
const greenFill = new THREE.PointLight(0x95c01f, 24, 30);
greenFill.position.set(-6, -3, 4);
scene.add(greenFill);
const purpleRim = new THREE.PointLight(0x7a4bbf, 30, 40);
purpleRim.position.set(6, 3, -4);
scene.add(purpleRim);

/* ---------- Ambient field: chickpeas, leaves, brand dots ---------- */
const field = new THREE.Group();
scene.add(field);

const chickpeaGeo = new THREE.SphereGeometry(1, 20, 16);
chickpeaGeo.scale(1, 0.9, 1.04); // slightly oblate, like a real chickpea
const chickpeaMats = [
  new THREE.MeshStandardMaterial({ color: 0xe9cf9a, roughness: 0.62, metalness: 0.02 }),
  new THREE.MeshStandardMaterial({ color: 0xdcbe82, roughness: 0.7, metalness: 0.02 }),
];
const dotMat = new THREE.MeshStandardMaterial({ color: 0x4d267d, roughness: 0.35 });

// leaf: bezier shape extruded a touch, brand green
const leafShape = new THREE.Shape();
leafShape.moveTo(0, 0);
leafShape.bezierCurveTo(0.55, 0.25, 0.85, 0.9, 0, 1.6);
leafShape.bezierCurveTo(-0.85, 0.9, -0.55, 0.25, 0, 0);
const leafGeo = new THREE.ExtrudeGeometry(leafShape, { depth: 0.06, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 14 });
leafGeo.center();
const leafMat = new THREE.MeshStandardMaterial({ color: 0x95c01f, roughness: 0.45, metalness: 0.05, side: THREE.DoubleSide });

const drifters = [];
const COUNT = window.innerWidth < 820 ? 18 : 34;
for (let i = 0; i < COUNT; i++) {
  const r = Math.random();
  let mesh, s;
  if (r < 0.55) { // chickpea
    mesh = new THREE.Mesh(chickpeaGeo, chickpeaMats[i % 2]);
    s = 0.07 + Math.random() * 0.13;
  } else if (r < 0.8) { // leaf
    mesh = new THREE.Mesh(leafGeo, leafMat);
    s = 0.1 + Math.random() * 0.16;
  } else { // purple logo dot
    mesh = new THREE.Mesh(chickpeaGeo, dotMat);
    s = 0.045 + Math.random() * 0.07;
  }
  mesh.scale.setScalar(s * 0.85);
  // keep the middle clear so copy stays readable
  const side = Math.random() < 0.5 ? -1 : 1;
  mesh.position.set(
    side * (3.0 + Math.random() * 4.4),
    (Math.random() - 0.5) * 9,
    -2.5 - Math.random() * 6
  );
  mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
  drifters.push({
    mesh,
    baseY: mesh.position.y,
    baseX: mesh.position.x,
    speed: 0.2 + Math.random() * 0.5,
    phase: Math.random() * Math.PI * 2,
    spin: (Math.random() - 0.5) * 0.6,
  });
  field.add(mesh);
}

/* ---------- Signature tub (green 250g tub, real label art on the lid) ---------- */
const tub = new THREE.Group();
const GREEN = 0x95c01f;
const sideMat = new THREE.MeshStandardMaterial({ color: GREEN, roughness: 0.32, metalness: 0.08 });
const side = new THREE.Mesh(new THREE.CylinderGeometry(1, 0.88, 0.62, 72, 1, true), sideMat);
tub.add(side);
const lip = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.055, 20, 72), sideMat);
lip.rotation.x = Math.PI / 2;
lip.position.y = 0.31;
tub.add(lip);
const base = new THREE.Mesh(new THREE.CircleGeometry(0.88, 72), new THREE.MeshStandardMaterial({ color: 0x6e8f14, roughness: 0.5 }));
base.rotation.x = Math.PI / 2;
base.position.y = -0.31;
tub.add(base);

const lidMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42 });
const lid = new THREE.Mesh(new THREE.CircleGeometry(0.985, 72), lidMat);
lid.rotation.x = -Math.PI / 2;
lid.position.y = 0.315;
tub.add(lid);
new THREE.TextureLoader().load("img/products/hummus-original.webp", (tex) => {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(0.8, 0.8); // crop the square shot to the tub itself
  tex.offset.set(0.1, 0.1);
  lidMat.map = tex;
  lidMat.needsUpdate = true;
});

// a few chickpeas orbiting the tub for the hero-product feel
const orbiters = [];
for (let i = 0; i < 7; i++) {
  const m = new THREE.Mesh(chickpeaGeo, chickpeaMats[i % 2]);
  m.scale.setScalar(0.08 + Math.random() * 0.05);
  tub.add(m);
  orbiters.push({ m, r: 1.5 + Math.random() * 0.7, a: (i / 7) * Math.PI * 2, v: 0.4 + Math.random() * 0.4, y: (Math.random() - 0.5) * 1.2 });
}

tub.visible = false;
scene.add(tub);

/* ---------- Scroll + spotlight state ---------- */
let spot = 0;          // 0..1 progress through the Signature pin
let scrollVel = 0;     // page scroll, for parallax drift
let scrollY = 0;
let mouseX = 0, mouseY = 0;
let fieldTarget = 1;   // ambient field fades away over light content sections
let fieldOpacity = 1;
const fieldMats = [...chickpeaMats, dotMat, leafMat];
fieldMats.forEach((m) => { m.transparent = true; });

window.THIMAR_SCENE = {
  setSpotlight(p) { spot = p; },
  setScroll(y, vel) { scrollY = y; scrollVel = vel || 0; },
  setFieldVisible(v) { fieldTarget = v ? 1 : 0; },
};
window.dispatchEvent(new Event("thimar:scene-ready"));

window.addEventListener("pointermove", (e) => {
  mouseX = (e.clientX / window.innerWidth) * 2 - 1;
  mouseY = (e.clientY / window.innerHeight) * 2 - 1;
}, { passive: true });

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

/* ---------- Render loop ---------- */
const clock = new THREE.Clock();
let running = true;
document.addEventListener("visibilitychange", () => { running = !document.hidden; });

const easeOutBack = (x) => 1 + 2.2 * Math.pow(x - 1, 3) + 1.2 * Math.pow(x - 1, 2);

function frame() {
  requestAnimationFrame(frame);
  if (!running) return;
  const t = clock.getElapsedTime();
  const dt = Math.min(clock.getDelta() + 0.016, 0.05);

  // ambient field: fade near forms/copy-heavy sections, gentle float + scroll parallax
  fieldOpacity += (fieldTarget - fieldOpacity) * 0.06;
  field.visible = fieldOpacity > 0.02;
  fieldMats.forEach((m) => { m.opacity = fieldOpacity; });
  const scrollShift = scrollY * 0.0012;
  for (const d of drifters) {
    const m = d.mesh;
    m.position.y = d.baseY + Math.sin(t * d.speed + d.phase) * 0.35 + ((scrollShift * d.speed * 2) % 11);
    if (m.position.y > 5.5) m.position.y -= 11;
    if (m.position.y < -5.5) m.position.y += 11;
    m.position.x = d.baseX + Math.cos(t * d.speed * 0.6 + d.phase) * 0.2;
    m.rotation.x += d.spin * 0.004 + scrollVel * 0.00002;
    m.rotation.y += d.spin * 0.006;
  }
  if (!prefersReduced) {
    field.rotation.y += ((mouseX * 0.05) - field.rotation.y) * 0.03;
    field.rotation.x += ((mouseY * 0.03) - field.rotation.x) * 0.03;
  }

  // signature tub: fly in, rotate a full turn while pinned, fly out
  if (spot > 0.001 && spot < 0.999) {
    tub.visible = true;
    const inE = Math.min(spot / 0.18, 1);
    const outE = Math.min((1 - spot) / 0.14, 1);
    const pop = Math.min(easeOutBack(inE), 1.2) * Math.min(outE, 1);
    const isNarrow = camera.aspect < 1.05;
    const worldH = 2 * Math.tan((camera.fov * Math.PI) / 360) * 6; // at z=4 plane
    const worldW = worldH * camera.aspect;
    const target = isNarrow
      ? new THREE.Vector3(0, worldH * 0.22, 4)
      : new THREE.Vector3(worldW * 0.22, -worldH * 0.02, 4);
    tub.position.copy(target);
    const scale = (isNarrow ? Math.min(worldW * 0.16, 1.5) : Math.min(worldW * 0.14, 2.1)) * pop;
    tub.scale.setScalar(Math.max(scale, 0.0001));
    tub.rotation.y = spot * Math.PI * 3 + t * 0.08;
    tub.rotation.x = 0.65 + Math.sin(spot * Math.PI) * 0.12 + mouseY * 0.06;
    tub.rotation.z = Math.sin(t * 0.6) * 0.04;
    tub.position.y += Math.sin(t * 1.2) * 0.06;
    for (const o of orbiters) {
      o.a += o.v * dt;
      o.m.position.set(Math.cos(o.a) * o.r, o.y + Math.sin(t + o.r) * 0.15, Math.sin(o.a) * o.r);
    }
  } else {
    tub.visible = false;
  }

  camera.position.x += (mouseX * 0.25 - camera.position.x) * 0.04;
  camera.position.y += (-mouseY * 0.18 - camera.position.y) * 0.04;
  camera.lookAt(0, 0, 0);

  renderer.render(scene, camera);
}
frame();
