// "View in 3D" window. The 3D code (js/3d/, plus three.js from the CDN) is only downloaded
// the first time someone opens a model, so the page itself stays light on mobile data.
(function () {
  "use strict";

  const dialog = document.getElementById("model3d");
  const stage = document.getElementById("model3d-stage");
  const title = document.getElementById("model3d-title");
  const status = document.getElementById("model3d-status");
  const modeButton = document.getElementById("model3d-mode");
  const modeLabel = document.getElementById("model3d-mode-label");
  const hint = document.getElementById("model3d-hint");
  const PAD_KEYS = ["forward", "backward", "turnLeft", "turnRight"];
  const ROOM_KEYS = ["room.bedroom", "room.ensuite", "room.restroom", "room.guest", "room.living", "room.washroom", "room.fridgeNook"];

  let viewerModule = null; // promise, cached after the first load
  let current = null;
  let mode = "top"; // "top" = seen from above, "walk" = walking inside

  const text = (key, vars = {}) => {
    const lang = document.documentElement.lang;
    const template = STRINGS[lang]?.[key] ?? STRINGS.en[key] ?? key;
    return template.replace(/\{(\w+)\}/g, (match, name) => (name in vars ? String(vars[name]) : match));
  };

  const setStatus = (message, isError = false) => {
    status.textContent = message;
    status.hidden = !message;
    status.classList.toggle("model3d__status--error", isError);
  };

  // The button offers the other view; the hint explains the current one.
  const showMode = (next) => {
    mode = next;
    const isWalk = mode === "walk";
    modeLabel.textContent = text(isWalk ? "model.top" : "model.walk");
    modeButton.querySelector("use").setAttribute("href", isWalk ? "#i-cube" : "#i-walk");
    hint.textContent = text(isWalk ? "model.walkHint" : "model.hint");
  };

  const loadViewer = () => {
    viewerModule ??= import(new URL("js/3d/viewer.js", document.baseURI).href);
    return viewerModule;
  };

  // The dialog's "close" event fires a moment after close(), so always clear the old model here
  // rather than relying on that event alone.
  const unmount = () => {
    current?.dispose();
    current = null;
  };

  let openRequest = 0;

  const open = async (packageId) => {
    unmount();
    const request = ++openRequest;
    showMode("top");
    modeButton.hidden = true;
    title.textContent = text("model.title", { name: text(`pkg.${packageId}.name`) });
    setStatus(text("model.loading"));
    if (!dialog.open) dialog.showModal();
    try {
      const { mountModel } = await loadViewer();
      if (!dialog.open || request !== openRequest) return; // closed, or another model requested meanwhile
      unmount();
      const labels = {
        rooms: Object.fromEntries(ROOM_KEYS.map((key) => [key, text(key)])),
        door: text("model.door"),
        main: text("model.main"),
        ...Object.fromEntries(PAD_KEYS.map((key) => [key, text(`model.${key}`)])),
      };
      current = mountModel(stage, packageId, labels);
      modeButton.hidden = false;
      setStatus("");
    } catch (error) {
      viewerModule = null; // allow a retry next time
      console.error("[3D viewer] failed to load", error);
      setStatus(text("model.error"), true);
    }
  };

  document.addEventListener("click", (event) => {
    const trigger = event.target.closest("[data-model3d]");
    if (trigger) open(trigger.dataset.model3d);
  });

  modeButton.addEventListener("click", () => {
    if (!current) return;
    const next = mode === "top" ? "walk" : "top";
    current.setMode(next);
    showMode(next);
  });

  dialog.addEventListener("click", (event) => {
    if (event.target.closest("[data-model3d-close]") || event.target === dialog) dialog.close();
  });
  dialog.addEventListener("close", () => {
    if (!dialog.open) unmount();
  });
})();
