/**
 * admin.js — NGV Foundation Admin Panel
 * Handles JWT login, gallery photo upload/delete, and message viewing/deleting.
 */

const API_BASE = (window.NGV_API_BASE || "").replace(/\/+$/, "");
const TOKEN_KEY = "ngv_admin_token";

const loginView = document.getElementById("login-view");
const dashboardView = document.getElementById("dashboard-view");
const logoutBtn = document.getElementById("logout-btn");
const loginForm = document.getElementById("login-form");
const loginStatus = document.getElementById("login-status");
const uploadForm = document.getElementById("upload-form");
const uploadStatus = document.getElementById("upload-status");
const photoFileInput = document.getElementById("photo-file");
const photoCategoryInput = document.getElementById("photo-category");
const captionTeInput = document.getElementById("caption-te");
const captionEnInput = document.getElementById("caption-en");
const generateQuoteBtn = document.getElementById("generate-quote-btn");
const galleryList = document.getElementById("admin-gallery-list");
const messagesList = document.getElementById("admin-messages-list");

function getToken() {
  return localStorage.getItem(TOKEN_KEY) || "";
}

function setLoggedIn(loggedIn) {
  loginView.hidden = loggedIn;
  dashboardView.hidden = !loggedIn;
  logoutBtn.hidden = !loggedIn;
  if (loggedIn) {
    loadAdminGallery();
    loadAdminMessages();
  }
}

async function apiFetch(url, options = {}) {
  const headers = { ...(options.headers || {}) };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${API_BASE}${url}`, { ...options, headers });
  if (res.status === 401) {
    localStorage.removeItem(TOKEN_KEY);
    setLoggedIn(false);
    throw new Error("Session expired. Please login again.");
  }
  return res;
}

loginForm?.addEventListener("submit", async (e) => {
  e.preventDefault();
  loginStatus.className = "form-status";
  loginStatus.textContent = "Signing in...";

  try {
    const res = await fetch(`${API_BASE}/api/admin/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: document.getElementById("login-username").value.trim(),
        password: document.getElementById("login-password").value
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Login failed");

    localStorage.setItem(TOKEN_KEY, data.token);
    loginForm.reset();
    loginStatus.textContent = "";
    setLoggedIn(true);
  } catch (err) {
    loginStatus.className = "form-status err";
    loginStatus.textContent = err.message;
  }
});

logoutBtn?.addEventListener("click", () => {
  localStorage.removeItem(TOKEN_KEY);
  setLoggedIn(false);
});

async function autoGenerateQuote(force = false) {
  if (!captionTeInput || !captionEnInput) return;
  if (!force && captionTeInput.value.trim() && captionEnInput.value.trim()) return;

  const formData = new FormData();
  if (photoFileInput?.files?.length) {
    formData.append("photo", photoFileInput.files[0]);
  }
  const cat = photoCategoryInput?.value || "auto";
  if (cat !== "auto") {
    formData.append("category", cat);
  }
  formData.append("hint", `${captionTeInput.value} ${captionEnInput.value}`.trim());

  uploadStatus.className = "form-status";
  uploadStatus.textContent = "Generating Telugu & English quote...";

  try {
    const res = await apiFetch("/api/admin/gallery/generate-quote", {
      method: "POST",
      body: formData
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Could not generate quote");

    captionTeInput.value = data.caption_te || "";
    captionEnInput.value = data.caption_en || "";
    uploadStatus.className = "form-status ok";
    uploadStatus.textContent = "Quote generated! You can edit it or click Upload Photo.";
  } catch (err) {
    uploadStatus.className = "form-status err";
    uploadStatus.textContent = err.message;
  }
}

generateQuoteBtn?.addEventListener("click", () => autoGenerateQuote(true));
photoFileInput?.addEventListener("change", () => {
  if (photoFileInput.files.length) autoGenerateQuote(true);
});
photoCategoryInput?.addEventListener("change", () => {
  if (photoCategoryInput.value !== "auto") autoGenerateQuote(true);
});

uploadForm?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!photoFileInput?.files?.length) return;

  const formData = new FormData();
  formData.append("photo", photoFileInput.files[0]);
  formData.append("category", photoCategoryInput?.value || "auto");
  formData.append("caption_te", captionTeInput.value.trim());
  formData.append("caption_en", captionEnInput.value.trim());

  uploadStatus.className = "form-status";
  uploadStatus.textContent = "Uploading...";

  try {
    const res = await apiFetch("/api/admin/gallery", { method: "POST", body: formData });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Upload failed");

    uploadForm.reset();
    uploadStatus.className = "form-status ok";
    uploadStatus.textContent = `Photo uploaded! Quote: ${data.caption_te} / ${data.caption_en}`;
    loadAdminGallery();
  } catch (err) {
    uploadStatus.className = "form-status err";
    uploadStatus.textContent = err.message;
  }
});

