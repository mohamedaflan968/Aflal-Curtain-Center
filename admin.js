import { getSupabase } from "./supabase-client.js";

const loginPanel = document.querySelector("[data-login-panel]");
const dashboard = document.querySelector("[data-dashboard]");
const loginForm = document.querySelector("[data-login-form]");
const loginMessage = document.querySelector("[data-login-message]");
const projectForm = document.querySelector("[data-project-form]");
const formMessage = document.querySelector("[data-form-message]");
const projectList = document.querySelector("[data-admin-project-list]");
const preview = document.querySelector("[data-image-preview]");
const previewImage = document.querySelector("[data-preview-image]");
let supabase;
let signedInUser;
let projects = [];
let previewObjectUrl;

function setMessage(element, message, isError = false) {
  if (!element) return;
  element.textContent = message;
  element.classList.toggle("error", isError);
}
function setLoginBusy(isBusy) {
  loginForm?.querySelectorAll("input,button").forEach((control) => control.disabled = isBusy);
}
setLoginBusy(true);
setMessage(loginMessage, "Connecting to Supabase…");

function showLogin(message = "", isError = false) {
  loginPanel?.classList.remove("admin-hidden");
  dashboard?.classList.add("admin-hidden");
  document.querySelector("[data-signout]")?.classList.add("admin-hidden");
  document.querySelector("[data-admin-email]")?.classList.add("admin-hidden");
  setMessage(loginMessage, message, isError);
}
function showDashboard(user) {
  signedInUser = user;
  loginPanel?.classList.add("admin-hidden");
  dashboard?.classList.remove("admin-hidden");
  const email = document.querySelector("[data-admin-email]");
  email.textContent = user.email || "Signed in";
  email.classList.remove("admin-hidden");
  document.querySelector("[data-signout]")?.classList.remove("admin-hidden");
  loadProjects();
}

async function verifyAdmin(user) {
  const { data, error } = await supabase.from("admin_users").select("user_id").eq("user_id", user.id).maybeSingle();
  if (error) throw new Error(`Admin access check failed: ${error.message}`);
  if (!data) throw new Error("This account is not an Aflal Curtain Center admin.");
  return true;
}

async function handleSession(user) {
  if (!user) {
    showLogin();
    return;
  }
  try {
    await verifyAdmin(user);
    showDashboard(user);
  } catch (error) {
    try { await supabase?.auth?.signOut(); } catch {}
    showLogin(error.message || "Could not verify this admin account.", true);
  }
}

loginForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = loginForm.querySelector("[data-login-submit]");
  if (!supabase) {
    setMessage(loginMessage, "Supabase is still connecting. Please wait a moment and try again.", true);
    return;
  }
  const data = new FormData(loginForm);
  button.disabled = true;
  setMessage(loginMessage, "Signing in…");
  let authenticatedUser = null;
  try {
    const { data: result, error } = await supabase.auth.signInWithPassword({ email: data.get("email"), password: data.get("password") });
    if (error) throw error;
    if (!result?.user) throw new Error("Supabase did not return a signed-in user.");
    authenticatedUser = result.user;
    setMessage(loginMessage, "Checking admin access…");
    await verifyAdmin(result.user);
    showDashboard(result.user);
  } catch (accessError) {
    if (authenticatedUser) {
      try { await supabase.auth.signOut(); } catch {}
    }
    showLogin(accessError.message || "Sign in failed. Please check the Supabase connection and try again.", true);
  } finally {
    button.disabled = false;
  }
});

document.querySelector("[data-signout]")?.addEventListener("click", async () => {
  const { error } = await supabase.auth.signOut();
  showLogin(error ? error.message : "You have signed out.", Boolean(error));
});

function updateCounts() {
  const published = projects.filter((project) => project.is_published).length;
  document.querySelector("[data-stat-total]").textContent = String(projects.length);
  document.querySelector("[data-stat-published]").textContent = String(published);
  document.querySelector("[data-stat-drafts]").textContent = String(projects.length - published);
  document.querySelector("[data-list-count]").textContent = `${projects.length} project${projects.length === 1 ? "" : "s"}`;
}

function button(label, action, projectId, extraClass = "") {
  const control = document.createElement("button");
  control.type = "button";
  control.dataset.action = action;
  control.dataset.projectId = projectId;
  control.className = extraClass;
  control.textContent = label;
  return control;
}

