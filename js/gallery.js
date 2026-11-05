// Full-screen photo viewer. Opens from any element with data-gallery="<gallery id>" data-index="<n>",
// where the id is a rental package or a key of GALLERIES (see js/config.js).
(function () {
  "use strict";

  const SWIPE_THRESHOLD_PX = 40;

  const dialog = document.getElementById("lightbox");
  const image = document.getElementById("lightbox-img");
  const caption = document.getElementById("lightbox-caption");
  const counter = document.getElementById("lightbox-counter");

  let state = Object.freeze({ photos: [], index: 0 });

  const altText = (photo) => {
    const lang = document.documentElement.lang;
    const key = `photo.${photo}`;
    return STRINGS[lang]?.[key] ?? STRINGS.en[key] ?? "";
  };

  const show = (index) => {
    const count = state.photos.length;
    const wrapped = (index + count) % count;
    state = Object.freeze({ ...state, index: wrapped });
    const photo = state.photos[wrapped];
    image.src = photoUrl(photo, "lg");
    image.alt = altText(photo);
    caption.textContent = image.alt;
    counter.textContent = `${wrapped + 1} / ${count}`;
    // warm the cache for the next photo so swiping feels instant
    new Image().src = photoUrl(state.photos[(wrapped + 1) % count], "lg");
  };

  const open = (galleryId, index) => {
    const photos = galleryPhotos(galleryId);
    if (!photos.length) return;
    state = Object.freeze({ photos, index });
    show(index);
    dialog.showModal();
  };

  document.addEventListener("click", (event) => {
    const trigger = event.target.closest("[data-gallery]");
    if (trigger) open(trigger.dataset.gallery, Number(trigger.dataset.index) || 0);
  });

  dialog.addEventListener("click", (event) => {
    const step = event.target.closest("[data-lightbox-step]");
    if (step) {
      show(state.index + Number(step.dataset.lightboxStep));
      return;
    }
    if (event.target.closest("[data-lightbox-close]") || event.target === dialog) dialog.close();
  });

  dialog.addEventListener("keydown", (event) => {
    if (event.key === "ArrowRight") show(state.index + 1);
    if (event.key === "ArrowLeft") show(state.index - 1);
  });

  let touchStartX = null;
  dialog.addEventListener("touchstart", (event) => {
    touchStartX = event.touches[0].clientX;
  }, { passive: true });
  dialog.addEventListener("touchend", (event) => {
    if (touchStartX === null) return;
    const deltaX = event.changedTouches[0].clientX - touchStartX;
    touchStartX = null;
    if (Math.abs(deltaX) >= SWIPE_THRESHOLD_PX) show(state.index + (deltaX < 0 ? 1 : -1));
  });
})();
