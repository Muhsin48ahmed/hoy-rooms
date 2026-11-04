// Small helpers shared by the page scripts (cards.js, sections.js, main.js).
const UI = (() => {
  "use strict";

  const DEFAULT_LANG = "en";

  const t = (lang, key, vars = {}) => {
    const template = STRINGS[lang]?.[key] ?? STRINGS[DEFAULT_LANG][key] ?? key;
    return template.replace(/\{(\w+)\}/g, (match, name) => (name in vars ? String(vars[name]) : match));
  };

  const hasText = (lang, key) => key in STRINGS[lang] || key in STRINGS[DEFAULT_LANG];

  const icon = (name) => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"></use></svg>`;

  const escapeHtml = (text) => String(text).replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);

  const formatBirr = (amount) => amount.toLocaleString("en-US");

  const whatsappUrl = (message) => `https://wa.me/${SITE_CONFIG.whatsapp}?text=${encodeURIComponent(message)}`;

  const formatDate = (lang, isoDate) =>
    new Date(`${isoDate}T00:00:00`).toLocaleDateString(lang === "so" ? "so-SO" : "en-GB", { day: "numeric", month: "long" });

  // availability is "available", "taken", or an ISO date ("2026-12-01") meaning free from then
  const statusOf = (pkg) => {
    if (pkg.availability === "available") return { kind: "available", isFree: true };
    if (pkg.availability === "taken") return { kind: "taken", isFree: false };
    return { kind: "from", isFree: false, date: pkg.availability };
  };

  // Text a translated string can refer to, e.g. "{deposit} birr".
  const commonVars = () => ({ deposit: formatBirr(SITE_CONFIG.depositBirr) });

  return Object.freeze({ DEFAULT_LANG, t, hasText, icon, escapeHtml, formatBirr, whatsappUrl, formatDate, statusOf, commonVars });
})();
