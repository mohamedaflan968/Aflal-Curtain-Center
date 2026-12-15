document.documentElement.classList.add("js-ready");

const introScreen = document.querySelector("[data-intro]");
if (introScreen && document.documentElement.classList.contains("intro-pending")) {
  // On mobile the 3D curtains are hidden, so the title card only needs a short beat.
  const compactIntro = window.matchMedia("(max-width: 760px)").matches;
  window.setTimeout(() => {
    introScreen.classList.add("is-opening");
    window.setTimeout(() => {
      introScreen.remove();
      document.documentElement.classList.remove("intro-pending");
    }, compactIntro ? 550 : 950);
  }, compactIntro ? 900 : 1650);
}

const navToggle = document.querySelector(".nav-toggle");
const siteNav = document.querySelector(".site-nav");
const closeNav = () => {
  siteNav?.classList.remove("open");
  navToggle?.setAttribute("aria-expanded", "false");
  navToggle?.setAttribute("aria-label", "Open navigation");
  document.body.classList.remove("nav-open");
};
navToggle?.addEventListener("click", () => {
  const isOpen = siteNav?.classList.toggle("open") ?? false;
  navToggle.setAttribute("aria-expanded", String(isOpen));
  navToggle.setAttribute("aria-label", isOpen ? "Close navigation" : "Open navigation");
  document.body.classList.toggle("nav-open", isOpen);
});
siteNav?.querySelectorAll("a").forEach((link) => link.addEventListener("click", closeNav));
// Leaving the mobile breakpoint must restore normal page scrolling.
window.addEventListener("resize", () => {
  if (window.innerWidth > 760 && document.body.classList.contains("nav-open")) closeNav();
});

const siteHeader = document.querySelector(".site-header");
const updateHeader = () => siteHeader?.classList.toggle("scrolled", window.scrollY > 40);
updateHeader();
window.addEventListener("scroll", updateHeader, { passive: true });
const heroImage = document.querySelector(".hero-image");
window.addEventListener("scroll", () => {
  if (heroImage && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    heroImage.style.setProperty("--parallax-offset", `${Math.min(window.scrollY * 0.12, 95)}px`);
  }
}, { passive: true });
document.querySelectorAll("[data-year]").forEach((node) => node.textContent = String(new Date().getFullYear()));

const revealNodes = document.querySelectorAll(".reveal");
if ("IntersectionObserver" in window) {
  const revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12, rootMargin: "0px 0px -30px 0px" });
  revealNodes.forEach((node) => revealObserver.observe(node));
} else {
  revealNodes.forEach((node) => node.classList.add("is-visible"));
}

const canTilt = window.matchMedia("(hover: hover) and (pointer: fine)").matches && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
if (canTilt) {
  document.addEventListener("pointermove", (event) => {
    const card = event.target.closest(".project-card");
    if (!card) return;
    const rect = card.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    card.style.setProperty("--tilt-y", `${(x * 4).toFixed(2)}deg`);
    card.style.setProperty("--tilt-x", `${(-y * 3).toFixed(2)}deg`);
    card.classList.add("project-tilt");
  }, { passive: true });
  document.addEventListener("pointerout", (event) => {
    const card = event.target.closest(".project-card");
    if (!card || card.contains(event.relatedTarget)) return;
    card.classList.remove("project-tilt");
    card.style.removeProperty("--tilt-x");
    card.style.removeProperty("--tilt-y");
  });
}

document.querySelectorAll("[data-project-filters]").forEach((filterGroup) => {
  filterGroup.addEventListener("click", (event) => {
    const button = event.target.closest("[data-category]");
    if (!button) return;
    filterGroup.querySelectorAll("[data-category]").forEach((item) => item.classList.toggle("active", item === button));
    const requested = button.dataset.category.toLowerCase();
    document.querySelectorAll("[data-project-grid] .project-card").forEach((card) => {
      const category = (card.dataset.category || "").toLowerCase();
      card.hidden = requested !== "all" && !category.includes(requested);
    });
  });
});

const projectDialog = document.querySelector("[data-project-dialog]");
document.addEventListener("click", (event) => {
  const openButton = event.target.closest("[data-project-open]");
  if (openButton && projectDialog) {
    const card = openButton.closest(".project-card");
    const image = card?.querySelector("img");
    const title = card?.querySelector("h3")?.textContent || "Aflal Curtain Center project";
    const description = card?.querySelector(".project-description")?.textContent || "";
    const category = card?.dataset.category || "Completed work";
    projectDialog.querySelector("[data-dialog-image]").src = image?.src || "";
    projectDialog.querySelector("[data-dialog-image]").alt = image?.alt || title;
    projectDialog.querySelector("[data-dialog-title]").textContent = title;
    projectDialog.querySelector("[data-dialog-description]").textContent = description;
    projectDialog.querySelector("[data-dialog-category]").textContent = category;
    projectDialog.showModal();
  }
  if (event.target.closest("[data-dialog-close]") || event.target === projectDialog) projectDialog?.close();
});

window.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeNav();
});

// Smooth page transition for internal navigation (keeps existing links/routes intact).
const canPageTransition = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
if (canPageTransition) {
  document.addEventListener("click", (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest("a[href]");
    if (!link) return;
    if (link.target && link.target !== "_self") return;
    if (link.hasAttribute("download") || link.getAttribute("href")?.startsWith("#")) return;
    const url = new URL(link.href, window.location.href);
    if (url.origin !== window.location.origin) return;
    // Same-page hash navigation should behave normally.
    if (url.pathname === window.location.pathname && url.search === window.location.search && url.hash) return;
    event.preventDefault();
    document.documentElement.classList.add("page-leaving");
    window.setTimeout(() => { window.location.href = url.href; }, 180);
  });
  window.addEventListener("pageshow", () => document.documentElement.classList.remove("page-leaving"));
}

// Fallback handling for broken images: hide broken image gracefully and keep layout stable.
document.addEventListener("error", (event) => {
  const img = event.target;
  if (!(img instanceof HTMLImageElement) || img.dataset.fallbackApplied) return;
  img.dataset.fallbackApplied = "1";
  img.style.background = "linear-gradient(135deg,#d8d1c2,#b9b09b)";
  img.style.objectFit = "cover";
  img.alt = img.alt || "Image unavailable";
}, true);


// Disable right click
document.addEventListener("contextmenu", function(e){
    e.preventDefault();
});

// Disable developer shortcuts
document.addEventListener("keydown", function(e){

    // F12
    if(e.key === "F12"){
        e.preventDefault();
    }

    // Ctrl + Shift + I (Inspect)
    if(e.ctrlKey && e.shiftKey && e.key === "I"){
        e.preventDefault();
    }

    // Ctrl + Shift + J (Console)
    if(e.ctrlKey && e.shiftKey && e.key === "J"){
        e.preventDefault();
    }

    // Ctrl + U (View Source)
    if(e.ctrlKey && e.key === "u"){
        e.preventDefault();
    }

});