// Surface textures drawn in code on small canvases (no image downloads), modelled on the photos:
// beige patterned floor tiles, white marble bathroom floor, lavender bathroom wall tiles,
// the navy star bedspread, and dark satin curtains.
import * as THREE from "three";

const CANVAS_PX = 512;
const ANISOTROPY = 4;

// Real-world size (metres) one copy of each texture covers; null = stretch once over the surface.
const TILE_M = Object.freeze({
  floorTile: 0.6,
  marbleTile: 0.3,
  bathWallTile: 0.3,
  curtain: 0.3,
  bedspread: null,
});

// Small seeded random so the pattern looks the same every time.
const seededRandom = (seed) => {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return (state - 1) / 2147483646;
  };
};

const drawStar = (ctx, x, y, outer, inner, rotation) => {
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const radius = i % 2 === 0 ? outer : inner;
    const angle = rotation + (i * Math.PI) / 5;
    ctx.lineTo(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius);
  }
  ctx.closePath();
  ctx.fill();
};

const drawVeins = (ctx, size, random, color, count) => {
  ctx.strokeStyle = color;
  ctx.lineCap = "round";
  for (let i = 0; i < count; i += 1) {
    ctx.lineWidth = 1 + random() * 3;
    ctx.beginPath();
    ctx.moveTo(random() * size, random() * size);
    ctx.bezierCurveTo(random() * size, random() * size, random() * size, random() * size, random() * size, random() * size);
    ctx.stroke();
  }
};

const drawGrout = (ctx, size, color) => {
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, size - 4, size - 4);
};

const DRAWERS = Object.freeze({
  // One 60 cm tile with a square band whose arms join the neighbouring tiles, like the bedroom floor.
  floorTile(ctx, s) {
    ctx.fillStyle = "#e8ddcb";
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = "#cbbca4";
    ctx.lineWidth = s * 0.05;
    const inset = s * 0.2;
    ctx.strokeRect(inset, inset, s - 2 * inset, s - 2 * inset);
    ctx.beginPath();
    [[s / 2, 0, s / 2, inset], [s / 2, s - inset, s / 2, s], [0, s / 2, inset, s / 2], [s - inset, s / 2, s, s / 2]]
      .forEach(([x1, y1, x2, y2]) => {
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
      });
    ctx.stroke();
    drawGrout(ctx, s, "#d9ccb7");
  },

  marbleTile(ctx, s) {
    ctx.fillStyle = "#f2f2f6";
    ctx.fillRect(0, 0, s, s);
    drawVeins(ctx, s, seededRandom(7), "rgba(150, 155, 170, 0.35)", 9);
    drawGrout(ctx, s, "#d8d8e2");
  },

  bathWallTile(ctx, s) {
    ctx.fillStyle = "#c9c6ec";
    ctx.fillRect(0, 0, s, s);
    drawVeins(ctx, s, seededRandom(11), "rgba(240, 239, 252, 0.55)", 7);
    drawGrout(ctx, s, "#b6b2de");
  },

  // Navy with scattered white stars and a few shooting-star streaks.
  bedspread(ctx, s) {
    ctx.fillStyle = "#1f2c8c";
    ctx.fillRect(0, 0, s, s);
    const random = seededRandom(3);
    ctx.fillStyle = "#f4f6ff";
    for (let i = 0; i < 70; i += 1) {
      const outer = 3 + random() * 6;
      drawStar(ctx, random() * s, random() * s, outer, outer * 0.45, random() * Math.PI);
    }
    for (let i = 0; i < 6; i += 1) {
      const x = random() * s;
      const y = random() * s;
      const outer = 16 + random() * 14;
      drawStar(ctx, x, y, outer, outer * 0.42, random() * Math.PI);
      ctx.strokeStyle = "rgba(244, 246, 255, 0.8)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - outer * 1.2, y + outer * 1.2);
      ctx.lineTo(x - outer * 3.2, y + outer * 3.4);
      ctx.stroke();
    }
  },

  // Vertical satin folds in the dark slate colour of the bedroom curtains.
  curtain(ctx, s) {
    const gradient = ctx.createLinearGradient(0, 0, s, 0);
    [["#2f3644", 0], ["#5a6377", 0.3], ["#3a4252", 0.55], ["#646e84", 0.8], ["#2f3644", 1]].forEach(([color, at]) =>
      gradient.addColorStop(at, color)
    );
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, s, s);
  },
});

const baseTextures = new Map();
const textureClones = new Set();
const materials = new Map();

const baseTexture = (kind) => {
  if (!baseTextures.has(kind)) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = CANVAS_PX;
    DRAWERS[kind](canvas.getContext("2d"), CANVAS_PX);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = ANISOTROPY;
    baseTextures.set(kind, texture);
  }
  return baseTextures.get(kind);
};

/**
 * A material showing `kind`, tiled to suit a surface of widthM × heightM metres.
 * Surfaces of the same size share one material.
 */
export const texturedMaterial = (kind, widthM, heightM, extra = {}) => {
  if (!(kind in DRAWERS)) throw new Error(`Unknown texture "${kind}"`);
  const tile = TILE_M[kind];
  const repeatX = tile ? Math.max(1, Math.round((widthM / tile) * 4) / 4) : 1;
  const repeatY = tile ? Math.max(1, Math.round((heightM / tile) * 4) / 4) : 1;
  const key = `${kind}|${repeatX}|${repeatY}|${JSON.stringify(extra)}`;
  if (!materials.has(key)) {
    const map = baseTexture(kind).clone(); // clones share the drawn canvas
    map.repeat.set(repeatX, repeatY);
    map.needsUpdate = true;
    textureClones.add(map);
    materials.set(key, new THREE.MeshStandardMaterial({ map, roughness: 0.75, ...extra }));
  }
  return materials.get(key);
};

export const disposeTextures = () => {
  materials.forEach((m) => m.dispose());
  textureClones.forEach((t) => t.dispose());
  baseTextures.forEach((t) => t.dispose());
  materials.clear();
  textureClones.clear();
  baseTextures.clear();
};
