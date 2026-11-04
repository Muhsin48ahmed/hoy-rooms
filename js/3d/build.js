// Builds a rental's rooms from its layout, and switches them between the two views:
// "top" (cut-away walls, seen from above) and "walk" (full-height walls, ceilings, room lights).
import * as THREE from "three";
import { CSS2DObject } from "three/addons/renderers/CSS2DRenderer.js";
import { buildItem, material, COLORS } from "./furniture.js";
import { texturedMaterial } from "./textures.js";

export const WALL_T = 0.12;
const WALL_FULL = 2.6;
const WALL_CUT = 1.3; // cut-away height for the view from above
const DOOR_FULL = 2.05;
const DOOR_CUT = 1.55;
const DOOR_OPEN_DEG = 68;
const LABEL_Y = { top: 1.75, walk: 2.25 };
const START_OUTSIDE_M = 1.4; // the walk starts this far in front of the way in

const WALL_COLOR = { tile: "#a3adbd", bath: "#c6c4e6" };
const CEILING_COLOR = "#f3efe8";
const FRAME_COLOR = "#f4f1ea";
const CLEAR_GLASS = { color: "#e9f4fb", emissive: "#d6ebf7", emissiveIntensity: 0.85, transparent: true, opacity: 0.55, roughness: 0.1 };
const FROSTED_GLASS = { ...CLEAR_GLASS, opacity: 0.92, emissiveIntensity: 0.6 };
const FRAME_M = 0.05;
const CURTAIN_PANEL_M = 0.38; // each curtain's width when drawn open
const CURTAIN_OVERLAP_M = 0.16; // how far a curtain reaches over the window edge
const CURTAIN_FOLDS = 5;
const DAYLIGHT_INTENSITY = 36;
const SMALL_WINDOW_LIGHT = 0.35; // share of daylight through a small high window
const ROOM_LIGHT_INTENSITY = 5;

const ALL_SIDES = Object.freeze(["back", "front", "left", "right"]);
const OUTSIDE_DOORS = Object.freeze(["entrance", "main", "outer"]); // these get a door leaf
const DOOR_TAGS = Object.freeze({
  entrance: { text: "door", className: "" },
  main: { text: "main", className: " model-label--main" },
});

// Which way is "into the room" from each wall, as [x, z].
const INWARD = Object.freeze({ back: [0, 1], front: [0, -1], left: [1, 0], right: [-1, 0] });

export const toRad = (deg) => (deg * Math.PI) / 180;

// `surface` is a colour string or a ready material.
const addMesh = (parent, geometry, surface, { x = 0, y = 0, z = 0, shadow = true } = {}) => {
  const mesh = new THREE.Mesh(geometry, surface instanceof THREE.Material ? surface : material(surface));
  mesh.position.set(x, y, z);
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
};

// Split one side of length `length` into wall segments around its doors.
const wallSegments = (length, doors) => {
  const sorted = [...doors].sort((a, b) => a.at - b.at);
  const cuts = sorted.flatMap((door) => [door.at, door.at + door.width]);
  const points = [0, ...cuts, length];
  return points
    .reduce((segments, point, i) => (i % 2 === 1 ? [...segments, [points[i - 1], point]] : segments), [])
    .filter(([a, b]) => b - a > 0.01);
};

// Side geometry: where a side runs, and how to place a point `s` metres along it.
const sideFrame = (room, side) => {
  const inset = WALL_T / 2;
  const frames = {
    back: { length: room.w, along: "x", pos: (s) => [room.x + s, room.z + inset] },
    front: { length: room.w, along: "x", pos: (s) => [room.x + s, room.z + room.d - inset] },
    left: { length: room.d, along: "z", pos: (s) => [room.x + inset, room.z + s] },
    right: { length: room.d, along: "z", pos: (s) => [room.x + room.w - inset, room.z + s] },
  };
  return frames[side];
};

// Walls are built full height with their base at y = 0, then squashed for the view from above.
const wallSurface = (room, lengthM) =>
  room.floor === "bath" ? texturedMaterial("bathWallTile", lengthM, WALL_FULL) : WALL_COLOR[room.floor];