async function loadAdminGallery() {
  galleryList.innerHTML = "<p class='admin-muted'>Loading photos...</p>";
  try {
    const res = await fetch(`${API_BASE}/api/gallery`);
    const photos = await res.json();
    if (!res.ok) throw new Error(photos.error || "Failed to load gallery");
    if (!photos.length) {
      galleryList.innerHTML = "<p class='admin-muted'>No gallery photos yet.</p>";
      return;
    }

    galleryList.innerHTML = "";
    photos.forEach((p) => {
      const card = document.createElement("div");
      card.className = "admin-photo-item";

      const img = document.createElement("img");
      img.src =
        p.image_url.startsWith("http://") || p.image_url.startsWith("https://")
          ? p.image_url
          : p.image_url.startsWith("uploads/") && API_BASE
            ? `${API_BASE}/${p.image_url}`
            : p.image_url;
      img.alt = p.caption_en;

      const cap = document.createElement("p");
      cap.textContent = `${p.caption_te} / ${p.caption_en}`;

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "danger-btn";
      delBtn.textContent = "Delete";
      delBtn.addEventListener("click", async () => {
        if (!confirm("Delete this gallery photo?")) return;
        const dr = await apiFetch(`/api/admin/gallery/${p.id}`, { method: "DELETE" });
        if (dr.ok) loadAdminGallery();
      });

      card.appendChild(img);
      card.appendChild(cap);
      card.appendChild(delBtn);
      galleryList.appendChild(card);
    });
  } catch (err) {
    galleryList.innerHTML = `<p class='form-status err'>${err.message}</p>`;
  }
}

async function loadAdminMessages() {
  messagesList.innerHTML = "<p class='admin-muted'>Loading messages...</p>";
  try {
    const res = await apiFetch("/api/admin/messages");
    const messages = await res.json();
    if (!res.ok) throw new Error(messages.error || "Failed to load messages");
    if (!messages.length) {
      messagesList.innerHTML = "<p class='admin-muted'>No messages submitted yet.</p>";
      return;
    }

    messagesList.innerHTML = "";
    messages.forEach((m) => {
      const row = document.createElement("div");
      row.className = "admin-msg-item";

      const meta = document.createElement("strong");
      meta.textContent = `${m.name} ${m.phone ? "• " + m.phone : ""} ${m.email ? "• " + m.email : ""}`;

      const body = document.createElement("p");
      body.textContent = m.message;

      const time = document.createElement("small");
      time.className = "admin-muted";
      time.textContent = new Date(m.created_at).toLocaleString();

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "danger-btn";
      delBtn.textContent = "Delete";
      delBtn.addEventListener("click", async () => {
        if (!confirm("Delete this message?")) return;
        const dr = await apiFetch(`/api/admin/messages/${m.id}`, { method: "DELETE" });
        if (dr.ok) loadAdminMessages();
      });

      row.appendChild(meta);
      row.appendChild(body);
      row.appendChild(time);
      row.appendChild(delBtn);
      messagesList.appendChild(row);
    });
  } catch (err) {
    messagesList.innerHTML = `<p class='form-status err'>${err.message}</p>`;
  }
}

// Auto-restore session if token exists
if (getToken()) {
  setLoggedIn(true);
} else {
  setLoggedIn(false);
}
