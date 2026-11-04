// Page sections built from data: the hero photo mosaic, FAQ, and the host & reviews section.
const Sections = (() => {
  "use strict";

  const { t, icon, escapeHtml, statusOf, commonVars } = UI;

  // --- Hero mosaic: real photos, each opening the photo viewer at that picture ---
  const renderHeroMosaic = (lang) => {
    const { packageId, photos } = SITE_CONFIG.heroPhotos;
    const pkg = PACKAGES.find((p) => p.id === packageId);
    if (!pkg) return "";
    return photos
      .filter((photo) => pkg.photos.includes(photo))
      .map(
        (photo, i) => `
        <button type="button" class="mosaic__item mosaic__item--${i + 1}" data-gallery="${pkg.id}" data-index="${pkg.photos.indexOf(photo)}">
          <img src="${photoUrl(photo, i === 0 ? "lg" : "sm")}" alt="${escapeHtml(t(lang, `photo.${photo}`))}"
               ${i === 0 ? 'fetchpriority="high"' : 'loading="lazy"'}>
        </button>`
      )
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
    availabilityText,
    renderFaq: (lang) => FAQ_ITEMS.map((item) => renderFaqItem(lang, item)).join(""),
    renderTrust,
  });
})();
