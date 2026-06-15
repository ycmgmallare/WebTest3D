/* =========================================================
   Tester Smart Watch Pro — scroll-driven dissection
   Canvas frame scrub · Lenis · GSAP ScrollTrigger
   ========================================================= */

const FRAME_COUNT = 121;                 // frames/frame_0001..0121.webp
const FRAME_PATH = (i) =>
  "frames/frame_" + String(i + 1).padStart(4, "0") + ".webp";
const IMAGE_SCALE = 0.86;                // padded-cover sweet spot
const FRAME_SPEED = 2.0;                 // dissection completes by ~50% scroll

const prefersReduced =
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d", { alpha: false });
const scrollContainer = document.getElementById("scroll-container");
const heroSection = document.getElementById("hero");
const canvasWrap = document.querySelector(".canvas-wrap");

let frames = [];
let currentFrame = -1;
let bgColor = "#000000";

gsap.registerPlugin(ScrollTrigger);

/* ---------------- Canvas sizing ---------------- */
function sizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = window.innerWidth * dpr;
  canvas.height = window.innerHeight * dpr;
  canvas.style.width = window.innerWidth + "px";
  canvas.style.height = window.innerHeight + "px";
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
sizeCanvas();

/* ---------------- Background sampling ---------------- */
function sampleBgColor(img) {
  try {
    const s = document.createElement("canvas");
    s.width = s.height = 8;
    const sctx = s.getContext("2d");
    sctx.drawImage(img, 0, 0, 8, 8);
    const corners = [
      sctx.getImageData(0, 0, 1, 1).data,
      sctx.getImageData(7, 0, 1, 1).data,
      sctx.getImageData(0, 7, 1, 1).data,
      sctx.getImageData(7, 7, 1, 1).data,
    ];
    let r = 0, g = 0, b = 0;
    corners.forEach((c) => { r += c[0]; g += c[1]; b += c[2]; });
    r = Math.round(r / 4); g = Math.round(g / 4); b = Math.round(b / 4);
    bgColor = `rgb(${r},${g},${b})`;
  } catch (e) { /* CORS-safe: keep last bgColor */ }
}

/* ---------------- Draw a frame (padded cover) ---------------- */
function drawFrame(index) {
  const img = frames[index];
  if (!img || !img.complete) return;
  const cw = window.innerWidth;
  const ch = window.innerHeight;
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  const scale = Math.max(cw / iw, ch / ih) * IMAGE_SCALE;
  const dw = iw * scale, dh = ih * scale;
  const dx = (cw - dw) / 2, dy = (ch - dh) / 2;

  if (index % 20 === 0) sampleBgColor(img);
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, cw, ch);
  ctx.drawImage(img, dx, dy, dw, dh);
}

/* ---------------- Preloader (two-phase) ---------------- */
const loader = document.getElementById("loader");
const loaderBar = document.getElementById("loader-bar");
const loaderPercent = document.getElementById("loader-percent");

function loadImage(i) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = img.onerror = () => resolve(img);
    img.src = FRAME_PATH(i);
    frames[i] = img;
  });
}

async function preload() {
  let loaded = 0;
  const setProgress = () => {
    const pct = Math.round((loaded / FRAME_COUNT) * 100);
    loaderBar.style.width = pct + "%";
    loaderPercent.textContent = pct + "%";
  };

  // Phase 1: first 10 frames for instant first paint
  const firstBatch = Math.min(10, FRAME_COUNT);
  for (let i = 0; i < firstBatch; i++) {
    await loadImage(i);
    loaded++; setProgress();
  }
  drawFrame(0);

  // Phase 2: remaining frames in parallel
  await Promise.all(
    Array.from({ length: FRAME_COUNT - firstBatch }, (_, k) =>
      loadImage(firstBatch + k).then(() => { loaded++; setProgress(); })
    )
  );

  finishLoading();
}

function finishLoading() {
  drawFrame(0);
  loader.classList.add("is-done");
  document.body.classList.add("loaded");
  setTimeout(() => { loader.style.display = "none"; }, 700);
  ScrollTrigger.refresh();
}

