// 3D model of a rental, with two views: from above (dollhouse) and walking inside (first person).
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { CSS2DRenderer, CSS2DObject } from "three/addons/renderers/CSS2DRenderer.js";
import { LAYOUTS } from "./layouts.js";
import { disposeMaterials, material } from "./furniture.js";
import { disposeTextures } from "./textures.js";
import { buildUnit, applyView, toRad } from "./build.js";
import { createWalker } from "./walk.js";

const AUTO_ROTATE_SPEED = 0.6;
const MAX_PIXEL_RATIO = 2;
const TOP_FOV = 38;
const WALK_FOV = 70;

// Wide windows look in from the front-right. Tall (phone) windows look down from the right side,
// so the unit's long side runs down the screen instead of being squeezed across it.
const LANDSCAPE_VIEW = { direction: new THREE.Vector3(0.3, 0.8, 1).normalize(), across: 0.6, along: 0.66 };
const PORTRAIT_VIEW = { direction: new THREE.Vector3(1, 1.5, 0.35).normalize(), across: 0.62, along: 0.58 };

const viewFor = (aspect) => (aspect < 1 ? { ...PORTRAIT_VIEW, isPortrait: true } : { ...LANDSCAPE_VIEW, isPortrait: false });

// How far back the camera must sit so the whole unit fits the window.
// `across` is the model extent running left-right on screen, `along` the one running up-down.
const fitDistance = (bounds, aspect, view) => {
  const halfV = toRad(TOP_FOV / 2);
  const halfH = Math.atan(Math.tan(halfV) * aspect);
  const widthM = bounds.max.x - bounds.min.x;
  const depthM = bounds.max.z - bounds.min.z;
  const [acrossM, alongM] = view.isPortrait ? [depthM, widthM] : [widthM, depthM];
  return Math.max((acrossM * view.across) / Math.tan(halfH), (alongM * view.along) / Math.tan(halfV));
};

const addLights = (scene, size) => {
  scene.add(new THREE.HemisphereLight("#fffaf0", "#b9ad98", 1.1));
  const sun = new THREE.DirectionalLight("#fff4e0", 2.0);
  sun.position.set(size * 0.4, size * 1.1, size * 0.7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 0.5, far: size * 4 });
  sun.shadow.bias = -0.0005;
  scene.add(sun);
};

const addGround = (scene, center, size) => {
  const ground = new THREE.Mesh(new THREE.CircleGeometry(size * 1.4, 48), material("#efe5d4"));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(center.x, -0.07, center.z);
  ground.receiveShadow = true;
  scene.add(ground);
};

const disposeScene = (scene) => {
  scene.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose();
    if (obj instanceof CSS2DObject) obj.element.remove();
  });
  disposeMaterials();
  disposeTextures();
};

const createOrbit = (camera, element, { center, size, distance, isPortrait }) => {
  const controls = new OrbitControls(camera, element);
  controls.target.set(center.x, 0.4, center.z);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.minDistance = size * 0.3;
  controls.maxDistance = distance * 1.8;
  controls.minPolarAngle = toRad(12);
  controls.maxPolarAngle = toRad(62); // always look down into the rooms, never side-on at the walls
  // a slow spin on wide screens; on phones it would swing the long unit off the sides
  controls.autoRotate = !isPortrait && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  controls.autoRotateSpeed = AUTO_ROTATE_SPEED;
  controls.addEventListener("start", () => {
    controls.autoRotate = false;
  });
  controls.update();
  return controls;
};

/**
 * Render the model for `packageId` into `container`.
 * @param {{ rooms: Record<string, string>, door: string, main: string,
 *           forward: string, backward: string, turnLeft: string, turnRight: string }} labels  translated text
 * @returns {{ setMode: (mode: "top" | "walk") => void, dispose: () => void }}
 */