const buildWalls = (parent, room, parts) => {
  const sides = room.walls ?? ALL_SIDES;
  sides.forEach((side) => {
    const frame = sideFrame(room, side);
    const openings = [...room.doors, ...(room.windows ?? [])].filter((opening) => opening.side === side);
    // side walls stop short of a corner only where a back/front wall is there to meet them
    const isSideWall = frame.along === "z";
    const trimStart = isSideWall && sides.includes("back") ? WALL_T : 0;
    const trimEnd = isSideWall && sides.includes("front") ? WALL_T : 0;
    wallSegments(frame.length, openings).forEach(([a, b]) => {
      const start = Math.max(a, trimStart);
      const end = Math.min(b, frame.length - trimEnd);
      if (end - start <= 0.01) return;
      const len = end - start;
      const [cx, cz] = frame.pos(start + len / 2);
      const [sx, sz] = isSideWall ? [WALL_T, len] : [len, WALL_T];
      const geometry = new THREE.BoxGeometry(sx, WALL_FULL, sz).translate(0, WALL_FULL / 2, 0);
      parts.walls.push(addMesh(parent, geometry, wallSurface(room, len), { x: cx, z: cz }));
      parts.colliders.push({ minX: cx - sx / 2, maxX: cx + sx / 2, minZ: cz - sz / 2, maxZ: cz + sz / 2 });
    });
  });
};

const buildFloor = (parent, room, parts) => {
  const tiles = texturedMaterial(room.floor === "bath" ? "marbleTile" : "floorTile", room.w, room.d);
  const floor = addMesh(parent, new THREE.BoxGeometry(room.w, 0.06, room.d), tiles, {
    x: room.x + room.w / 2,
    y: -0.03,
    z: room.z + room.d / 2,
    shadow: false,
  });
  parts.floors.push(floor);
};

const buildCeilingAndLight = (parent, room, parts) => {
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(room.w, room.d), material(CEILING_COLOR));
  ceiling.rotation.x = Math.PI / 2; // faces down into the room
  ceiling.position.set(room.x + room.w / 2, WALL_FULL, room.z + room.d / 2);
  parent.add(ceiling);
  parts.ceilings.push(ceiling);

  const light = new THREE.PointLight("#fff1dc", 0, Math.max(room.w, room.d) * 1.8, 1.6);
  light.position.set(room.x + room.w / 2, WALL_FULL - 0.3, room.z + room.d / 2);
  parent.add(light);
  parts.roomLights.push(light);
};

// A block lying along a wall, from `fromM` to `toM` along it and `y0`–`y1` high, `depth` thick,
// pushed `inwardM` towards the room. Built with real heights so it squashes with the walls.
const alongWall = (room, side, { fromM, toM, y0, y1, depth, inwardM = 0 }) => {
  const frame = sideFrame(room, side);
  const [cx, cz] = frame.pos((fromM + toM) / 2);
  const [ix, iz] = INWARD[side];
  const length = toM - fromM;
  const [sx, sz] = frame.along === "z" ? [depth, length] : [length, depth];
  const geometry = new THREE.BoxGeometry(sx, y1 - y0, sz).translate(0, (y0 + y1) / 2, 0);
  return { geometry, x: cx + ix * inwardM, z: cz + iz * inwardM };
};

const addAlongWall = (parent, room, side, spec, surface, list, shadow = true) => {
  const { geometry, x, z } = alongWall(room, side, spec);
  const mesh = addMesh(parent, geometry, surface, { x, z, shadow });
  list.push(mesh);
  return mesh;
};

// Floor-length panel with soft folds, hung just inside the wall.
const buildCurtain = (parent, room, win, fromM, toM, parts) => {
  const frame = sideFrame(room, win.side);
  const width = toM - fromM;
  const height = win.top + 0.18;
  const geometry = new THREE.PlaneGeometry(width, height, 24, 1);
  const positions = geometry.attributes.position;
  for (let i = 0; i < positions.count; i += 1) {
    const u = (positions.getX(i) + width / 2) / width;
    positions.setZ(i, Math.sin(u * Math.PI * 2 * CURTAIN_FOLDS) * 0.03);
  }
  geometry.computeVertexNormals();
  geometry.translate(0, height / 2 + 0.03, 0);
  const curtain = new THREE.Mesh(
    geometry,
    texturedMaterial("curtain", width, height, { roughness: 0.45, side: THREE.DoubleSide })
  );
  const [cx, cz] = frame.pos((fromM + toM) / 2);
  const [ix, iz] = INWARD[win.side];
  const inset = WALL_T / 2 + 0.07;
  curtain.position.set(cx + ix * inset, 0, cz + iz * inset);
  curtain.rotation.y = Math.atan2(ix, iz); // face into the room
  curtain.castShadow = true;
  parent.add(curtain);
  parts.fixtures.push(curtain);
};

