// Business details. Edit these values — everything on the site reads from here.
// Phone numbers: country code + number, digits only (Ethiopia is 251).
const SITE_CONFIG = Object.freeze({
  businessName: "Hoy Rooms",
  phone: "251966869416", // 0966 869 416
  whatsapp: "251966869416",
  location: "Jigjiga, Ethiopia", // add the neighbourhood if wanted, e.g. "Kebele 05, Jigjiga"
  mapCoords: Object.freeze({ lat: 9.340519, lng: 42.8160837 }),
  depositBirr: 10000,

  // "Meet your host" and tenant reviews stay hidden until these are filled in with real content.
  // host: { name: "…", photo: "images/host.webp", text: { en: "…", so: "…" } }
  host: null,
  // reviews: [{ quote: { en: "…", so: "…" }, name: "Amina", stay: { en: "One Room, 2025", so: "…" } }]
  reviews: Object.freeze([]),
});

// Room packages. Prices are monthly, in US dollars.
// `availability`: "available", "taken", or the date it becomes free, e.g. "2026-12-01".
// `chips` are the short icon labels on each card (chip.<name> in content.js);
// `features` are the full list under "Everything included" (keys in content.js).
// `photos` are files in images/rooms/ (first one is the cover). Until a package has photos,
// `cover3d` is a still picture of its 3D model (images/rooms/<name>.webp). A package offered as
// several units lists them in `units` (keys of GALLERIES), and the card gets a unit switch.
const PACKAGES = Object.freeze([
  {
    id: "single",
    priceUsd: 150,
    availability: "taken",
    photos: ["single-1", "single-2", "single-3", "single-4", "single-7", "single-5", "single-6"],
    chips: ["bedroom1", "restroom", "hotwater", "fridge", "door"],
    features: ["single.f1", "single.f2", "single.f3", "single.f4", "single.f5", "single.f6"],
  },
  {
    id: "two",
    priceUsd: 260,
    availability: "available",
    cover3d: "two-3d",
    chips: ["bedroom1", "washroom", "living", "hotwater", "fridge", "separate"],
    features: ["two.f1", "two.hotwater", "two.fridge", "two.f2", "two.f3"],
  },
  {
    id: "three",
    priceUsd: 360,
    availability: "taken", // both units occupied
    units: ["three-a", "three-b"], // two units with the same layout, each with its own photos
    chips: ["units", "bedroom2", "washroom", "living", "hotwater", "fridge", "doors"],
    features: ["three.f1", "three.hotwater", "three.f2", "three.fridge", "three.f3", "three.f4"],
  },
]);

// Photo sets that aren't a rental, e.g. the compound shown in "Around the house".
const GALLERIES = Object.freeze({
  "three-a": Object.freeze(["three-a-1", "three-a-2", "three-a-3", "three-a-4", "three-a-5", "three-a-6", "three-a-7", "three-a-8"]),
  "three-b": Object.freeze(["three-b-1", "three-b-2", "three-b-3", "three-b-4", "three-b-5", "three-b-6", "three-b-7"]),
  compound: Object.freeze(["compound-1", "compound-2", "compound-3", "compound-4", "compound-5", "compound-6"]),
});

// Each photo exists in two sizes: "sm" (cards) and "lg" (full-screen viewer).
const photoUrl = (photo, size) => `images/rooms/${photo}-${size}.webp`;

// The photos of a gallery: a rental's own photos, or one of GALLERIES.
const galleryPhotos = (id) => PACKAGES.find((pkg) => pkg.id === id)?.photos ?? GALLERIES[id] ?? [];
