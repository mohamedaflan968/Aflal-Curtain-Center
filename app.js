const openButton = document.querySelector("[data-video-open], .btn");
const closeButton = document.querySelector("[data-video-close], .close-icon");
const videoOverlay = document.querySelector("[data-video-overlay]");
const legacyTrailer = document.querySelector(".trailer-container");
const video = document.querySelector("[data-video], video");

openButton?.addEventListener("click", () => {
  if (videoOverlay) {
    videoOverlay.classList.add("open");
    closeButton?.focus();
    video?.play().catch(() => {});
  } else {
    legacyTrailer?.classList.remove("active");
  }
});

function closeVideo() {
  videoOverlay?.classList.remove("open");
  legacyTrailer?.classList.add("active");
  video?.pause();
  if (video) video.currentTime = 0;
  openButton?.focus();
}

closeButton?.addEventListener("click", closeVideo);
videoOverlay?.addEventListener("click", (event) => {
  if (event.target === videoOverlay) closeVideo();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && videoOverlay?.classList.contains("open")) closeVideo();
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