const buildDaylight = (parent, room, win, parts) => {
  const [cx, cz] = sideFrame(room, win.side).pos(win.at + win.width / 2);
  const [ix, iz] = INWARD[win.side];
  const sun = new THREE.SpotLight("#fff3dd", 0, 7, 0.5, 0.8, 1.4);
  sun.position.set(cx - ix * 2.4, win.top + 0.8, cz - iz * 2.4);
  sun.target.position.set(cx + ix * 1.8, 0, cz + iz * 1.8);
  sun.userData.strength = win.kind === "small" ? SMALL_WINDOW_LIGHT : 1;
  parent.add(sun, sun.target);
  parts.dayLights.push(sun);
};

// Window: wall below and above, glass, a frame, curtains (not on small windows), and daylight.
const buildWindow = (parent, room, win, parts) => {
  const fromM = win.at;
  const toM = win.at + win.width;
  const length = sideFrame(room, win.side).length;
  const wall = wallSurface(room, win.width);
  addAlongWall(parent, room, win.side, { fromM, toM, y0: 0, y1: win.sill, depth: WALL_T }, wall, parts.walls);
  addAlongWall(parent, room, win.side, { fromM, toM, y0: win.top, y1: WALL_FULL, depth: WALL_T }, wall, parts.walls);
  const { x, z, geometry } = alongWall(room, win.side, { fromM, toM, y0: 0, y1: 0.01, depth: WALL_T });
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox;
  parts.colliders.push({ minX: x + min.x, maxX: x + max.x, minZ: z + min.z, maxZ: z + max.z });
  geometry.dispose();

  const glass = material(win.kind === "small" ? "#eef3f6" : CLEAR_GLASS.color, win.kind === "small" ? FROSTED_GLASS : CLEAR_GLASS);
  addAlongWall(parent, room, win.side, { fromM, toM, y0: win.sill, y1: win.top, depth: 0.02 }, glass, parts.fixtures, false);
  const frameDepth = WALL_T + 0.03;
  [
    { fromM, toM, y0: win.sill - FRAME_M, y1: win.sill },
    { fromM, toM, y0: win.top, y1: win.top + FRAME_M },
    { fromM, toM: fromM + FRAME_M, y0: win.sill, y1: win.top },
    { fromM: toM - FRAME_M, toM, y0: win.sill, y1: win.top },
  ].forEach((piece) => addAlongWall(parent, room, win.side, { ...piece, depth: frameDepth }, FRAME_COLOR, parts.fixtures));

  if (win.kind !== "small") {
    const clamp = (m) => Math.min(Math.max(m, WALL_T), length - WALL_T);
    buildCurtain(parent, room, win, clamp(fromM - CURTAIN_PANEL_M + CURTAIN_OVERLAP_M), clamp(fromM + CURTAIN_OVERLAP_M), parts);
    buildCurtain(parent, room, win, clamp(toM - CURTAIN_OVERLAP_M), clamp(toM + CURTAIN_PANEL_M - CURTAIN_OVERLAP_M), parts);
    addAlongWall(
      parent, room, win.side,
      { fromM: clamp(fromM - 0.3), toM: clamp(toM + 0.3), y0: win.top + 0.2, y1: win.top + 0.23, depth: 0.03, inwardM: WALL_T / 2 + 0.07 },
      COLORS.chrome, parts.fixtures
    );
  }
  buildDaylight(parent, room, win, parts);
};

const buildDoorLeaf = (parent, room, door, parts) => {
  const [hx, hz] = sideFrame(room, door.side).pos(door.at);
  const hinge = new THREE.Group();
  hinge.position.set(hx, 0, hz);
  hinge.rotation.y = -toRad(DOOR_OPEN_DEG); // swings outwards, towards the front
  const leafW = door.width - 0.04;
  const geometry = new THREE.BoxGeometry(leafW, DOOR_FULL, 0.05).translate(leafW / 2, DOOR_FULL / 2, 0);
  parts.doorLeaves.push(addMesh(hinge, geometry, COLORS.door));
  parent.add(hinge);
  addMesh(parent, new THREE.BoxGeometry(door.width, 0.02, WALL_T + 0.04), COLORS.clay, {
    x: hx + door.width / 2,
    y: 0.01,
    z: hz,
    shadow: false,
  });
};

