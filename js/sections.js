// Page sections built from data: the compound photo strip, FAQ, and the host & reviews section.
const Sections = (() => {
  "use strict";

  const { t, icon, escapeHtml, statusOf, commonVars } = UI;

  // --- "Around the house": every compound photo as a small thumbnail opening the viewer ---
  const renderCompoundStrip = (lang) =>
    galleryPhotos("compound")
      .map(
        (photo, index) => `
        <button type="button" class="strip__thumb" data-gallery="compound" data-index="${index}">
          <img src="${photoUrl(photo, "sm")}" alt="${escapeHtml(t(lang, `photo.${photo}`))}" loading="lazy">
        </button>`
      )
      .join("");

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
    renderCompoundStrip,
    availabilityText,
    renderFaq: (lang) => FAQ_ITEMS.map((item) => renderFaqItem(lang, item)).join(""),
    renderTrust,
  });
})();
