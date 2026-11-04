// Room layouts for the 3D models, in metres. Approximate — drawn from the descriptions and photos.
//
// Each room: back-left corner at (x, z), size w × d; z grows towards the viewer (the front).
// `label` is a key in content.js. `doors` sit on a side ("front" | "back" | "left" | "right"),
// `at` metres from that side's start (left end for front/back, back end for left/right).
// An "entrance" door is the room's own door (tagged "Own door"); a "main" door is the way in
// from outside (tagged "Main entrance"); an "outer" door swings like them but isn't tagged;
// "inner" doors connect to a washroom.
// `walls` (optional) lists which sides get a wall — e.g. an open nook has only ["back"].
// `windows` (optional): { side, at, width, sill, top } in metres, like doors; kind "small" is a
// high frosted bathroom window without curtains.
// `label` is optional.
// Furniture `x`/`z` are the item's centre relative to the room's back-left corner;
// `rot` is degrees, 0 = the item's front faces the viewer (+z).

// Bed against the back wall (shifted right), bedside tables either side,
// dressing table in the back-left corner, wardrobe on the left wall, fridge front-left.
const BED_SHIFT = 0.5;
const BEDSIDE_OFFSET = 1.03;
const bedroomSet = (w) => [
  { type: "bed", x: w / 2 + BED_SHIFT, z: 1.2, rot: 0 },
  { type: "bedside", x: w / 2 + BED_SHIFT - BEDSIDE_OFFSET, z: 0.32, rot: 0 },
  { type: "bedside", x: w / 2 + BED_SHIFT + BEDSIDE_OFFSET, z: 0.32, rot: 0 },
  { type: "dresser", x: 0.58, z: 0.34, rot: 0 },
  { type: "wardrobe", x: 0.42, z: 1.7, rot: 90 },
  { type: "fridge", x: 0.42, z: 3.0, rot: 90 },
];

const restroomSet = [
  { type: "sink", x: 0.42, z: 0.34, rot: 0 },
  { type: "toilet", x: 1.08, z: 0.4, rot: 0 },
  { type: "heater", x: 1.08, z: 0.3, rot: 0 },
  { type: "shower", x: 1.0, z: 1.45, rot: -90 },
];

const WINDOW = { sill: 0.9, top: 2.1 };
const SMALL_WINDOW = { sill: 1.65, top: 2.1, kind: "small" };
const frontWindow = (at, width) => ({ side: "front", at, width, ...WINDOW });
const bathWindow = (at) => ({ side: "back", at, width: 0.5, ...SMALL_WINDOW });

const livingSet = (w, d) => [
  { type: "rug", x: w / 2 - 0.2, z: d / 2 + 0.1, rot: 0, size: [1.8, 1.4] },
  { type: "sofa", x: 0.55, z: d / 2 + 0.1, rot: 90 },
  { type: "coffeeTable", x: w / 2 - 0.35, z: d / 2 + 0.1, rot: 90 },
  { type: "tv", x: w - 0.35, z: d / 2 + 0.1, rot: -90 },
];

