/**
 * app.js — NGV Foundation Frontend
 * Features:
 *   - Telugu / English toggle
 *   - Dynamic gallery loaded from GET /api/gallery (keeps static fallback if DB is offline)
 *   - Full-HD Lightbox viewer
 *   - Contact / Volunteer form connected to POST /api/messages
 */

const API_BASE = (window.NGV_API_BASE || "").replace(/\/+$/, "");

let currentLang = "te";

const langBtn = document.getElementById("lang-switch-btn");
const langPillLabel = document.getElementById("lang-pill-label");

function applyLanguage(lang) {
  currentLang = lang;
  document.documentElement.lang = lang;
  if (langPillLabel) {
    langPillLabel.textContent = lang === "te" ? "తెలుగు / EN" : "EN / తెలుగు";
  }

  document.querySelectorAll("[data-te][data-en]").forEach((el) => {
    el.textContent = el.getAttribute(lang === "te" ? "data-te" : "data-en");
  });
}

langBtn?.addEventListener("click", () => {
  applyLanguage(currentLang === "te" ? "en" : "te");
});

// ── LIGHTBOX (event delegation works for both static & DB-loaded photos) ───
const lightbox = document.getElementById("photo-lightbox");
const lightboxImg = document.getElementById("lightbox-img");
const lightboxCaption = document.getElementById("lightbox-caption");
const lightboxClose = document.getElementById("lightbox-close");
const galleryGrid = document.querySelector(".field-photos-grid");

galleryGrid?.addEventListener("click", (e) => {
  const card = e.target.closest(".field-photo-card");
  if (!card) return;
  const img = card.querySelector("img");
  if (!img) return;
  lightboxImg.src = img.src;
  lightboxImg.alt = img.alt;
  lightboxCaption.textContent =
    card.getAttribute(currentLang === "te" ? "data-caption-te" : "data-caption-en") || "";
  lightbox.hidden = false;
});

lightboxClose?.addEventListener("click", () => {
  lightbox.hidden = true;
});

lightbox?.addEventListener("click", (e) => {
  if (e.target === lightbox) lightbox.hidden = true;
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && lightbox && !lightbox.hidden) lightbox.hidden = true;
});

// ── LOAD GALLERY FROM MYSQL BACKEND (graceful fallback if DB offline) ───────
async function loadGalleryFromApi() {
  if (!galleryGrid) return;
  try {
    const res = await fetch(`${API_BASE}/api/gallery`);
    if (!res.ok) return; // keep static fallback cards
    const photos = await res.json();
    if (!Array.isArray(photos) || photos.length === 0) return;

    galleryGrid.innerHTML = "";
    photos.forEach((p) => {
      const fig = document.createElement("figure");
      fig.className = "field-photo-card";
      fig.setAttribute("data-caption-te", p.caption_te);
      fig.setAttribute("data-caption-en", p.caption_en);

      const frame = document.createElement("div");
      frame.className = "photo-frame";

      const img = document.createElement("img");
      img.src =
        p.image_url.startsWith("http://") || p.image_url.startsWith("https://")
          ? p.image_url
          : p.image_url.startsWith("uploads/") && API_BASE
            ? `${API_BASE}/${p.image_url}`
            : p.image_url;
      img.alt = currentLang === "te" ? p.caption_te : p.caption_en;
      img.loading = "eager";
      frame.appendChild(img);

      const cap = document.createElement("figcaption");
      cap.setAttribute("data-te", p.caption_te);
      cap.setAttribute("data-en", p.caption_en);
      cap.textContent = currentLang === "te" ? p.caption_te : p.caption_en;

      fig.appendChild(frame);
      fig.appendChild(cap);
      galleryGrid.appendChild(fig);
    });
  } catch {
    // Keep default static gallery photos when backend/DB isn't reachable
  }
}

loadGalleryFromApi();

// ── CONTACT / VOLUNTEER FORM -> POST /api/messages ──────────────────────────
const contactForm = document.getElementById("contact-form");
const contactStatus = document.getElementById("contact-status");

contactForm?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!contactStatus) return;

  const payload = {
    name: document.getElementById("contact-name").value.trim(),
    phone: document.getElementById("contact-phone").value.trim(),
    email: document.getElementById("contact-email").value.trim(),
    message: document.getElementById("contact-message").value.trim()
  };

  contactStatus.className = "form-status";
  contactStatus.textContent = currentLang === "te" ? "పంపుతోంది..." : "Sending...";

  try {
    const res = await fetch(`${API_BASE}/api/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed to send message");

    contactForm.reset();
    contactStatus.className = "form-status ok";
    contactStatus.textContent =
      currentLang === "te"
        ? "ధన్యవాదాలు! మీ సందేశం విజయవంతంగా నమోదైంది."
        : "Thank you! Your message has been saved.";
  } catch (err) {
    contactStatus.className = "form-status err";
    contactStatus.textContent = err.message || "Could not send message right now.";
  }
});
