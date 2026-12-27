"use strict";

const menu = document.querySelector(".menu-toggle");
const header = document.querySelector(".top");

function setMenu(open) {
  menu.setAttribute("aria-expanded", String(open));
  menu.setAttribute("aria-label", open ? "Close menu" : "Open menu");
}

menu.addEventListener("click", () => setMenu(menu.getAttribute("aria-expanded") !== "true"));
document.addEventListener("click", event => {
  if (!menu.contains(event.target)) setMenu(false);
});
header.addEventListener("focusout", event => {
  if (!header.contains(event.relatedTarget)) setMenu(false);
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && menu.getAttribute("aria-expanded") === "true") {
    setMenu(false);
    menu.focus();
  }
});
window.matchMedia("(max-width: 960px)").addEventListener("change", () => setMenu(false));

// The homepage shortcut stays out of the way of the map and footer.
const floating = document.querySelector(".floating");
if (floating) {
  const actions = document.querySelector(".actions");
  const footer = document.querySelector("footer");
  const protectedAreas = [...document.querySelectorAll(".visit, .feedback a")];
  const updateShortcut = () => {
    const overlaps = protectedAreas.some(area => {
      const rect = area.getBoundingClientRect();
      return rect.right > innerWidth - 84 && rect.bottom > innerHeight - 100 && rect.top < innerHeight;
    });
    floating.hidden = overlaps || actions.getBoundingClientRect().bottom > header.offsetHeight ||
      footer.getBoundingClientRect().top < innerHeight;
  };
  window.addEventListener("scroll", updateShortcut, { passive: true });
  window.addEventListener("resize", updateShortcut);
  updateShortcut();
}

// Home and About Us share the same horizontal slideshow.
document.querySelectorAll(".hero-art, .gallery").forEach(carousel => {
  const viewport = carousel.querySelector(".stage") || carousel;
  const photos = [...viewport.querySelectorAll("img")];
  const controls = carousel.querySelector(".gallery-controls");
  const caption = carousel.querySelector("#caption");
  const counter = carousel.querySelector("#counter");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let index = 0;
  let playing = !reduced.matches;
  let timer;
  let touchStart;

  function schedule() {
    clearTimeout(timer);
    if (playing && !document.hidden && !touchStart) {
      timer = setTimeout(() => showPhoto(index + 1), 4000);
    }
  }

  function setPlaying(value) {
    playing = value;
    if (caption) caption.parentElement.setAttribute("aria-live", playing ? "off" : "polite");
    schedule();
  }

  function showPhoto(requested) {
    const next = (requested + photos.length) % photos.length;
    if (next !== index) {
      const outgoing = photos[index];
      const incoming = photos[next];
      photos.forEach(image => image.getAnimations().forEach(effect => effect.cancel()));
      outgoing.setAttribute("aria-hidden", "true");
      incoming.removeAttribute("aria-hidden");
      if (!reduced.matches) {
        const offset = requested > index ? 100 : -100;
        const timing = { duration: 800, easing: "ease" };
        outgoing.animate({ transform: ["translateX(0)", "translateX(" + (-offset) + "%)"] }, timing);
        incoming.animate({ transform: ["translateX(" + offset + "%)", "translateX(0)"] }, timing);
      }
      index = next;
      if (caption) {
        caption.textContent = incoming.dataset.caption;
        counter.textContent = String(index + 1).padStart(2, "0") + " / " + String(photos.length).padStart(2, "0");
      }
    }
    schedule();
  }

  carousel.addEventListener("keydown", event => {
    if (event.code === "Space" && event.target === viewport) {
      event.preventDefault();
      if (!event.repeat) setPlaying(!playing);
    }
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      setPlaying(false);
      showPhoto(index + (event.key === "ArrowRight" ? 1 : -1));
    }
  });
  viewport.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.button !== 0) return;
    touchStart = { x: event.clientX, y: event.clientY };
    viewport.setPointerCapture(event.pointerId);
    clearTimeout(timer);
  });
  viewport.addEventListener("pointerup", event => {
    if (!touchStart || !event.isPrimary) return;
    const dx = event.clientX - touchStart.x;
    const dy = event.clientY - touchStart.y;
    touchStart = null;
    if (Math.abs(dx) > 35 && Math.abs(dx) > Math.abs(dy)) {
      showPhoto(index + (dx < 0 ? 1 : -1));
    } else schedule();
  });
  viewport.addEventListener("lostpointercapture", () => {
    touchStart = null;
    schedule();
  });
  reduced.addEventListener("change", () => setPlaying(!reduced.matches));
  document.addEventListener("visibilitychange", schedule);
  if (controls) {
    controls.hidden = false;
    controls.querySelectorAll("[data-step]").forEach(button => {
      button.addEventListener("click", () => showPhoto(index + Number(button.dataset.step)));
    });
  }
  setPlaying(playing);
});

