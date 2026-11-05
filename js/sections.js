// Page sections built from data: the hero photo mosaic, FAQ, and the host & reviews section.
const Sections = (() => {
  "use strict";

  const { t, icon, escapeHtml, statusOf, commonVars } = UI;

  const COMPOUND_PREVIEW_COUNT = 5; // one large + four small fills the grid exactly

  // A photo button that opens the viewer at that picture of its gallery.
  const photoButton = (lang, galleryId, photo, { className, size, eager = false, overlay = "" }) => `
    <button type="button" class="${className}" data-gallery="${galleryId}" data-index="${galleryPhotos(galleryId).indexOf(photo)}">
      <img src="${photoUrl(photo, size)}" alt="${escapeHtml(t(lang, `photo.${photo}`))}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'}>
      ${overlay}
    </button>`;

  // --- Hero mosaic: real photos of the compound and rooms ---
  const renderHeroMosaic = (lang) =>
    SITE_CONFIG.heroPhotos
      .filter(({ gallery, photo }) => galleryPhotos(gallery).includes(photo))
      .map(({ gallery, photo }, i) =>
        photoButton(lang, gallery, photo, { className: `mosaic__item mosaic__item--${i + 1}`, size: i === 0 ? "lg" : "sm", eager: i === 0 })
      )
      .join("");

  // --- "Around the house": the compound gallery; the last tile shows how many more there are ---
  const renderCompound = (lang) => {
    const photos = galleryPhotos("compound");
    const hidden = photos.length - COMPOUND_PREVIEW_COUNT;
    return photos
      .slice(0, COMPOUND_PREVIEW_COUNT)
      .map((photo, i) => {
        const isLast = i === COMPOUND_PREVIEW_COUNT - 1;
        const overlay = isLast && hidden > 0 ? `<span class="gallery__more">+${hidden}</span>` : "";
        return photoButton(lang, "compound", photo, { className: "compound__item", size: i === 0 ? "lg" : "sm", overlay });
      })
      .join("");
  };

  const availabilityText = (lang) => {
    const free = PACKAGES.filter((pkg) => statusOf(pkg).isFree).length;
    return free > 0 ? t(lang, "status.count", { count: free, total: PACKAGES.length }) : t(lang, "status.none");
  };

  // --- FAQ ---
  const renderFaqItem = (lang, item) => {
    const points = item.points
      ? `<ul class="faq__points">${item.points
          .map((point) => `<li>${escapeHtml(t(lang, `faq.${item.id}.${point}`))}</li>`)
          .join("")}</ul>`
      : "";
    return `
      <details class="faq__item">
        <summary>${escapeHtml(t(lang, `faq.${item.id}.q`))}${icon("plus")}</summary>
        <div class="faq__answer"><p>${escapeHtml(t(lang, `faq.${item.id}.a`, commonVars()))}</p>${points}</div>
      </details>`;
  };

  // --- Host & reviews: only shown once SITE_CONFIG has real content for them ---
  const pick = (lang, value) => (typeof value === "string" ? value : value?.[lang] ?? value?.en ?? "");

  const renderHost = (lang, host) => `
    <div class="host">
      ${host.photo ? `<img class="host__photo" src="${escapeHtml(host.photo)}" alt="${escapeHtml(host.name)}" width="160" height="160" loading="lazy">` : ""}
      <div>
        <h2>${escapeHtml(t(lang, "host.title"))}</h2>
        <p class="host__name">${escapeHtml(host.name)}</p>
        <p class="host__text">${escapeHtml(pick(lang, host.text))}</p>
      </div>
    </div>`;

  const renderReviews = (lang, reviews) => `
    <h2 class="reviews__title">${escapeHtml(t(lang, "reviews.title"))}</h2>
    <div class="reviews">
      ${reviews
        .map(
          (review) => `
        <figure class="review">
          <blockquote>“${escapeHtml(pick(lang, review.quote))}”</blockquote>
          <figcaption>${escapeHtml(review.name)}${review.stay ? ` · ${escapeHtml(pick(lang, review.stay))}` : ""}</figcaption>
        </figure>`
        )
        .join("")}
    </div>`;

  const renderTrust = (lang) => {
    const host = SITE_CONFIG.host;
    const reviews = SITE_CONFIG.reviews ?? [];
    const parts = [host?.name ? renderHost(lang, host) : "", reviews.length ? renderReviews(lang, reviews) : ""];
    return parts.join("");
  };

  return Object.freeze({
    renderHeroMosaic,
    renderCompound,
    availabilityText,
    renderFaq: (lang) => FAQ_ITEMS.map((item) => renderFaqItem(lang, item)).join(""),
    renderTrust,
  });
})();