function renderProjects() {
  updateCounts();
  if (!projects.length) {
    projectList.innerHTML = "";
    const empty = document.createElement("div");
    empty.className = "admin-empty";
    empty.textContent = "No projects yet. Add your first completed work using the form.";
    projectList.append(empty);
    return;
  }
  projectList.replaceChildren(...projects.map((project) => {
    const row = document.createElement("article");
    row.className = "admin-project-row";
    const image = document.createElement("img");
    image.src = project.image_url;
    image.alt = `${project.title} project`;
    image.loading = "lazy";
    const info = document.createElement("div");
    info.className = "admin-project-info";
    const title = document.createElement("h3");
    title.textContent = project.title;
    const detail = document.createElement("p");
    detail.textContent = `${project.category} · ${project.completed_at || "Date not set"}`;
    const badge = document.createElement("span");
    badge.className = `project-badge${project.is_published ? "" : " draft"}`;
    badge.textContent = project.is_published ? "Published" : "Draft";
    info.append(title, detail, badge);
    const actions = document.createElement("div");
    actions.className = "admin-project-actions";
    actions.append(button("Preview", "preview", project.id), button("Edit", "edit", project.id), button("Delete", "delete", project.id));
    row.append(image, info, actions);
    return row;
  }));
}

async function loadProjects() {
  projectList.innerHTML = '<div class="admin-empty">Loading projects…</div>';
  const { data, error } = await supabase.from("projects").select("id,title,description,category,image_url,image_path,completed_at,created_at,updated_at,is_published").order("created_at", { ascending: false });
  if (error) {
    projectList.textContent = "Projects could not be loaded. Check the Supabase schema and row-level security policies.";
    return setMessage(formMessage, error.message, true);
  }
  projects = data || [];
  renderProjects();
}

function clearPreview() {
  if (previewObjectUrl) URL.revokeObjectURL(previewObjectUrl);
  previewObjectUrl = null;
  preview?.classList.remove("show");
  previewImage.removeAttribute("src");
}

document.querySelector("#project-image")?.addEventListener("change", (event) => {
  const file = event.target.files?.[0];
  clearPreview();
  if (!file) return;
  if (previewObjectUrl) URL.revokeObjectURL(previewObjectUrl);
  previewObjectUrl = URL.createObjectURL(file);
  previewImage.src = previewObjectUrl;
  preview?.classList.add("show");
});

function resetForm() {
  projectForm.reset();
  projectForm.elements.id.value = "";
  projectForm.elements["existing-image-path"].value = "";
  projectForm.elements["existing-image-url"].value = "";
  document.querySelector("[data-form-heading]").textContent = "Add a project";
  document.querySelector("[data-save-project]").textContent = "Save project";
  document.querySelector("[data-cancel-edit]").classList.add("admin-hidden");
  clearPreview();
  setMessage(formMessage, "");
}
document.querySelector("[data-cancel-edit]")?.addEventListener("click", resetForm);

