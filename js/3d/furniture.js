// Simple low-poly furniture. Every builder returns a Group centred on its footprint,
// standing on y = 0, with its front facing +z. Colours follow the room photos.
import * as THREE from "three";
import { texturedMaterial } from "./textures.js";

export const COLORS = Object.freeze({
  white: "#ece8df",
  panel: "#c4bfb5",
  navy: "#24328f",
  navyLight: "#3346b0",
  wood: "#8a6a4d",
  woodDark: "#5a4636",
  door: "#6b4630",
  glass: "#bfccd6",
  fridge: "#dcd8d0",
  rugDark: "#6a4a3c",
  rugLight: "#d6c7aa",
  cushion: "#b5a07a",
  cushionDark: "#8a7a5e",
  sofa: "#7d6f63",
  screen: "#141818",
  porcelain: "#f7f7f4",
  chrome: "#a9b0b6",
  clay: "#c0643b",
});

const materialCache = new Map();
export const material = (color, extra = {}) => {
  const key = `${color}|${JSON.stringify(extra)}`;
  if (!materialCache.has(key)) {
    materialCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...extra }));
  }
  return materialCache.get(key);
};

export const disposeMaterials = () => {
  materialCache.forEach((m) => m.dispose());
  materialCache.clear();
};

// Box with its bottom at y (not its centre), so heights read naturally.
// `color` may be a colour string or a ready material (e.g. a textured one).
const box = (w, h, d, color, x = 0, y = 0, z = 0, extra) => {
  const surface = color instanceof THREE.Material ? color : material(color, extra);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), surface);
  mesh.position.set(x, y + h / 2, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
};

const cylinder = (r, h, color, x = 0, y = 0, z = 0, extra) => {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 24), material(color, extra));
  mesh.position.set(x, y + h / 2, z);
  mesh.castShadow = true;
  return mesh;
};

const group = (...children) => {
  const g = new THREE.Group();
  children.forEach((c) => g.add(c));
  return g;
};

const bed = () =>
  group(
    box(1.6, 0.32, 2.0, COLORS.white),
    box(1.52, 0.2, 1.9, texturedMaterial("bedspread", 1, 1, { roughness: 0.9 }), 0, 0.32, 0.03),
    box(0.62, 0.12, 0.36, texturedMaterial("bedspread", 1, 1, { roughness: 0.9 }), -0.38, 0.52, -0.72),
    box(0.62, 0.12, 0.36, texturedMaterial("bedspread", 1, 1, { roughness: 0.9 }), 0.38, 0.52, -0.72),
    box(1.72, 1.05, 0.1, COLORS.white, 0, 0, -1.02),
    box(1.3, 0.5, 0.03, COLORS.panel, 0, 0.5, -0.96)
  );

const bedside = () =>
  group(box(0.45, 0.5, 0.4, COLORS.white), box(0.45, 0.03, 0.4, COLORS.panel, 0, 0.5, 0), box(0.12, 0.02, 0.02, COLORS.chrome, 0, 0.3, 0.21));

// Kept a little lower than life-size so it doesn't hide the room behind the cut-away walls.
const WARDROBE_H = 1.5;
const wardrobe = () => {
  const doors = [-0.6, -0.2, 0.2, 0.6].map((x) => box(0.3, WARDROBE_H - 0.6, 0.02, COLORS.panel, x, 0.3, 0.31));
  return group(box(1.6, WARDROBE_H, 0.6, COLORS.white), ...doors);
};

const dresser = () =>
  group(
    box(0.9, 0.75, 0.42, COLORS.white),
    box(0.62, 0.82, 0.05, COLORS.white, 0, 0.75, -0.17),
    box(0.5, 0.7, 0.02, COLORS.glass, 0, 0.81, -0.14, { roughness: 0.15, metalness: 0.4 })
  );

const fridge = () =>
  group(
    box(0.5, 1.2, 0.55, COLORS.fridge),
    box(0.5, 0.015, 0.01, COLORS.panel, 0, 0.78, 0.28),
    box(0.03, 0.18, 0.03, COLORS.chrome, -0.2, 0.86, 0.29),
    box(0.03, 0.22, 0.03, COLORS.chrome, -0.2, 0.5, 0.29)
  );

const rug = ([w, d] = [1.6, 1.2]) => {
  const outer = box(w, 0.012, d, COLORS.rugLight);
  const inner = box(w - 0.2, 0.014, d - 0.2, COLORS.rugDark);
  outer.castShadow = inner.castShadow = false;
  return group(outer, inner);
};

const floorCushions = ([length] = [1.2]) =>
  group(box(length, 0.14, 0.55, COLORS.cushionDark), box(length, 0.42, 0.16, COLORS.cushion, 0, 0.14, -0.2));

const sofa = () =>
  group(
    box(2.0, 0.42, 0.85, COLORS.sofa),
    box(2.0, 0.45, 0.2, COLORS.sofa, 0, 0.42, -0.33),
    box(0.18, 0.25, 0.85, COLORS.sofa, -0.91, 0.42, 0),
    box(0.18, 0.25, 0.85, COLORS.sofa, 0.91, 0.42, 0)
  );

const coffeeTable = () => group(box(0.9, 0.42, 0.5, COLORS.wood));

const tv = () =>
  group(
    box(1.3, 0.48, 0.4, COLORS.woodDark),
    box(1.05, 0.62, 0.05, COLORS.screen, 0, 0.56, -0.08, { roughness: 0.3 }),
    box(0.2, 0.08, 0.05, COLORS.screen, 0, 0.48, -0.08)
  );

const toilet = () =>
  group(
    cylinder(0.17, 0.4, COLORS.porcelain, 0, 0, 0.05),
    box(0.4, 0.04, 0.46, COLORS.porcelain, 0, 0.4, 0.05),
    box(0.38, 0.38, 0.17, COLORS.porcelain, 0, 0.4, -0.2)
  );

const sink = () => {
  const mirror = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 32), material(COLORS.glass, { roughness: 0.15, metalness: 0.4 }));
  mirror.rotation.x = Math.PI / 2;
  mirror.position.set(0, 1.18, -0.2);
  return group(cylinder(0.07, 0.72, COLORS.porcelain), box(0.5, 0.14, 0.4, COLORS.porcelain, 0, 0.72, 0), mirror);
};

const shower = () =>
  group(
    box(0.85, 0.03, 0.85, "#e4e3f2"),
    cylinder(0.015, 1.1, COLORS.chrome, 0, 0, -0.4),
    cylinder(0.08, 0.03, COLORS.chrome, 0, 1.1, -0.34)
  );

const heater = () => {
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.55, 24), material(COLORS.porcelain));
  tank.rotation.z = Math.PI / 2;
  tank.position.set(0, 1.05, 0);
  tank.castShadow = true;
  return group(tank);
};

const BUILDERS = Object.freeze({
  bed, bedside, wardrobe, dresser, fridge, rug, floorCushions, sofa, coffeeTable, tv, toilet, sink, shower, heater,
});

export const buildItem = (item) => {
  const build = BUILDERS[item.type];
  if (!build) throw new Error(`Unknown furniture type "${item.type}"`);
  return build(item.size);
};