/* ---------------- Lenis smooth scroll ---------------- */
let lenis = null;
if (window.Lenis && !prefersReduced) {
  lenis = new Lenis({
    duration: 1.15,
    easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    smoothWheel: true,
  });
  lenis.on("scroll", ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
}

/* ---------------- Frame-to-scroll binding ---------------- */
function initFrameScrub() {
  ScrollTrigger.create({
    trigger: scrollContainer,
    start: "top top",
    end: "bottom bottom",
    scrub: true,
    onUpdate: (self) => {
      const accelerated = Math.min(self.progress * FRAME_SPEED, 1);
      const index = Math.min(
        Math.floor(accelerated * FRAME_COUNT),
        FRAME_COUNT - 1
      );
      if (index !== currentFrame) {
        currentFrame = index;
        requestAnimationFrame(() => drawFrame(currentFrame));
      }
    },
  });
}

/* ---------------- Circle-wipe hero reveal ---------------- */
function initHeroTransition() {
  ScrollTrigger.create({
    trigger: scrollContainer,
    start: "top top",
    end: "bottom bottom",
    scrub: true,
    onUpdate: (self) => {
      const p = self.progress;
      heroSection.style.opacity = Math.max(0, 1 - p * 14);
      const wipe = Math.min(1, Math.max(0, (p - 0.005) / 0.06));
      const radius = wipe * 78;
      canvasWrap.style.clipPath = `circle(${radius}% at 50% 50%)`;
    },
  });
}

/* ---------------- Section animations ---------------- */
function setupSectionAnimation(section) {
  const type = section.dataset.animation;
  const persist = section.dataset.persist === "true";
  const enter = parseFloat(section.dataset.enter) / 100;
  const leave = parseFloat(section.dataset.leave) / 100;
  const children = section.querySelectorAll(
    ".section-label, .section-heading, .section-body, .pdp-price, .pdp-finishes, .finish-line, .pdp-actions, .stat"
  );

  const tl = gsap.timeline({ paused: true });
  switch (type) {
    case "fade-up":
      tl.from(children, { y: 50, opacity: 0, stagger: 0.1, duration: 0.9, ease: "power3.out" });
      break;
    case "slide-left":
      tl.from(children, { x: -90, opacity: 0, stagger: 0.13, duration: 0.9, ease: "power3.out" });
      break;
    case "slide-right":
      tl.from(children, { x: 90, opacity: 0, stagger: 0.13, duration: 0.9, ease: "power3.out" });
      break;
    case "scale-up":
      tl.from(children, { scale: 0.85, opacity: 0, stagger: 0.12, duration: 1.0, ease: "power2.out" });
      break;
    case "stagger-up":
      tl.from(children, { y: 60, opacity: 0, stagger: 0.14, duration: 0.8, ease: "power3.out" });
      break;
    case "clip-reveal":
      tl.from(children, { clipPath: "inset(100% 0 0 0)", opacity: 0, stagger: 0.14, duration: 1.1, ease: "power4.inOut" });
      break;
    default:
      tl.from(children, { y: 40, opacity: 0, stagger: 0.12, duration: 0.9, ease: "power3.out" });
  }

  let played = false;
  ScrollTrigger.create({
    trigger: scrollContainer,
    start: "top top",
    end: "bottom bottom",
    scrub: true,
    onUpdate: (self) => {
      const p = self.progress;
      const visible = p >= enter && p <= (persist ? 1.1 : leave);
      if (visible) {
        section.classList.add("is-active");
        if (!played) { tl.play(); played = true; }
      } else {
        section.classList.remove("is-active");
        if (played && !persist) { tl.reverse(); played = false; }
      }
    },
  });
}

/* ---------------- Counters ---------------- */
function setupCounters() {
  document.querySelectorAll(".stat-number").forEach((el) => {
    const target = parseFloat(el.dataset.count);
    const dec = parseInt(el.dataset.dec || "0", 10);
    let done = false;
    ScrollTrigger.create({
      trigger: scrollContainer,
      start: "top top",
      end: "bottom bottom",
      scrub: true,
      onUpdate: (self) => {
        const p = self.progress;
        if (p >= 0.72 && !done) {
          done = true;
          gsap.fromTo(el, { innerText: 0 }, {
            innerText: target, duration: 1.6, ease: "power1.out",
            snap: { innerText: dec === 0 ? 1 : 0.1 },
            onUpdate: function () {
              el.textContent = parseFloat(el.innerText).toFixed(dec);
            },
          });
        } else if (p < 0.66 && done) {
          done = false; el.textContent = (0).toFixed(dec);
        }
      },
    });
  });
}

/* ---------------- Dark overlay ---------------- */
function initDarkOverlay() {
  const overlay = document.getElementById("dark-overlay");
  const statsSection = document.querySelector(".section-stats");
  if (!statsSection) return;
  const enter = parseFloat(statsSection.dataset.enter) / 100;
  const leave = parseFloat(statsSection.dataset.leave) / 100;
  const fade = 0.05;
  ScrollTrigger.create({
    trigger: scrollContainer,
    start: "top top",
    end: "bottom bottom",
    scrub: true,
    onUpdate: (self) => {
      const p = self.progress;
      let o = 0;
      if (p >= enter - fade && p <= enter) o = ((p - (enter - fade)) / fade) * 0.9;
      else if (p > enter && p < leave) o = 0.9;
      else if (p >= leave && p <= leave + fade) o = 0.9 * (1 - (p - leave) / fade);
      overlay.style.opacity = o;
    },
  });
}

/* ---------------- Marquee drift ---------------- */
function initMarquee() {
  document.querySelectorAll(".marquee-wrap").forEach((el) => {
    const speed = parseFloat(el.dataset.scrollSpeed) || -22;
    gsap.to(el.querySelector(".marquee-text"), {
      xPercent: speed, ease: "none",
      scrollTrigger: {
        trigger: scrollContainer, start: "top top", end: "bottom bottom", scrub: true,
      },
    });
    // fade in/out across the journey
    ScrollTrigger.create({
      trigger: scrollContainer, start: "top top", end: "bottom bottom", scrub: true,
      onUpdate: (self) => {
        const p = self.progress;
        el.style.opacity = p > 0.08 && p < 0.92 ? 1 : 0;
      },
    });
  });
}

/* ---------------- Hero word reveal ---------------- */
function heroReveal() {
  const words = document.querySelectorAll(".hero-heading .word");
  if (prefersReduced) return;
  gsap.set(words, { yPercent: 110 });
  gsap.to(words, { yPercent: 0, duration: 1.1, ease: "power4.out", stagger: 0.12, delay: 0.15 });
  gsap.fromTo(".hs-eyebrow, .hs-tagline, .hero-scroll",
    { opacity: 0, y: 22 },
    { opacity: 1, y: 0, duration: 0.9, ease: "power3.out", stagger: 0.12, delay: 0.45 });
}

/* ---------------- Hand off fixed layers to spec strip ---------------- */
function initHandoff() {
  const specs = document.querySelector(".specs");
  if (!specs) return;
  ScrollTrigger.create({
    trigger: specs,
    start: "top 85%",
    onEnter: () => document.body.classList.add("past-dissect"),
    onLeaveBack: () => document.body.classList.remove("past-dissect"),
  });
}

/* ---------------- Nav stuck ---------------- */
function initNav() {
  const nav = document.getElementById("nav");
  const update = () => nav.classList.toggle("is-stuck", window.scrollY > 40);
  update();
  window.addEventListener("scroll", update, { passive: true });
}

/* ---------------- Configure / reserve handlers ---------------- */
function initReserve() {
  const swatches = document.querySelectorAll(".swatch");
  const finishName = document.getElementById("finishName");
  swatches.forEach((s) =>
    s.addEventListener("click", () => {
      swatches.forEach((x) => x.classList.remove("is-active"));
      s.classList.add("is-active");
      finishName.textContent = s.dataset.name;
    })
  );
  const reserve = document.getElementById("reserveBtn");
  if (reserve) {
    reserve.addEventListener("click", () => {
      reserve.innerHTML = "Reserved ✓";
      reserve.style.background = "var(--accent)";
      reserve.style.color = "#00141a";
    });
  }
}

/* ---------------- Reduced-motion static fallback ---------------- */
async function staticFallback() {
  await loadImage(Math.floor(FRAME_COUNT * 0.5));
  drawFrame(Math.floor(FRAME_COUNT * 0.5));
  loader.style.display = "none";
  document.body.classList.add("loaded", "no-scrub");
  canvasWrap.style.clipPath = "none";
  heroSection.style.opacity = 1;
  document.querySelectorAll(".scroll-section").forEach((s) => s.classList.add("is-active"));
  document.querySelectorAll(".stat-number").forEach((el) => {
    el.textContent = parseFloat(el.dataset.count).toFixed(parseInt(el.dataset.dec || "0", 10));
  });
}

/* ---------------- Boot ---------------- */
window.addEventListener("resize", () => {
  sizeCanvas();
  if (currentFrame >= 0) drawFrame(currentFrame);
  ScrollTrigger.refresh();
});

initNav();
initReserve();

if (prefersReduced) {
  staticFallback();
} else {
  heroReveal();
  preload().then(() => {
    initFrameScrub();
    initHeroTransition();
    initDarkOverlay();
    initMarquee();
    setupCounters();
    initHandoff();
    document.querySelectorAll(".scroll-section").forEach(setupSectionAnimation);
    ScrollTrigger.refresh();
  });
}