projectList?.addEventListener("click", async (event) => {
  const control = event.target.closest("[data-action]");
  if (!control) return;
  const project = projects.find((item) => item.id === control.dataset.projectId);
  if (!project) return;
  if (control.dataset.action === "preview") {
    const dialog = document.querySelector("[data-admin-preview-dialog]");
    dialog.querySelector("[data-admin-preview-image]").src = project.image_url;
    dialog.querySelector("[data-admin-preview-image]").alt = project.title;
    dialog.querySelector("[data-admin-preview-title]").textContent = project.title;
    dialog.querySelector("[data-admin-preview-description]").textContent = project.description || project.category;
    dialog.showModal();
  }
  if (control.dataset.action === "edit") {
    projectForm.elements.id.value = project.id;
    projectForm.elements.title.value = project.title;
    projectForm.elements.description.value = project.description || "";
    projectForm.elements.category.value = project.category;
    projectForm.elements.completed_at.value = project.completed_at || "";
    projectForm.elements.is_published.checked = Boolean(project.is_published);
    projectForm.elements["existing-image-path"].value = project.image_path || "";
    projectForm.elements["existing-image-url"].value = project.image_url || "";
    previewImage.src = project.image_url;
    preview?.classList.add("show");
    document.querySelector("[data-form-heading]").textContent = "Edit project";
    document.querySelector("[data-save-project]").textContent = "Update project";
    document.querySelector("[data-cancel-edit]").classList.remove("admin-hidden");
    setMessage(formMessage, "Update any details, then save your changes.");
    projectForm.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  if (control.dataset.action === "delete" && window.confirm(`Delete “${project.title}”? This cannot be undone.`)) {
    control.disabled = true;
    const { error } = await supabase.from("projects").delete().eq("id", project.id);
    if (error) {
      control.disabled = false;
      return setMessage(formMessage, error.message, true);
    }
    if (project.image_path) {
      const { error: storageError } = await supabase.storage.from("project-images").remove([project.image_path]);
      if (storageError) setMessage(formMessage, "Project deleted; its storage image could not be removed.", true);
      else setMessage(formMessage, "Project deleted.");
    } else setMessage(formMessage, "Project deleted.");
    await loadProjects();
  }
});

projectForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const saveButton = document.querySelector("[data-save-project]");
  const form = new FormData(projectForm);
  const file = form.get("image");
  const existingId = form.get("id");
  const oldPath = form.get("existing-image-path");
  let imageUrl = form.get("existing-image-url");
  let imagePath = oldPath;
  let uploadedPath = "";
  if (file?.size > 10 * 1024 * 1024) return setMessage(formMessage, "Choose an image smaller than 10 MB.", true);
  if (file?.size && !["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type)) return setMessage(formMessage, "Choose a JPG, PNG, WEBP or GIF image.", true);
  if (!existingId && !file?.size) return setMessage(formMessage, "Choose a project image before saving.", true);

  saveButton.disabled = true;
  setMessage(formMessage, file?.size ? "Uploading image and saving project…" : "Saving project…");
  try {
    if (file?.size) {
      const safeName = file.name.normalize("NFKD").replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(-100) || "project-image";
      imagePath = `${signedInUser.id}/${Date.now()}-${safeName}`;
      const { error: uploadError } = await supabase.storage.from("project-images").upload(imagePath, file, { cacheControl: "3600", upsert: false, contentType: file.type });
      if (uploadError) throw uploadError;
      uploadedPath = imagePath;
      imageUrl = supabase.storage.from("project-images").getPublicUrl(imagePath).data.publicUrl;
    }
    const projectData = {
      title: form.get("title").trim(),
      description: form.get("description").trim(),
      category: form.get("category").trim(),
      image_url: imageUrl,
      image_path: imagePath || "",
      completed_at: form.get("completed_at") || null,
      is_published: form.get("is_published") === "on"
    };
    if (existingId) {
      const { error } = await supabase.from("projects").update(projectData).eq("id", existingId);
      if (error) throw error;
    } else {
      const { error } = await supabase.from("projects").insert(projectData);
      if (error) throw error;
    }
    if (uploadedPath && oldPath && oldPath !== uploadedPath) {
      const { error: removeError } = await supabase.storage.from("project-images").remove([oldPath]);
      if (removeError) setMessage(formMessage, "Project saved. The previous image could not be removed from storage.", true);
      else setMessage(formMessage, "Project saved and image uploaded.");
    } else setMessage(formMessage, "Project saved and image uploaded.");
    resetForm();
    await loadProjects();
  } catch (error) {
    if (uploadedPath) await supabase.storage.from("project-images").remove([uploadedPath]);
    setMessage(formMessage, error.message || "The project could not be saved.", true);
  } finally {
    saveButton.disabled = false;
  }
});

document.querySelector("[data-admin-preview-close]")?.addEventListener("click", () => document.querySelector("[data-admin-preview-dialog]")?.close());

async function init() {
  setLoginBusy(true);
  setMessage(loginMessage, "Connecting to Supabase…");
  try {
    supabase = await getSupabase();
  } catch (error) {
    showLogin(`Could not load the Supabase client: ${error.message || "check your internet connection and try again"}`, true);
    setLoginBusy(true);
    return;
  }
  if (!supabase) {
    const isLocalPreview = ["localhost", "127.0.0.1"].includes(window.location.hostname);
    const message = isLocalPreview
      ? "Local preview cannot reach the API config. Run node dev-server.cjs, then refresh this page."
      : "Supabase is not connected. Check the project URL and publishable key in Vercel, then redeploy.";
    setMessage(loginMessage, message, true);
    document.querySelector("[data-config-help]")?.classList.remove("admin-hidden");
    setLoginBusy(true);
    return;
  }
  try {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    await handleSession(data.session?.user || null);
  } catch (error) {
    showLogin(error.message || "Could not contact Supabase. Check the connection and refresh.", true);
  } finally {
    if (!loginPanel?.classList.contains("admin-hidden")) setLoginBusy(false);
  }
}

init();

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


