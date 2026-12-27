"use strict";

// Optional motion layer. Open any page with ?effects=off to compare the original.
(() => {
  if (new URLSearchParams(location.search).get("effects") === "off") {
    document.querySelectorAll('a[href$=".html"], a[href*=".html#"]').forEach(link => {
      const href = link.getAttribute("href");
      if (/^(index|services|about)\.html(?:#|$)/.test(href)) {
        link.setAttribute("href", href.replace(".html", ".html?effects=off"));
      }
    });
    return;
  }

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  const touch = window.matchMedia("(hover: none)");
  const logo = document.querySelector("header .brand img");
  const still = logo.getAttribute("src");
  const targets = document.querySelectorAll(
    ".years, .home-services, .reviews-heading, .reviews figure, .visit-info, .map-panel, .service-card, .benefits li, .workshop .gallery, .workshop-copy"
  );
  const effects = new Set();
  let observer;

  function playTool(card) {
    if (reduce.matches) return;
    const photo = card.querySelector(".service-photo");
    photo.classList.add("running");
  }

  document.querySelectorAll(".service-card").forEach(card => {
    const photo = card.querySelector(".service-photo");
    // Keep a tap as a normal WhatsApp link, including on the first touch.
    card.addEventListener("pointerenter", event => {
      if (event.pointerType === "mouse") playTool(card);
    });
    card.addEventListener("pointerdown", () => playTool(card), { passive: true });
    card.addEventListener("focus", () => {
      if (card.matches(":focus-visible")) playTool(card);
    });
    photo.addEventListener("animationend", event => {
      if (event.animationName === "service-demo") photo.classList.remove("running");
    });
  });

  function reveal(entries) {
    let delay = 0;
    for (const {target, isIntersecting} of entries) {
      if (!isIntersecting || reduce.matches) continue;
      observer.unobserve(target);
      const card = target.matches(".service-card");
      const slide = target.matches(".years, .gallery") ? "-16px" :
        target.matches(".map-panel, .home-services") ? "16px" : "0px";
      const start = slide === "0px" ? "0 22px" : slide + " 0";
      const animation = target.animate(
        [{ opacity: 0.2, translate: start }, { opacity: 1, translate: "0 0" }],
        { duration: 540, delay, easing: "cubic-bezier(.2,.72,.22,1)", fill: "backwards" }
      );
      effects.add(animation);
      animation.oncancel = () => effects.delete(animation);
      animation.onfinish = () => {
        effects.delete(animation);
        // Give touch devices a preview without requiring an extra tap.
        if (card && touch.matches) playTool(target);
      };
      delay = Math.min(delay + 85, 340);
    }
  }

  function syncMotion() {
    document.documentElement.classList.toggle("motion", !reduce.matches);
    if (reduce.matches) {
      observer?.disconnect();
      effects.forEach(animation => animation.cancel());
      document.querySelectorAll(".service-photo.running").forEach(photo => photo.classList.remove("running"));
      logo.setAttribute("src", still);
      return;
    }

    logo.setAttribute("src", "assets/hs-intro.svg");
    if ("IntersectionObserver" in window && Element.prototype.animate) {
      observer = new IntersectionObserver(reveal, { threshold: 0.08 });
      targets.forEach(target => observer.observe(target));
    }
  }

  reduce.addEventListener("change", syncMotion);
  syncMotion();
})();