export const LAYOUTS = Object.freeze({
  // You come in through the main door into a small entrance hall. Inside it: the bedroom's
  // own door on the left, the fridge nook straight ahead, the restroom's door on the right.
  single: {
    rooms: [
      {
        label: "room.bedroom",
        x: 0, z: 0, w: 4.0, d: 3.4, floor: "tile",
        doors: [{ side: "front", at: 2.75, width: 0.9, kind: "entrance" }],
        windows: [frontWindow(0.5, 1.2)],
        furniture: [
          ...bedroomSet(4.0).filter((item) => item.type !== "fridge"), // fridge is in the nook outside
          { type: "rug", x: 2.9, z: 2.75, rot: 0, size: [1.6, 1.0] },
          { type: "floorCushions", x: 3.66, z: 1.95, rot: -90, size: [1.3] },
        ],
      },
      {
        label: "room.fridgeNook",
        x: 4.0, z: 1.4, w: 1.1, d: 2.0, floor: "tile",
        walls: ["back"],
        doors: [],
        furniture: [{ type: "fridge", x: 0.55, z: 0.42, rot: 0 }],
      },
      {
        label: "room.restroom",
        x: 5.1, z: 1.4, w: 1.5, d: 2.0, floor: "bath",
        doors: [{ side: "front", at: 0.12, width: 0.7, kind: "outer" }],
        windows: [bathWindow(0.55)],
        furniture: [
          { type: "sink", x: 0.42, z: 0.34, rot: 0 },
          { type: "shower", x: 1.0, z: 0.52, rot: 0 },
          { type: "toilet", x: 1.1, z: 1.5, rot: -90 },
          { type: "heater", x: 1.2, z: 1.5, rot: -90 },
        ],
      },
      {
        // entrance hall in front of the three doors; its back side is their front walls
        x: 2.6, z: 3.4, w: 4.0, d: 1.2, floor: "tile",
        walls: ["front", "left", "right"],
        doors: [{ side: "front", at: 1.55, width: 0.9, kind: "main" }],
        furniture: [],
      },
    ],
  },

  two: {
    rooms: [
      {
        label: "room.living",
        x: 0, z: 0, w: 4.2, d: 3.6, floor: "tile",
        doors: [{ side: "front", at: 1.6, width: 0.9, kind: "entrance" }],
        windows: [frontWindow(0.3, 1.1)],
        furniture: livingSet(4.2, 3.6),
      },
      {
        label: "room.bedroom",
        x: 4.2, z: 0, w: 3.6, d: 3.6, floor: "tile",
        doors: [
          { side: "front", at: 1.3, width: 0.9, kind: "entrance" },
          { side: "right", at: 1.15, width: 0.7, kind: "inner" },
        ],
        windows: [frontWindow(2.45, 0.9)],
        furniture: bedroomSet(3.6),
      },
      {
        label: "room.washroom",
        x: 7.8, z: 0, w: 1.5, d: 2.0, floor: "bath",
        doors: [{ side: "left", at: 1.15, width: 0.7, kind: "inner" }],
        windows: [bathWindow(0.5)],
        furniture: restroomSet,
      },
    ],
  },

  three: {
    rooms: [
      {
        label: "room.washroom",
        x: -1.5, z: 0, w: 1.5, d: 2.0, floor: "bath",
        doors: [{ side: "right", at: 1.15, width: 0.7, kind: "inner" }],
        windows: [bathWindow(0.5)],
        furniture: restroomSet.map((item) => ({ ...item, x: 1.5 - item.x, rot: -item.rot })),
      },
      {
        label: "room.bedroom",
        x: 0, z: 0, w: 3.6, d: 3.6, floor: "tile",
        doors: [
          { side: "front", at: 1.3, width: 0.9, kind: "entrance" },
          { side: "left", at: 1.15, width: 0.7, kind: "inner" },
        ],
        windows: [frontWindow(2.45, 0.9)],
        // washroom door is on the left wall here, so the wardrobe moves to the right wall
        furniture: bedroomSet(3.6).map((item) =>
          item.type === "wardrobe" ? { ...item, x: 3.6 - 0.42, z: 2.2, rot: -90 } : item
        ),
      },
      {
        label: "room.living",
        x: 3.6, z: 0, w: 4.2, d: 3.6, floor: "tile",
        doors: [{ side: "front", at: 1.65, width: 0.9, kind: "entrance" }],
        windows: [frontWindow(2.85, 1.1)],
        furniture: livingSet(4.2, 3.6),
      },
      {
        label: "room.guest",
        x: 7.8, z: 0, w: 3.6, d: 3.6, floor: "tile",
        doors: [{ side: "front", at: 2.3, width: 0.9, kind: "entrance" }],
        windows: [frontWindow(0.8, 1.1)],
        furniture: bedroomSet(3.6),
      },
    ],
  },
});
