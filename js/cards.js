// The rental cards: photos (or a 3D picture), icon chips, price, details and buttons.
// A package with `units` shows a gallery per unit and a "Unit 1 / Unit 2" switch.
const Cards = (() => {
  "use strict";

  const { t, hasText, icon, escapeHtml, whatsappUrl, formatDate, statusOf, commonVars } = UI;

  const GALLERY_PREVIEW_COUNT = 3; // cover + two side thumbnails
  const CHIP_ICONS = Object.freeze({
    bedroom1: "bed", bedroom2: "bed", living: "sofa", restroom: "bath", washroom: "bath",
    hotwater: "drop", fridge: "fridge", door: "door", doors: "door", separate: "home", units: "home",
  });

  // Which unit each multi-unit card is showing; survives re-rendering on a language switch.
  let shownUnit = {};

  // Cover photo plus side thumbnails; each opens the full-screen viewer (js/gallery.js).
  const renderGallery = (lang, galleryId, { hidden = false } = {}) => {
    const photos = galleryPhotos(galleryId);
    const count = photos.length;
    const items = photos.slice(0, GALLERY_PREVIEW_COUNT).map((photo, index) => {
      const isLast = index === GALLERY_PREVIEW_COUNT - 1;
      const badge =
        index === 0
          ? `<span class="media-tag">${icon("camera")}${escapeHtml(t(lang, "photos.count", { count }))}</span>`
          : isLast && count > GALLERY_PREVIEW_COUNT
            ? `<span class="gallery__more">+${count - GALLERY_PREVIEW_COUNT}</span>`
            : "";
      return `<button type="button" class="gallery__item" data-gallery="${galleryId}" data-index="${index}">
          <img src="${photoUrl(photo, "sm")}" alt="${escapeHtml(t(lang, `photo.${photo}`))}" width="576" height="720" loading="lazy">
          ${badge}
        </button>`;
    });
    return `<div class="gallery" role="group" data-unit-gallery="${galleryId}" ${hidden ? "hidden" : ""}
      aria-label="${escapeHtml(t(lang, "photos.open", { count }))}">${items.join("")}</div>`;
  };

  // A rental offered as several identical-layout units: one gallery per unit, and a switch between them.
  const renderUnits = (lang, pkg) => {
    const current = shownUnit[pkg.id] ?? pkg.units[0];
    const galleries = pkg.units.map((unit) => renderGallery(lang, unit, { hidden: unit !== current })).join("");
    const tabs = pkg.units
      .map(
        (unit, i) => `<button type="button" class="unit-switch__btn" data-unit-switch="${pkg.id}" data-unit="${unit}"
          aria-pressed="${unit === current}">${escapeHtml(t(lang, "unit.label", { n: i + 1 }))}</button>`
      )
      .join("");
    return `${galleries}<div class="unit-switch" role="group" aria-label="${escapeHtml(t(lang, "unit.choose"))}">${tabs}</div>`;
  };

  const showUnit = (button) => {
    const card = button.closest(".card");
    const unit = button.dataset.unit;
    shownUnit = { ...shownUnit, [button.dataset.unitSwitch]: unit };
    card.querySelectorAll("[data-unit-gallery]").forEach((el) => (el.hidden = el.dataset.unitGallery !== unit));
    card.querySelectorAll("[data-unit-switch]").forEach((el) => el.setAttribute("aria-pressed", String(el === button)));
  };

  document.addEventListener("click", (event) => {
    const button = event.target.closest("[data-unit-switch]");
    if (button) showUnit(button);
  });

  // Until a package has photos, a still of its 3D model stands in; tapping it opens the model.
  const render3dCover = (lang, pkg) => `
    <button type="button" class="cover3d" data-model3d="${pkg.id}">
      <img src="images/rooms/${pkg.cover3d}.webp" alt="${escapeHtml(t(lang, "cover3d.alt", { name: t(lang, `pkg.${pkg.id}.name`) }))}" width="800" height="570" loading="lazy">
      <span class="media-tag">${icon("cube")}${escapeHtml(t(lang, "cover3d.tag"))}</span>
    </button>`;

  const renderMedia = (lang, pkg) => {
    if (pkg.units?.length) return renderUnits(lang, pkg);
    return pkg.photos?.length ? renderGallery(lang, pkg.id) : render3dCover(lang, pkg);
  };

  const renderStatus = (lang, status) => {
    const label =
      status.kind === "from" ? t(lang, "status.from", { date: formatDate(lang, status.date) }) : t(lang, `status.${status.kind}`);
    return `<span class="status status--${status.kind}"><i aria-hidden="true"></i>${escapeHtml(label)}</span>`;
  };

  const renderChips = (lang, pkg) =>
    `<ul class="chips">${pkg.chips
      .map((chip) => `<li>${icon(CHIP_ICONS[chip])}${escapeHtml(t(lang, `chip.${chip}`))}</li>`)
      .join("")}</ul>`;

  const renderDetails = (lang, pkg) => `
    <details class="card__details">
      <summary>${escapeHtml(t(lang, "card.details"))}${icon("plus")}</summary>
      <ul class="checklist">
        ${pkg.features.map((key) => `<li>${icon("check")}${escapeHtml(t(lang, key, commonVars()))}</li>`).join("")}
      </ul>
    </details>`;

  const renderCard = (lang, pkg) => {
    const name = t(lang, `pkg.${pkg.id}.name`);
    const status = statusOf(pkg);
    const message = t(lang, status.isFree ? "wa.package" : "wa.waitlist", { name, price: pkg.priceUsd });
    const ctaLabel = t(lang, status.isFree ? "cta.ask" : "cta.askWhenFree");
    const isLargest = pkg === PACKAGES[PACKAGES.length - 1];
    const descKey = `pkg.${pkg.id}.desc`;
    return `
      <article class="card${isLargest ? " card--featured" : ""}">
        <div class="card__media">
          ${renderStatus(lang, status)}
          ${renderMedia(lang, pkg)}
        </div>
        <div class="card__body">
          <div class="card__head">
            <h3 class="card__title">${escapeHtml(name)}</h3>
            ${isLargest ? `<span class="card__badge">${escapeHtml(t(lang, "popular"))}</span>` : ""}
          </div>
          <p class="card__tag">${escapeHtml(t(lang, `pkg.${pkg.id}.tag`))}</p>
          <p class="card__price"><strong>$${pkg.priceUsd}</strong><span>${escapeHtml(t(lang, "perMonth"))}</span></p>
          ${renderChips(lang, pkg)}
          ${hasText(lang, descKey) ? `<p class="card__desc">${escapeHtml(t(lang, descKey))}</p>` : ""}
          ${renderDetails(lang, pkg)}
          <div class="card__actions">
            <button type="button" class="btn btn--ghost btn--icon" data-model3d="${pkg.id}" aria-label="${escapeHtml(t(lang, "cta.view3d"))}">
              ${icon("cube")}<span>3D</span>
            </button>
            <a class="btn btn--whatsapp" href="${whatsappUrl(message)}" target="_blank" rel="noopener">
              ${icon("chat")}<span>${escapeHtml(ctaLabel)}</span>
            </a>
          </div>
        </div>
      </article>`;
  };

  return Object.freeze({
    render: (lang) => PACKAGES.map((pkg) => renderCard(lang, pkg)).join(""),
  });
})();