const buildFurniture = (parent, room) => {
  room.furniture.forEach((item) => {
    const object = buildItem(item);
    object.position.set(room.x + item.x, 0, room.z + item.z);
    object.rotation.y = toRad(item.rot);
    parent.add(object);
  });
};

const makeLabel = (text, className) => {
  const el = document.createElement("div");
  el.className = className;
  el.textContent = text;
  return new CSS2DObject(el);
};

const buildLabels = (parent, room, labels, parts) => {
  if (room.label) {
    const name = makeLabel(labels.rooms[room.label] ?? "", "model-label");
    name.position.set(room.x + room.w / 2, LABEL_Y.top, room.z + room.d / 2);
    parent.add(name);
    parts.roomLabels.push(name);
  }
  room.doors
    .filter((door) => door.kind in DOOR_TAGS)
    .forEach((door) => {
      const [x, z] = sideFrame(room, door.side).pos(door.at + door.width / 2);
      const { text, className } = DOOR_TAGS[door.kind];
      const tag = makeLabel(labels[text], `model-label model-label--door${className}`);
      tag.position.set(x, WALL_CUT + 0.45, z + 0.35);
      parent.add(tag);
      parts.doorTags.push(tag);
    });
};

// Where the walk starts: outside the main door, else the living room's door, else any own door.
const findStart = (layout) => {
  const candidates = layout.rooms.flatMap((room) =>
    room.doors.filter((door) => door.side === "front").map((door) => ({ room, door }))
  );
  const pick =
    candidates.find(({ door }) => door.kind === "main") ??
    candidates.find(({ room, door }) => door.kind === "entrance" && room.label === "room.living") ??
    candidates.find(({ door }) => door.kind === "entrance") ??
    candidates[0];
  const [x, z] = sideFrame(pick.room, "front").pos(pick.door.at + pick.door.width / 2);
  return { x, z: z + START_OUTSIDE_M, yaw: 0 }; // yaw 0 looks towards -z: in through the door
};

export const buildUnit = (layout, labels) => {
  const group = new THREE.Group();
  const parts = {
    walls: [], fixtures: [], doorLeaves: [], ceilings: [], roomLights: [], dayLights: [],
    roomLabels: [], doorTags: [], floors: [], colliders: [],
  };
  layout.rooms.forEach((room) => {
    buildFloor(group, room, parts);
    buildWalls(group, room, parts);
    buildCeilingAndLight(group, room, parts);
    (room.windows ?? []).forEach((win) => buildWindow(group, room, win, parts));
    room.doors.filter((d) => OUTSIDE_DOORS.includes(d.kind)).forEach((door) => buildDoorLeaf(group, room, door, parts));
    buildFurniture(group, room);
    buildLabels(group, room, labels, parts);
  });
  return { group, parts, start: findStart(layout) };
};

/** Switch the built unit between "top" and "walk". */
export const applyView = (parts, mode) => {
  const isWalk = mode === "walk";
  // walls and everything fixed to them (glass, frames, curtains) squash together
  [...parts.walls, ...parts.fixtures].forEach((mesh) => mesh.scale.setY(isWalk ? 1 : WALL_CUT / WALL_FULL));
  parts.doorLeaves.forEach((leaf) => leaf.scale.setY(isWalk ? 1 : DOOR_CUT / DOOR_FULL));
  parts.ceilings.forEach((ceiling) => (ceiling.visible = isWalk));
  // dim rather than hide: changing the number of lights makes three.js recompile every shader
  parts.roomLights.forEach((light) => (light.intensity = isWalk ? ROOM_LIGHT_INTENSITY : 0));
  parts.dayLights.forEach((sun) => (sun.intensity = isWalk ? DAYLIGHT_INTENSITY * sun.userData.strength : 0));
  parts.doorTags.forEach((tag) => (tag.visible = !isWalk));
  parts.roomLabels.forEach((label) => label.position.setY(LABEL_Y[mode]));
};
