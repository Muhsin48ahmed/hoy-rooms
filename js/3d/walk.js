// First-person walking: drag to look around; arrow buttons, arrow/WASD keys, or tap the floor to walk.
// Walls stop you; furniture doesn't (the rooms are small and it would be easy to get stuck).
import * as THREE from "three";

const EYE_HEIGHT = 1.55;
const WALK_SPEED = 1.5; // metres per second
const TURN_SPEED = 1.7; // radians per second
const BODY_RADIUS = 0.22; // how close you can get to a wall
const LOOK_SENSITIVITY = 0.0045; // radians per pixel dragged
const PITCH_LIMIT = (60 * Math.PI) / 180;
const TAP_SLOP_PX = 6; // a press that moves less than this is a tap, not a drag
const ARRIVE_M = 0.12;
const MAX_STEP_S = 0.1; // ignore long frame gaps (tab switched) so you don't jump through walls
const MIN_PRESS_MS = 350; // a quick tap on an arrow still moves a proper step (~0.5 m or ~35°)

const KEY_ACTIONS = Object.freeze({
  ArrowUp: "forward", KeyW: "forward",
  ArrowDown: "back", KeyS: "back",
  ArrowLeft: "left", KeyA: "left",
  ArrowRight: "right", KeyD: "right",
});

const PAD_BUTTONS = Object.freeze([
  { action: "forward", label: "forward", path: "M12 5l-7 8h14Z" },
  { action: "left", label: "turnLeft", path: "M6 12l8-7v14Z" },
  { action: "right", label: "turnRight", path: "M18 12l-8 7V5Z" },
  { action: "back", label: "backward", path: "M12 19l7-8H5Z" },
]);

// Keep receiving a pointer's moves/release even if it slides off the element. Capture can be
// refused (e.g. the pointer already lifted); the press still works without it, so carry on.
const capturePointer = (element, pointerId) => {
  try {
    element.setPointerCapture(pointerId);
  } catch (error) {
    console.warn("[3D walk] pointer capture unavailable", error.name);
  }
};

const buildPad = (labels) => {
  const pad = document.createElement("div");
  pad.className = "walkpad";
  pad.hidden = true;
  PAD_BUTTONS.forEach(({ action, label, path }) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `walkpad__btn walkpad__btn--${action}`;
    button.dataset.action = action;
    button.setAttribute("aria-label", labels[label]);
    button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
    pad.appendChild(button);
  });
  return pad;
};

/**
 * @param {object} options
 * @param {THREE.PerspectiveCamera} options.camera
 * @param {HTMLElement} options.surface   element that receives drags and taps
 * @param {HTMLElement} options.container element the arrow pad is added to
 * @param {THREE.Object3D[]} options.floors  meshes you can tap to walk to
 * @param {{minX:number,maxX:number,minZ:number,maxZ:number}[]} options.colliders  walls, seen from above
 * @param {{ forward: string, backward: string, turnLeft: string, turnRight: string }} options.labels
 */
