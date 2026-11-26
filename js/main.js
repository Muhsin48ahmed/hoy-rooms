// Fills the page from SITE_CONFIG, PACKAGES and STRINGS, and handles the language switch.
// Rendering of cards and sections lives in cards.js and sections.js.
(function () {
  "use strict";

  const { DEFAULT_LANG, t, formatBirr, whatsappUrl, commonVars } = UI;
  const LANG_STORAGE_KEY = "site-lang";
  const ETHIOPIA_PHONE_DIGITS = 12; // 251 + 9 digits

  const isValidPhone = (digits) => /^\d{9,15}$/.test(digits);

  const formatPhone = (digits) => {
    if (digits.startsWith("251") && digits.length === ETHIOPIA_PHONE_DIGITS) {
      return `+251 ${digits.slice(3, 5)} ${digits.slice(5, 8)} ${digits.slice(8)}`;
    }
    return `+${digits}`;
  };

  // --- Language preference ---------------------------------------------------

  const readSavedLang = () => {
    try {
      return localStorage.getItem(LANG_STORAGE_KEY);
    } catch {
      return null;
    }
  };

  const saveLang = (lang) => {
    try {
      localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // Storage can be blocked (private mode); the switch still works for this visit.
    }
  };

  const initialLang = () => {
    const saved = readSavedLang();
    if (SUPPORTED_LANGS.includes(saved)) return saved;
    const browserLang = (navigator.language || "").slice(0, 2).toLowerCase();
    return SUPPORTED_LANGS.includes(browserLang) ? browserLang : DEFAULT_LANG;
  };

  // --- Filling the page ------------------------------------------------------

  const fill = (selector, apply) => document.querySelectorAll(selector).forEach(apply);

  const applyStaticText = (lang) => {
    fill("[data-i18n]", (el) => (el.textContent = t(lang, el.dataset.i18n, commonVars())));
    fill("[data-i18n-label]", (el) => el.setAttribute("aria-label", t(lang, el.dataset.i18nLabel)));
    fill("[data-i18n-alt]", (el) => (el.alt = t(lang, el.dataset.i18nAlt)));
  };

  const applyContactLinks = (lang) => {
    const generalUrl = whatsappUrl(t(lang, "wa.general"));
    fill("[data-whatsapp]", (el) => (el.href = generalUrl));
    fill("[data-call]", (el) => (el.href = `tel:+${SITE_CONFIG.phone}`));
  };

  const applyBusinessDetails = () => {
    const { lat, lng } = SITE_CONFIG.mapCoords;
    fill("[data-business-name]", (el) => (el.textContent = SITE_CONFIG.businessName));
    fill("[data-phone-display]", (el) => (el.textContent = formatPhone(SITE_CONFIG.phone)));
    fill("[data-location]", (el) => (el.textContent = SITE_CONFIG.location));
    fill("[data-map]", (el) => (el.src = `https://www.google.com/maps?q=${lat},${lng}&z=16&output=embed`));
    fill("[data-directions]", (el) => (el.href = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`));
    fill("[data-min-price]", (el) => (el.textContent = `$${Math.min(...PACKAGES.map((pkg) => pkg.priceUsd))}`));
    fill("[data-deposit]", (el) => (el.textContent = `${formatBirr(SITE_CONFIG.depositBirr)} birr`));
    fill("[data-year]", (el) => (el.textContent = String(new Date().getFullYear())));
  };

  const applyLang = (lang) => {
    document.documentElement.lang = lang;
    document.title = `${SITE_CONFIG.businessName} · ${t(lang, "meta.title")}`;
    applyStaticText(lang);
    applyContactLinks(lang);
    document.getElementById("hero-availability").textContent = Sections.availabilityText(lang);
    document.getElementById("compound-photos").innerHTML = Sections.renderCompoundStrip(lang);
    document.getElementById("compound-view-all").textContent = t(lang, "compound.viewAll", {
      count: galleryPhotos("compound").length,
    });
    document.getElementById("packages").innerHTML = Cards.render(lang);
    document.getElementById("faq-list").innerHTML = Sections.renderFaq(lang);
    const trust = Sections.renderTrust(lang);
    const trustSection = document.getElementById("trust");
    trustSection.hidden = !trust;
    document.getElementById("trust-content").innerHTML = trust;
    fill("[data-lang-option]", (btn) => btn.setAttribute("aria-pressed", String(btn.dataset.langOption === lang)));
  };

  // --- Start -----------------------------------------------------------------

  const checkConfig = () => {
    const problems = [
      !isValidPhone(SITE_CONFIG.phone) && "SITE_CONFIG.phone must be digits only, with country code",
      !isValidPhone(SITE_CONFIG.whatsapp) && "SITE_CONFIG.whatsapp must be digits only, with country code",
      !(Number.isFinite(SITE_CONFIG.mapCoords.lat) && Number.isFinite(SITE_CONFIG.mapCoords.lng)) &&
        "SITE_CONFIG.mapCoords needs numeric lat and lng",
      ...PACKAGES.filter(
        (pkg) => !["available", "taken"].includes(pkg.availability) && !/^\d{4}-\d{2}-\d{2}$/.test(pkg.availability)
      ).map((pkg) => `PACKAGES "${pkg.id}" availability must be "available", "taken" or a date like "2026-12-01"`),
      ...PACKAGES.filter((pkg) => !pkg.photos?.length && !pkg.cover3d && !pkg.units?.length).map(
        (pkg) => `PACKAGES "${pkg.id}" needs photos or a cover3d image`
      ),
    ].filter(Boolean);
    problems.forEach((problem) => console.error(`[site config] ${problem}`));
  };

  const start = () => {
    checkConfig();
    applyBusinessDetails();
    applyLang(initialLang());
    fill("[data-lang-option]", (btn) =>
      btn.addEventListener("click", () => {
        const lang = btn.dataset.langOption;
        saveLang(lang);
        applyLang(lang);
      })
    );
  };

  start();
})();
