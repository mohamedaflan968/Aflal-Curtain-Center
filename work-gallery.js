const collectionTabs = [...document.querySelectorAll("[data-work-category]")];
const collectionPanels = [...document.querySelectorAll("[data-work-panel]")];
collectionTabs.forEach((tab) => tab.addEventListener("click", () => {
  const selected = tab.dataset.workCategory;
  collectionTabs.forEach((item) => {
    const active = item === tab;
    item.classList.toggle("active", active);
    item.setAttribute("aria-selected", String(active));
  });
  collectionPanels.forEach((panel) => panel.classList.toggle("active", panel.dataset.workPanel === selected));
  history.replaceState(null, "", `#${selected}`);
}));
const requestedCollection = location.hash.slice(1);
if (requestedCollection && collectionTabs.some((tab) => tab.dataset.workCategory === requestedCollection)) {
  collectionTabs.find((tab) => tab.dataset.workCategory === requestedCollection).click();
}

const lightbox = document.querySelector("[data-lightbox]");
const lightboxImage = lightbox?.querySelector("[data-lightbox-image]");
const lightboxCaption = lightbox?.querySelector("[data-lightbox-caption]");
let lightboxItems = [];
let lightboxIndex = 0;
function showLightboxItem(index) {
  if (!lightboxItems.length || !lightbox) return;
  lightboxIndex = (index + lightboxItems.length) % lightboxItems.length;
  const img = lightboxItems[lightboxIndex];
  lightboxImage.src = img.currentSrc || img.src;
  lightboxImage.alt = img.alt;
  lightboxCaption.textContent = img.alt;
}
function openLightbox(button) {
  lightboxItems = [...button.closest(".work-category-panel").querySelectorAll("img")];
  showLightboxItem(lightboxItems.indexOf(button.querySelector("img")));
  lightbox.classList.add("show");
  lightbox.querySelector("[data-lightbox-close]").focus();
  document.body.style.overflow = "hidden";
}
document.addEventListener("click", (event) => {
  const button = event.target.closest("[data-lightbox-open]");
  if (button) openLightbox(button);
  if (event.target.closest("[data-lightbox-close]") || event.target === lightbox) closeLightbox();
  if (event.target.closest("[data-lightbox-prev]")) showLightboxItem(lightboxIndex - 1);
  if (event.target.closest("[data-lightbox-next]")) showLightboxItem(lightboxIndex + 1);
});
function closeLightbox() {
  lightbox?.classList.remove("show");
  document.body.style.overflow = "";
}
document.addEventListener("keydown", (event) => {
  if (!lightbox?.classList.contains("show")) return;
  if (event.key === "Escape") closeLightbox();
  if (event.key === "ArrowLeft") showLightboxItem(lightboxIndex - 1);
  if (event.key === "ArrowRight") showLightboxItem(lightboxIndex + 1);
});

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
