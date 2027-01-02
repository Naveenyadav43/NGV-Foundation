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

// ── SERVICE REQUEST TOPIC BUTTONS & CONTACT FORM ────────────────────────────
const contactForm = document.getElementById("contact-form");
const contactStatus = document.getElementById("contact-status");
const topicInput = document.getElementById("contact-topic");
const topicLabel = document.getElementById("selected-topic-label");
const messageBox = document.getElementById("contact-message");
const whatsappBtn = document.getElementById("whatsapp-send-btn");
const topicButtons = document.querySelectorAll(".topic-btn");

const TOPIC_HINTS = {
  "Need Blood": {
    te: "రక్త గ్రూప్, ఆసుపత్రి పేరు, స్థలం, అత్యవసర సమయం వివరాలు రాయండి...",
    en: "Enter blood group, hospital name, location, and urgency..."
  },
  "Blood Donor": {
    te: "మీ రక్త గ్రూప్, గ్రామం/నగరం, అందుబాటులో ఉండే సమయం రాయండి...",
    en: "Enter your blood group, city/village, and availability..."
  },
  "Plant Planting": {
    te: "ఎక్కడ మొక్కలు నాటాలి, ఎన్ని మొక్కలు అవసరమో రాయండి...",
    en: "Share location and how many saplings you want to plant..."
  },
  "Education Support": {
    te: "పాఠశాల/విద్యార్థి వివరాలు, అవసరమైన విద్యా సహాయం రాయండి...",
    en: "Share school/student details and the education support needed..."
  },
  "Students Encouragement": {
    te: "పాఠశాల పేరు, విద్యార్థుల వివరాలు లేదా కార్యక్రమ సమాచారం రాయండి...",
    en: "Share school name, student details, or event information..."
  }
};

topicButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    topicButtons.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    const topic = btn.getAttribute("data-topic") || "";
    if (topicInput) topicInput.value = topic;

    const displayLabel = btn.getAttribute(currentLang === "te" ? "data-te" : "data-en") || topic;
    if (topicLabel) {
      topicLabel.textContent =
        currentLang === "te"
          ? `ఎంచుకున్న అంశం: ${displayLabel}`
          : `Selected topic: ${displayLabel}`;
      topicLabel.hidden = false;
    }
    if (messageBox && TOPIC_HINTS[topic]) {
      messageBox.placeholder = TOPIC_HINTS[topic][currentLang];
      messageBox.focus();
    }
  });
});

whatsappBtn?.addEventListener("click", () => {
  const name = document.getElementById("contact-name").value.trim();
  const phone = document.getElementById("contact-phone").value.trim();
  const topic = (topicInput?.value || "").trim() || "General Inquiry";
  const msg = messageBox ? messageBox.value.trim() : "";

  const lines = [
    `NGV Foundation — ${topic}`,
    name ? `Name: ${name}` : "",
    phone ? `Phone: ${phone}` : "",
    msg ? `Message: ${msg}` : ""
  ].filter(Boolean);

  const waUrl = `https://wa.me/919177563292?text=${encodeURIComponent(lines.join("\n"))}`;
  window.open(waUrl, "_blank", "noopener,noreferrer");
});

contactForm?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!contactStatus) return;

  const topic = (topicInput?.value || "").trim();
  const rawMessage = document.getElementById("contact-message").value.trim();
  const payload = {
    name: document.getElementById("contact-name").value.trim(),
    phone: document.getElementById("contact-phone").value.trim(),
    email: document.getElementById("contact-email").value.trim(),
    message: topic ? `[${topic}] ${rawMessage}` : rawMessage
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
    if (topicInput) topicInput.value = "";
    if (topicLabel) topicLabel.hidden = true;
    topicButtons.forEach((b) => b.classList.remove("active"));
    contactStatus.className = "form-status ok";
    contactStatus.textContent =
      currentLang === "te"
        ? "ధన్యవాదాలు! మీ సందేశం విజయవంతంగా నమోదైంది."
        : "Thank you! Your message has been saved.";
  } catch (err) {
    contactStatus.className = "form-status err";
    contactStatus.textContent =
      currentLang === "te"
        ? "డేటాబేస్ అందుబాటులో లేదు. దయచేసి WhatsApp లో పంపండి లేదా కాల్ చేయండి: +91 91775 63292"
        : `${err.message || "Could not save message."} Please use WhatsApp or call +91 91775 63292.`;
  }
});