export function createWalker({ camera, surface, container, floors, colliders, labels }) {
  let enabled = false;
  let position = { x: 0, z: 0 };
  let yaw = 0;
  let pitch = 0;
  let target = null; // { x, z } when walking to a tapped spot
  let held = new Set();
  let drag = null; // { id, x, y, moved }

  const pad = buildPad(labels);
  container.appendChild(pad);
  const raycaster = new THREE.Raycaster();

  const blocked = (x, z) =>
    colliders.some(
      (box) =>
        x > box.minX - BODY_RADIUS && x < box.maxX + BODY_RADIUS && z > box.minZ - BODY_RADIUS && z < box.maxZ + BODY_RADIUS
    );

  // Slide along walls: try each axis on its own.
  const tryMove = (dx, dz) => {
    const nextX = blocked(position.x + dx, position.z) ? position.x : position.x + dx;
    const nextZ = blocked(nextX, position.z + dz) ? position.z : position.z + dz;
    const moved = nextX !== position.x || nextZ !== position.z;
    position = { x: nextX, z: nextZ };
    return moved;
  };

  const setHeld = (action, isDown) => {
    held = new Set(held);
    if (isDown) held.add(action);
    else held.delete(action);
  };

  // Releases that come too soon are held back until the press has lasted MIN_PRESS_MS.
  let pressedAt = {};
  let releaseTimers = {};
  const press = (action, isDown) => {
    clearTimeout(releaseTimers[action]);
    if (isDown) {
      if (!held.has(action)) pressedAt = { ...pressedAt, [action]: performance.now() };
      setHeld(action, true);
      target = null; // manual control cancels a tap-to-walk
      return;
    }
    const remaining = MIN_PRESS_MS - (performance.now() - (pressedAt[action] ?? 0));
    if (remaining <= 0) {
      setHeld(action, false);
      return;
    }
    releaseTimers = { ...releaseTimers, [action]: setTimeout(() => setHeld(action, false), remaining) };
  };

  const walkTowardsTarget = (step) => {
    const dx = target.x - position.x;
    const dz = target.z - position.z;
    const distance = Math.hypot(dx, dz);
    if (distance < ARRIVE_M) {
      target = null;
      return;
    }
    // turn smoothly to face where you're going
    const wantedYaw = Math.atan2(-dx, -dz);
    const turn = Math.atan2(Math.sin(wantedYaw - yaw), Math.cos(wantedYaw - yaw));
    yaw += turn * Math.min(1, step * 6);
    const length = Math.min(step * WALK_SPEED, distance);
    if (!tryMove((dx / distance) * length, (dz / distance) * length)) target = null; // a wall is in the way
  };

  const update = (seconds) => {
    if (!enabled) return;
    const step = Math.min(seconds, MAX_STEP_S);
    if (held.has("left")) yaw += TURN_SPEED * step;
    if (held.has("right")) yaw -= TURN_SPEED * step;
    const direction = (held.has("forward") ? 1 : 0) - (held.has("back") ? 1 : 0);
    if (direction !== 0) {
      tryMove(-Math.sin(yaw) * direction * WALK_SPEED * step, -Math.cos(yaw) * direction * WALK_SPEED * step);
    } else if (target) {
      walkTowardsTarget(step);
    }
    camera.position.set(position.x, EYE_HEIGHT, position.z);
    camera.rotation.set(pitch, yaw, 0, "YXZ");
  };

  const walkToTap = (clientX, clientY) => {
    const rect = surface.getBoundingClientRect();
    const pointer = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    raycaster.setFromCamera(pointer, camera);
    const [hit] = raycaster.intersectObjects(floors, false);
    if (hit) target = { x: hit.point.x, z: hit.point.z };
  };

  const onPointerDown = (event) => {
    if (!enabled || drag) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
    capturePointer(surface, event.pointerId);
  };
  const onPointerMove = (event) => {
    if (!enabled || !drag || event.pointerId !== drag.id) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < TAP_SLOP_PX) return;
    drag = { ...drag, x: event.clientX, y: event.clientY, moved: true };
    yaw += dx * LOOK_SENSITIVITY;
    pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, pitch + dy * LOOK_SENSITIVITY));
  };
  const onPointerUp = (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    if (enabled && !drag.moved) walkToTap(event.clientX, event.clientY);
    drag = null;
  };

  const onKey = (event) => {
    const action = KEY_ACTIONS[event.code];
    if (!enabled || !action) return;
    event.preventDefault();
    press(action, event.type === "keydown");
  };

  const onPad = (event) => {
    const button = event.target.closest("[data-action]");
    if (!button) return;
    event.preventDefault();
    const isDown = event.type === "pointerdown";
    if (isDown) capturePointer(button, event.pointerId);
    press(button.dataset.action, isDown);
  };

  surface.addEventListener("pointerdown", onPointerDown);
  surface.addEventListener("pointermove", onPointerMove);
  surface.addEventListener("pointerup", onPointerUp);
  surface.addEventListener("pointercancel", onPointerUp);
  window.addEventListener("keydown", onKey);
  window.addEventListener("keyup", onKey);
  ["pointerdown", "pointerup", "pointercancel", "lostpointercapture"].forEach((type) => pad.addEventListener(type, onPad));
  pad.addEventListener("contextmenu", (event) => event.preventDefault()); // long-press on phones

  return {
    update,
    /** Start walking from `start` ({ x, z, yaw }), or resume where you left off. */
    enable(start) {
      if (start) {
        position = { x: start.x, z: start.z };
        yaw = start.yaw;
        pitch = 0;
      }
      enabled = true;
      pad.hidden = false;
      update(0);
    },
    disable() {
      enabled = false;
      Object.values(releaseTimers).forEach(clearTimeout);
      releaseTimers = {};
      held = new Set();
      target = null;
      drag = null;
      pad.hidden = true;
    },
    dispose() {
      Object.values(releaseTimers).forEach(clearTimeout);
      surface.removeEventListener("pointerdown", onPointerDown);
      surface.removeEventListener("pointermove", onPointerMove);
      surface.removeEventListener("pointerup", onPointerUp);
      surface.removeEventListener("pointercancel", onPointerUp);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKey);
      pad.remove();
    },
  };
}