export function mountModel(container, packageId, labels) {
  const layout = LAYOUTS[packageId];
  if (!layout) throw new Error(`No 3D layout for package "${packageId}"`);

  const scene = new THREE.Scene();
  const unit = buildUnit(layout, labels);
  scene.add(unit.group);
  applyView(unit.parts, "top");

  const bounds = new THREE.Box3().setFromObject(unit.group);
  const center = bounds.getCenter(new THREE.Vector3());
  const size = Math.max(bounds.max.x - bounds.min.x, bounds.max.z - bounds.min.z);
  addLights(scene, size);
  addGround(scene, center, size);

  const width = () => container.clientWidth || 1;
  const height = () => container.clientHeight || 1;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO));
  renderer.setSize(width(), height());
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  container.appendChild(renderer.domElement);

  const labelRenderer = new CSS2DRenderer();
  labelRenderer.setSize(width(), height());
  labelRenderer.domElement.className = "model-labels";
  container.appendChild(labelRenderer.domElement);

  const camera = new THREE.PerspectiveCamera(TOP_FOV, width() / height(), 0.05, size * 20);
  const view = viewFor(camera.aspect);
  const distance = fitDistance(bounds, camera.aspect, view);
  camera.position.copy(view.direction).multiplyScalar(distance).add(new THREE.Vector3(center.x, 0, center.z));

  const orbit = createOrbit(camera, labelRenderer.domElement, { center, size, distance, isPortrait: view.isPortrait });
  const walker = createWalker({
    camera,
    surface: labelRenderer.domElement,
    container,
    floors: unit.parts.floors,
    colliders: unit.parts.colliders,
    labels,
  });

  let mode = "top";
  let savedTop = null; // camera position and target to come back to
  let hasWalked = false;

  const setMode = (next) => {
    if (next === mode) return;
    mode = next;
    applyView(unit.parts, mode);
    container.classList.toggle("is-walking", mode === "walk");
    if (mode === "walk") {
      savedTop = { position: camera.position.clone(), target: orbit.target.clone() };
      orbit.enabled = false;
      orbit.autoRotate = false;
      camera.fov = WALK_FOV;
      camera.updateProjectionMatrix();
      walker.enable(hasWalked ? null : unit.start);
      hasWalked = true;
    } else {
      walker.disable();
      showAllLabels();
      camera.fov = TOP_FOV;
      camera.updateProjectionMatrix();
      camera.position.copy(savedTop.position);
      orbit.target.copy(savedTop.target);
      orbit.enabled = true;
      orbit.update();
    }
  };

  const resize = () => {
    camera.aspect = width() / height();
    camera.updateProjectionMatrix();
    renderer.setSize(width(), height());
    labelRenderer.setSize(width(), height());
  };
  const observer = new ResizeObserver(resize);
  observer.observe(container);

  // Labels are HTML on top of the 3D, so walls don't hide them. When walking, hide any room
  // name that has a wall between you and it.
  const sightline = new THREE.Raycaster();
  const toLabel = new THREE.Vector3();
  const hideLabelsBehindWalls = () => {
    unit.parts.roomLabels.forEach((label) => {
      toLabel.copy(label.position).sub(camera.position);
      const distance = toLabel.length();
      sightline.set(camera.position, toLabel.normalize());
      sightline.far = distance;
      label.visible = sightline.intersectObjects(unit.parts.walls, false).length === 0;
    });
  };
  const showAllLabels = () => unit.parts.roomLabels.forEach((label) => (label.visible = true));

  const clock = new THREE.Clock();
  let frame = 0;
  const tick = () => {
    const seconds = clock.getDelta();
    if (mode === "walk") {
      walker.update(seconds);
      hideLabelsBehindWalls();
    } else {
      orbit.update();
    }
    renderer.render(scene, camera);
    labelRenderer.render(scene, camera);
    frame = requestAnimationFrame(tick);
  };
  tick();

  return {
    setMode,
    dispose() {
      cancelAnimationFrame(frame);
      observer.disconnect();
      orbit.dispose();
      walker.dispose();
      container.classList.remove("is-walking");
      disposeScene(scene);
      renderer.dispose();
      renderer.domElement.remove();
      labelRenderer.domElement.remove();
    },
  };
}