// Reveal the About Us sections once. The original text stays visible without JavaScript.
const sections = document.querySelectorAll(".about-page [data-reveal]");
if (sections.length && "IntersectionObserver" in window) {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const section = entry.target;
      observer.unobserve(section);
      if (reduceMotion.matches) continue;
      section.classList.add("revealed");
      const counters = [...section.querySelectorAll("[data-count]")].map(node => ({
        node, value: Number(node.textContent)
      }));
      if (!counters.length) continue;

      const start = performance.now();
      function count(now) {
        const progress = reduceMotion.matches ? 1 : Math.min(1, Math.max(0, now - start) / 900);
        const eased = 1 - (1 - progress) ** 3;
        for (const {node, value} of counters) node.textContent = Math.round(value * eased);
        if (progress < 1) requestAnimationFrame(count);
      }
      requestAnimationFrame(count);
    }
  }, { threshold: 0.1 });
  sections.forEach(section => observer.observe(section));
}

// Use the shop's local time, including on devices outside India.
const shopTime = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Kolkata", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23"
});
function isOpen(date) {
  const parts = Object.fromEntries(shopTime.formatToParts(date).map(part => [part.type, part.value]));
  const minutes = Number(parts.hour) * 60 + Number(parts.minute);
  if (parts.weekday === "Sun") return false;
  const start = parts.weekday === "Sat" ? 10 * 60 : 9 * 60 + 30;
  return minutes >= start && minutes < 18 * 60;
}
function updateHours() {
  const status = document.querySelector("#status");
  const open = isOpen(new Date());
  status.textContent = open ? "Open now" : "Closed";
  status.classList.toggle("open", open);
  status.hidden = false;
}
if (document.querySelector(".visit")) {
  updateHours();
  setInterval(updateHours, 30000);
  document.addEventListener("visibilitychange", updateHours);

  const mapButton = document.querySelector("#load-map");
  mapButton.hidden = false;
  mapButton.addEventListener("click", () => {
    const frame = document.createElement("iframe");
    frame.title = "HariSuresh Motor Rewinding Works, V nagar 2 Road no:14 Rationshop 8 opposite,rasipuram";
    frame.referrerPolicy = "no-referrer-when-downgrade";
    frame.allowFullscreen = true;
    frame.src = "https://www.google.com/maps?q=11.4638551,78.1953649&hl=en&z=18&output=embed";
    document.querySelector("#map-area").replaceChildren(frame);
    frame.focus({ preventScroll: true });
  });
}

document.querySelector("#year").textContent = new Date().getFullYear();
document.querySelectorAll("[data-dialog]").forEach(button => {
  const dialog = document.getElementById(button.dataset.dialog);
  button.addEventListener("click", () => dialog.showModal());
  dialog.addEventListener("click", event => {
    if (event.target === dialog) {
      const box = dialog.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right ||
          event.clientY < box.top || event.clientY > box.bottom) dialog.close();
    }
  });
});
