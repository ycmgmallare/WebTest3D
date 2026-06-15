/* =========================================================
   Tester Smart Watch Pro — motion + interaction
   Lenis smooth scroll · GSAP reveals · video controls
   ========================================================= */

const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- Lenis smooth scroll ---------- */
let lenis = null;
if (window.Lenis && !prefersReduced) {
  lenis = new Lenis({
    duration: 1.15,
    easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    smoothWheel: true,
  });
  function raf(time) { lenis.raf(time); requestAnimationFrame(raf); }
  requestAnimationFrame(raf);

  if (window.gsap && window.ScrollTrigger) {
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
  }
}

/* ---------- Smooth-scroll anchor links ---------- */
document.querySelectorAll('a[data-scroll]').forEach((link) => {
  link.addEventListener("click", (e) => {
    const id = link.getAttribute("href");
    if (!id || !id.startsWith("#")) return;
    const target = document.querySelector(id);
    if (!target) return;
    e.preventDefault();
    if (lenis) lenis.scrollTo(target, { offset: -10, duration: 1.2 });
    else target.scrollIntoView({ behavior: "smooth" });
  });
});

/* ---------- Nav stuck state ---------- */
const nav = document.getElementById("nav");
const onScrollNav = () => {
  if (window.scrollY > 40) nav.classList.add("is-stuck");
  else nav.classList.remove("is-stuck");
};
onScrollNav();
window.addEventListener("scroll", onScrollNav, { passive: true });

/* ---------- Hero word reveal on load ---------- */
window.addEventListener("load", () => {
  const words = document.querySelectorAll(".hero__title .word");
  if (window.gsap && !prefersReduced) {
    gsap.set(words, { yPercent: 110 });
    gsap.to(words, {
      yPercent: 0, duration: 1.1, ease: "power4.out", stagger: 0.12, delay: 0.15,
    });
    gsap.to(".hero__eyebrow, .hero__tagline, .hero__actions", {
      opacity: 1, y: 0, duration: 0.9, ease: "power3.out", stagger: 0.12, delay: 0.5,
    });
  }
});
// Initial state for hero sub-elements (so they fade in cleanly)
if (window.gsap && !prefersReduced) {
  gsap.set(".hero__eyebrow, .hero__tagline, .hero__actions", { opacity: 0, y: 24 });
  // keep .reveal-up baseline from CSS for these; clear it so GSAP owns them
  document.querySelectorAll(".hero__eyebrow, .hero__tagline, .hero__actions")
    .forEach((el) => el.classList.remove("reveal-up"));
}

/* ---------- Scroll reveals (IntersectionObserver, GSAP-independent) ---------- */
const revealEls = document.querySelectorAll(".reveal-up, .reveal-card");
if ("IntersectionObserver" in window && !prefersReduced) {
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry, i) => {
      if (entry.isIntersecting) {
        // small stagger for groups entering together
        const delay = entry.target.closest(".feat-grid, .stats") ? (i % 4) * 80 : 0;
        setTimeout(() => entry.target.classList.add("is-in"), delay);
        io.unobserve(entry.target);
      }
    });
  }, { threshold: 0.18, rootMargin: "0px 0px -8% 0px" });
  revealEls.forEach((el) => io.observe(el));
} else {
  revealEls.forEach((el) => el.classList.add("is-in"));
}

/* ---------- Marquee drift on scroll ---------- */
if (window.gsap && window.ScrollTrigger && !prefersReduced) {
  gsap.to(".marquee__track", {
    xPercent: -50, ease: "none",
    scrollTrigger: { trigger: ".marquee", start: "top bottom", end: "bottom top", scrub: 0.6 },
  });
}

/* ---------- Counters ---------- */
function animateCount(el) {
  const target = parseFloat(el.dataset.count);
  const dec = parseInt(el.dataset.dec || "0", 10);
  const dur = 1600;
  let start = null;
  function step(ts) {
    if (start === null) start = ts;
    const p = Math.min((ts - start) / dur, 1);
    const eased = 1 - Math.pow(1 - p, 3);
    el.textContent = (eased * target).toFixed(dec);
    if (p < 1) requestAnimationFrame(step);
    else el.textContent = target.toFixed(dec);
  }
  requestAnimationFrame(step);
}
const counters = document.querySelectorAll(".stat__num");
if ("IntersectionObserver" in window && !prefersReduced) {
  const cio = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) { animateCount(entry.target); cio.unobserve(entry.target); }
    });
  }, { threshold: 0.6 });
  counters.forEach((c) => cio.observe(c));
} else {
  counters.forEach((c) => (c.textContent = parseFloat(c.dataset.count).toFixed(parseInt(c.dataset.dec || "0", 10))));
}

/* ---------- Dissection video: click-to-play with sound ---------- */
const player = document.querySelector(".player");
const dissectVideo = document.getElementById("dissectVideo");
const dissectPlay = document.getElementById("dissectPlay");

if (player && dissectVideo && dissectPlay) {
  // Reveal callouts when the player scrolls into view
  if ("IntersectionObserver" in window) {
    const pio = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) player.classList.add("in-view");
      });
    }, { threshold: 0.4 });
    pio.observe(player);
  } else {
    player.classList.add("in-view");
  }

  const toggle = () => {
    if (dissectVideo.paused) {
      dissectVideo.muted = false;
      dissectVideo.play();
      player.classList.add("is-playing");
    } else {
      dissectVideo.pause();
      player.classList.remove("is-playing");
    }
  };
  dissectPlay.addEventListener("click", toggle);
  dissectVideo.addEventListener("click", toggle);
  dissectVideo.addEventListener("pause", () => player.classList.remove("is-playing"));
  dissectVideo.addEventListener("play", () => player.classList.add("is-playing"));
}
