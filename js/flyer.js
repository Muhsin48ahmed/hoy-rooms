// Fills the printable flyer from js/config.js and draws the WhatsApp QR code.
(function () {
  "use strict";

  // The message a renter's WhatsApp opens with, so she knows they came from the flyer.
  // Kept short: a shorter link makes a simpler QR code that scans more reliably from paper.
  const FLYER_MESSAGE = "Salaan! I saw the Hoy Rooms flyer.";
  const QR_ERROR_CORRECTION = "M"; // survives a little smudging or folding
  const PACKAGE_NAMES = Object.freeze({
    single: ["One Room", "Hal Qol"],
    two: ["Two-Bedroom", "Laba Qol"],
    three: ["Three-Bedroom", "Saddex Qol"],
  });

  const localPhone = (digits) => {
    const local = digits.startsWith("251") ? `0${digits.slice(3)}` : digits;
    return local.replace(/^(\d{4})(\d{3})(\d+)$/, "$1 $2 $3");
  };

  const priceRow = (pkg) => {
    const [en, so] = PACKAGE_NAMES[pkg.id] ?? [pkg.id, ""];
    return `<tr><th>${en} · <span class="so">${so}</span></th><td>$${pkg.priceUsd}</td></tr>`;
  };

  const drawQr = (target, url) => {
    if (typeof qrcode !== "function") {
      target.textContent = url; // QR library didn't load (offline): print the link instead
      target.classList.add("qr--fallback");
      console.error("[flyer] QR library failed to load");
      return;
    }
    const code = qrcode(0, QR_ERROR_CORRECTION);
    code.addData(url);
    code.make();
    target.innerHTML = code.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
  };

  document.querySelector("#prices tbody").innerHTML = PACKAGES.map(priceRow).join("");
  document.getElementById("deposit").textContent = `${SITE_CONFIG.depositBirr.toLocaleString("en-US")} birr`;
  document.getElementById("phone").textContent = localPhone(SITE_CONFIG.phone);
  drawQr(document.getElementById("qr"), `https://wa.me/${SITE_CONFIG.whatsapp}?text=${encodeURIComponent(FLYER_MESSAGE)}`);
  document.getElementById("print").addEventListener("click", () => window.print());
})();
