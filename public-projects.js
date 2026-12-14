import { getSupabaseConfig } from "./supabase-client.js";

const localProjects = [
  { title: "Home Style", category: "Home", description: "Elegant drapes, cozy vibes: perfect curtains for a stylish home.", image_url: "photo/IMG-20250225-WA0037.jpg", place: "Kattankudy" },
  { title: "Hall Design", category: "Hall", description: "Elegant and stylish hall curtains to enhance your space with sophistication and charm.", image_url: "photo/IMG-20250225-WA0048.jpg", place: "Batticaloa" },
  { title: "Home Interior Design", category: "Interior", description: "Elegant, comfortable curtains to bring a room together.", image_url: "photo/new-1.jpg", place: "Kalmunai" },
  { title: "Wall Design", category: "Interior", description: "Adding style, privacy, and softness to your space.", image_url: "photo/IMG-20250225-WA0002.jpg", place: "Colombo" }
];

function createProjectCard(project, index) {
  const card = document.createElement("article");
  card.className = "project-card";
  card.dataset.category = project.category || "Other";
  const preview = document.createElement("button");
  preview.className = "project-image";
  preview.type = "button";
  preview.dataset.projectOpen = "";
  preview.setAttribute("aria-label", `View ${project.title || "completed project"}`);
  const image = document.createElement("img");
  image.src = project.image_url;
  image.alt = `${project.title || "Completed curtain project"} by Aflal Curtain Center in Sri Lanka`;
  image.loading = "lazy";
  image.decoding = "async";
  const imageIndex = document.createElement("span");
  imageIndex.className = "image-index";
  imageIndex.textContent = String(index + 1).padStart(2, "0");
  const arrow = document.createElement("span");
  arrow.className = "image-arrow";
  arrow.textContent = "↗";
  preview.append(image, imageIndex, arrow);

  const meta = document.createElement("div");
  meta.className = "project-meta";
  const titleBlock = document.createElement("div");
  const place = document.createElement("p");
  place.textContent = (project.place || project.category || "COMPLETED WORK").toUpperCase();
  const title = document.createElement("h3");
  title.textContent = project.title || "Completed project";
  titleBlock.append(place, title);
  const type = document.createElement("span");
  type.textContent = project.category || "CURTAINS";
  meta.append(titleBlock, type);
  const description = document.createElement("p");
  description.className = "project-description";
  description.textContent = project.description || "A completed curtain and interior project by Aflal Curtain Center.";
  card.append(preview, meta, description);
  return card;
}

async function loadProjects() {
  const grids = [...document.querySelectorAll("[data-project-grid]")];
  if (!grids.length) return;
  const status = document.querySelector("[data-project-status]");
  try {
    const config = await getSupabaseConfig();
    if (!config) return;
    const endpoint = new URL("/rest/v1/projects", config.url);
    endpoint.searchParams.set("select", "id,title,description,category,image_url,completed_at,created_at");
    endpoint.searchParams.set("is_published", "eq.true");
    endpoint.searchParams.set("order", "completed_at.desc.nullslast,created_at.desc");
    // Publishable keys are API keys, not JWTs. Send them only as `apikey`.
    const response = await fetch(endpoint, { headers: { apikey: config.anonKey } });
    const data = await response.json();
    if (!response.ok) throw new Error(data.message || "Supabase project query failed");
    if (!data?.length) return;
    grids.forEach((grid) => {
      const projects = grid.hasAttribute("data-published-project-gallery") ? data : data.slice(0, 4);
      grid.replaceChildren(...projects.map(createProjectCard));
    });
    if (status) status.textContent = `${data.length} completed project${data.length === 1 ? "" : "s"}`;
    const filters = document.querySelector("[data-project-filters]");
    if (filters) {
      const known = new Set([...filters.querySelectorAll("[data-category]")].map((button) => button.dataset.category.toLowerCase()));
      const categories = [...new Set(data.map((project) => project.category).filter(Boolean))];
      categories.forEach((category) => {
        if (known.has(category.toLowerCase())) return;
        const button = document.createElement("button");
        button.type = "button";
        button.className = "filter-chip";
        button.dataset.category = category;
        button.textContent = category;
        filters.insertBefore(button, status || null);
      });
    }
  } catch (error) {
    console.warn("Published projects could not be loaded.", error.message);
    if (status) status.textContent = "Showing selected work";
  }
}

document.querySelectorAll("[data-published-project-gallery]").forEach((grid) => {
  grid.replaceChildren(...localProjects.map(createProjectCard));
});
loadProjects();
