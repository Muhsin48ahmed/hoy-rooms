// Gently fades sections in as they scroll into view. Everything stays visible without JavaScript,
// or for people who ask their device for less motion.
(function () {
  "use strict";

  const VISIBLE_SHARE = 0.12; // how much of an element must be on screen before it appears
  const elements = document.querySelectorAll(".reveal");
  const prefersLessMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const showAll = () => elements.forEach((el) => el.classList.add("is-visible"));

  if (prefersLessMotion || !("IntersectionObserver" in window)) {
    showAll();
    return;
  }

  // What's on screen when the page opens shows straight away; only what you scroll to fades in.
  const isOnScreen = (el) => el.getBoundingClientRect().top < window.innerHeight;
  elements.forEach((el) => {
    if (isOnScreen(el)) el.classList.add("is-visible");
  });

  const observer = new IntersectionObserver(
    (entries) => {
      entries
        .filter((entry) => entry.isIntersecting)
        .forEach((entry) => {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        });
    },
    { threshold: VISIBLE_SHARE }
  );
  elements.forEach((el) => {
    if (!el.classList.contains("is-visible")) observer.observe(el);
  });
})();
