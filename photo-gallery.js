const galleryAssets = [
  ...Array.from({ length: 15 }, (_, index) => `photo/IMG-20250225-WA${String(index + 1).padStart(4, "0")}.jpg`),
  "photo/IMG-20250225-WA0017.jpg", "photo/IMG-20250225-WA0019.jpg", "photo/IMG-20250225-WA0021.jpg", "photo/IMG-20250225-WA0022.jpg", "photo/IMG-20250225-WA0023.jpg",
  ...Array.from({ length: 20 }, (_, index) => `photo/IMG-20250225-WA${String(index + 31).padStart(4, "0")}.jpg`),
  "photo/new-1.jpg"
];
const photoGrid = document.querySelector("[data-photo-grid]");
galleryAssets.forEach((src, index) => {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "gallery-tile";
  button.dataset.photoOpen = "";
  const img = document.createElement("img");
  img.src = src;
  img.alt = `Curtain, blind or interior project ${index + 1}`;
  img.loading = "lazy";
  const label = document.createElement("span");
  label.textContent = `PROJECT ${String(index + 1).padStart(2, "0")}`;
  button.append(img, label);
  photoGrid?.append(button);
});

const lightbox = document.querySelector("[data-lightbox]");
const lightboxImage = lightbox?.querySelector("[data-lightbox-image]");
const lightboxCaption = lightbox?.querySelector("[data-lightbox-caption]");
let items = [];
let currentIndex = 0;
function displayPhoto(index) {
  if (!items.length || !lightbox) return;
  currentIndex = (index + items.length) % items.length;
  const image = items[currentIndex];
  lightboxImage.src = image.currentSrc || image.src;
  lightboxImage.alt = image.alt;
  lightboxCaption.textContent = image.alt;
}
function openPhoto(button) {
  items = [...(button.closest("[data-photo-grid]") || button.closest(".work-category-panel"))?.querySelectorAll("img") || []];
  displayPhoto(items.indexOf(button.querySelector("img")));
  lightbox?.classList.add("show");
  lightbox?.querySelector("[data-lightbox-close]").focus();
  document.body.style.overflow = "hidden";
}
function closePhoto() {
  lightbox?.classList.remove("show");
  document.body.style.overflow = "";
}
document.addEventListener("click", (event) => {
  const button = event.target.closest("[data-photo-open], [data-lightbox-open]");
  if (button) openPhoto(button);
  if (event.target.closest("[data-lightbox-close]") || event.target === lightbox) closePhoto();
  if (event.target.closest("[data-lightbox-prev]")) displayPhoto(currentIndex - 1);
  if (event.target.closest("[data-lightbox-next]")) displayPhoto(currentIndex + 1);
});
document.addEventListener("keydown", (event) => {
  if (!lightbox?.classList.contains("show")) return;
  if (event.key === "Escape") closePhoto();
  if (event.key === "ArrowLeft") displayPhoto(currentIndex - 1);
  if (event.key === "ArrowRight") displayPhoto(currentIndex + 1);
});
