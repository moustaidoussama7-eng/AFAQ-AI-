
"use strict";

/* AFAQ AI - Main Application */

const $ = (id) => document.getElementById(id);

const chat = $("chat");
const form = $("chatForm");
const input = $("message");
const welcome = $("welcome");
const fileInput = $("fileInput");
const filePreview = $("filePreview");
const voiceBtn = $("voiceBtn");
const generateImageBtn = $("generateImageBtn");
const sendBtn = $("sendBtn");

let history = [];
let busy = false;
let selectedFile = null;

const MAX_FILE_SIZE = 10 * 1024 * 1024;

/* Messages */

function addMessage(content, type = "assistant") {
  const node = document.createElement("div");
  node.className = "message " + type;

  const text = document.createElement("div");
  text.className = "message-content";
  text.textContent = content;

  node.appendChild(text);
  chat.appendChild(node);

  chat.scrollTop = chat.scrollHeight;
  return node;
}

function addImageMessage(src, alt, parent = chat) {
  const image = document.createElement("img");
  image.src = src;
  image.alt = alt || "AFAQ AI image";
  image.loading = "lazy";
  image.className = "generated-image";

  parent.appendChild(image);
  chat.scrollTop = chat.scrollHeight;

  return image;
}

function clearMessages() {
  chat.querySelectorAll(".message").forEach((item) => item.remove());
}

/* Conversation history */

function saveConversationHistory() {
  try {
    if (localStorage.getItem("afaq-save-history") === "false") {
      localStorage.removeItem("afaq-chat-history");
      return;
    }

    localStorage.setItem(
      "afaq-chat-history",
      JSON.stringify(history.slice(-30))
    );
  } catch (error) {
    console.warn("History saving error:", error);
  }
}

function restoreHistory() {
  try {
    const saved = JSON.parse(
      localStorage.getItem("afaq-chat-history") || "[]"
    );

    if (!Array.isArray(saved)) return;

    history = saved
      .filter(item =>
        item &&
        ["user", "assistant"].includes(item.role) &&
        typeof item.content === "string"
      )
      .slice(-30);
  } catch {
    history = [];
  }
}

function resetChat() {
  if (busy) return;

  history = [];
  saveConversationHistory();
  clearMessages();

  if (welcome && !welcome.isConnected) {
    chat.prepend(welcome);
  }

  selectedFile = null;

  if (fileInput) fileInput.value = "";

  renderFilePreview();

  input.value = "";
  input.style.height = "auto";
  input.focus();
}

$("newChat")?.addEventListener("click", resetChat);
$("newChatTop")?.addEventListener("click", resetChat);

/* API response */

async function readApiResponse(response) {
  const contentType =
    response.headers.get("content-type") || "";

  let data;

  if (contentType.includes("application/json")) {
    data = await response.json();
  } else {
    const body = await response.text();
    throw new Error(
      body.slice(0, 250) || "استجابة غير مفهومة من الخادم."
    );
  }

  if (!response.ok) {
    throw new Error(data.error || "حدث خطأ في الخادم.");
  }

  return data;
}

/* File upload */

function renderFilePreview() {
  if (!filePreview) return;

  filePreview.replaceChildren();

  if (!selectedFile) {
    filePreview.hidden = true;
    return;
  }

  filePreview.hidden = false;

  const name = document.createElement("span");
  name.className = "file-preview-name";
  name.textContent =
    "📎 " + selectedFile.name +
    " (" + Math.max(1, Math.round(selectedFile.size / 1024)) + " KB)";

  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "remove-file";
  remove.textContent = "إزالة";

  remove.addEventListener("click", () => {
    selectedFile = null;
    fileInput.value = "";
    renderFilePreview();
  });

  filePreview.append(name, remove);

  if (selectedFile.type.startsWith("image/")) {
    const preview = document.createElement("img");
    preview.className = "upload-thumbnail";
    preview.alt = "معاينة الصورة";
    preview.src = URL.createObjectURL(selectedFile);

    filePreview.appendChild(preview);
  }
}

fileInput?.addEventListener("change", () => {
  const file = fileInput.files?.[0] || null;

  if (!file) {
    selectedFile = null;
    renderFilePreview();
    return;
  }

  if (file.size > MAX_FILE_SIZE) {
    alert("حجم الملف أكبر من 10 ميغابايت.");
    fileInput.value = "";
    selectedFile = null;
    renderFilePreview();
    return;
  }

  selectedFile = file;
  renderFilePreview();
  input.focus();
});

async function analyzeFile(file, question) {
  const body = new FormData();

  body.append("file", file);
  body.append(
    "question",
    question || "حلل الملف واشرح محتواه بالتفصيل."
  );

  const response = await fetch("/api/analyze-file", {
    method: "POST",
    body
  });

  const data = await readApiResponse(response);

  if (!data.reply) {
    throw new Error("لم تصل نتيجة تحليل الملف.");
  }

  return data.reply;
}

/* Chat */

async function sendMessage() {
  if (busy) return;

  const question = input.value.trim();
  const file = selectedFile;

  if (!question && !file) return;

  busy = true;

  if (sendBtn) sendBtn.disabled = true;

  welcome?.remove();

  if (question) {
    addMessage(question, "user");
  }

  if (file) {
    addMessage("📎 الملف المرفق: " + file.name, "user");
  }

  input.value = "";
  input.style.height = "auto";

  selectedFile = null;

  if (fileInput) fileInput.value = "";

  renderFilePreview();

  const loading = addMessage(
    file
      ? "آفاق يقوم بتحليل الملف..."
      : "آفاق يفكر في الإجابة...",
    "assistant"
  );

  try {
    let reply;

    if (file) {
      reply = await analyzeFile(file, question);
    } else {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          message: question,
          history: history.slice(-10)
        })
      });

      const data = await readApiResponse(response);
      reply = data.reply;
    }

    if (!reply) {
      throw new Error("لم تصل إجابة من الذكاء الاصطناعي.");
    }

    loading.querySelector(".message-content").textContent = reply;

    if (question) {
      history.push({
        role: "user",
        content: question
      });
    }

    if (file) {
      history.push({
        role: "user",
        content: "[ملف مرفق: " + file.name + "]"
      });
    }

    history.push({
      role: "assistant",
      content: reply
    });

    history = history.slice(-30);
    saveConversationHistory();

  } catch (error) {
    loading.querySelector(".message-content").textContent =
      "تعذر إكمال الطلب: " + error.message;
  } finally {
    busy = false;

    if (sendBtn) sendBtn.disabled = false;

    input.focus();
  }
}

form?.addEventListener("submit", (event) => {
  event.preventDefault();
  sendMessage();
});

input?.addEventListener("input", () => {
  input.style.height = "auto";
  input.style.height =
    Math.min(input.scrollHeight, 160) + "px";
});

input?.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    form?.requestSubmit();
  }
});

/* Suggestions */

document.querySelectorAll(".suggestion").forEach((button) => {
  button.addEventListener("click", () => {
    input.value = button.textContent
      .replace(/^[^\p{L}\p{N}]+\s*/u, "")
      .trim();

    input.focus();
    input.dispatchEvent(new Event("input"));
  });
});

/* Voice recognition */

const SpeechRecognition =
  window.SpeechRecognition ||
  window.webkitSpeechRecognition;

if (SpeechRecognition && voiceBtn) {
  const recognition = new SpeechRecognition();

  recognition.lang = "ar-MA";
  recognition.interimResults = false;
  recognition.continuous = false;

  recognition.addEventListener("result", (event) => {
    const spoken = event.results[0][0].transcript;

    input.value =
      [input.value, spoken].filter(Boolean).join(" ").trim();

    input.dispatchEvent(new Event("input"));
    input.focus();
  });

  recognition.addEventListener("end", () => {
    voiceBtn.textContent = "🎙";
  });

  recognition.addEventListener("error", () => {
    voiceBtn.textContent = "🎙";
  });

  voiceBtn.addEventListener("click", () => {
    try {
      voiceBtn.textContent = "●";
      recognition.start();
    } catch {
      voiceBtn.textContent = "🎙";
    }
  });

} else if (voiceBtn) {
  voiceBtn.addEventListener("click", () => {
    alert("التعرف على الصوت غير مدعوم في هذا المتصفح.");
  });
}

/* Image generation */

generateImageBtn?.addEventListener("click", async () => {
  const prompt = input.value.trim();

  if (!prompt) {
    alert("اكتب وصف الصورة التي تريد إنشاءها أولاً.");
    input.focus();
    return;
  }

  if (busy) return;

  busy = true;
  generateImageBtn.disabled = true;

  const originalLabel = generateImageBtn.textContent;
  generateImageBtn.textContent = "⏳";

  welcome?.remove();

  addMessage("🎨 " + prompt, "user");

  const loading = addMessage(
    "آفاق يحاول إنشاء الصورة...",
    "assistant"
  );

  try {
    const response = await fetch("/api/generate-image", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ prompt })
    });

    const data = await readApiResponse(response);

    if (!data.image) {
      throw new Error("لم يرجع الخادم صورة.");
    }

    loading.querySelector(".message-content").textContent =
      "تم إنشاء الصورة:";

    addImageMessage(data.image, prompt, loading);

    input.value = "";
    input.style.height = "auto";

  } catch (error) {
    loading.querySelector(".message-content").textContent =
      "تعذر توليد الصورة: " + error.message;
  } finally {
    busy = false;
    generateImageBtn.disabled = false;
    generateImageBtn.textContent = originalLabel || "▧";
    input.focus();
  }
});

/* Theme */

function applyTheme(theme) {
  document.body.classList.toggle("light", theme === "light");

  localStorage.setItem("afaq-theme", theme);

  if ($("settingTheme")) {
    $("settingTheme").value = theme;
  }
}

$("themeBtn")?.addEventListener("click", () => {
  const current =
    document.body.classList.contains("light")
      ? "light"
      : "dark";

  applyTheme(current === "light" ? "dark" : "light");
});

/* Mobile menu */

$("menuBtn")?.addEventListener("click", () => {
  $("sidebar")?.classList.toggle("open");
});

/* Language */

const translations = {
  ar: {
    welcome: "مرحباً بك في AFAQ AI",
    description: "آفاقك نحو المعرفة والإبداع والابتكار.",
    placeholder: "اكتب رسالتك إلى آفاق..."
  },
  fr: {
    welcome: "Bienvenue sur AFAQ AI",
    description: "Votre espace intelligent pour créer et apprendre.",
    placeholder: "Écrivez votre message à AFAQ..."
  },
  en: {
    welcome: "Welcome to AFAQ AI",
    description: "Your intelligent space to create and learn.",
    placeholder: "Message AFAQ..."
  }
};

const language = $("language");

function applyLanguage(value) {
  const t = translations[value];

  if (!t) return;

  document.documentElement.lang = value;
  document.documentElement.dir =
    value === "ar" ? "rtl" : "ltr";

  const heading = document.querySelector(".welcome h1");
  const description = document.querySelector(".welcome p");

  if (heading) heading.textContent = t.welcome;
  if (description) description.textContent = t.description;
  if (input) input.placeholder = t.placeholder;
}

language?.addEventListener("change", () => {
  applyLanguage(language.value);
  localStorage.setItem("afaq-language", language.value);
});

/* Settings */

const settingsDialog = $("settingsDialog");
const settingTheme = $("settingTheme");
const settingLanguage = $("settingLanguage");
const fontSizeSetting = $("fontSizeSetting");
const fontSizeValue = $("fontSizeValue");
const saveHistorySetting = $("saveHistorySetting");

function applyFontSize(value) {
  const size = Math.min(20, Math.max(12, Number(value) || 14));

  document.documentElement.style.setProperty(
    "--afaq-font-size",
    size + "px"
  );

  if (fontSizeValue) {
    fontSizeValue.textContent = String(size);
  }
}

function openSettings() {
  if (!settingsDialog) return;

  if (settingTheme) {
    settingTheme.value =
      document.body.classList.contains("light")
        ? "light"
        : "dark";
  }

  if (settingLanguage) {
    settingLanguage.value = language?.value || "ar";
  }

  if (fontSizeSetting) {
    fontSizeSetting.value =
      localStorage.getItem("afaq-font-size") || "14";
  }

  if (saveHistorySetting) {
    saveHistorySetting.checked =
      localStorage.getItem("afaq-save-history") !== "false";
  }

  if (typeof settingsDialog.showModal === "function") {
    settingsDialog.showModal();
  } else {
    settingsDialog.setAttribute("open", "");
  }
}

$("settingsBtn")?.addEventListener("click", openSettings);

$("closeSettings")?.addEventListener("click", () => {
  settingsDialog?.close();
});

settingsDialog?.addEventListener("click", (event) => {
  if (event.target === settingsDialog) {
    settingsDialog.close();
  }
});

fontSizeSetting?.addEventListener("input", () => {
  applyFontSize(fontSizeSetting.value);
});

$("saveSettings")?.addEventListener("click", () => {
  const theme = settingTheme?.value || "dark";

  applyTheme(theme);

  if (fontSizeSetting) {
    localStorage.setItem(
      "afaq-font-size",
      fontSizeSetting.value
    );

    applyFontSize(fontSizeSetting.value);
  }

  if (language && settingLanguage) {
    language.value = settingLanguage.value;
    applyLanguage(language.value);

    localStorage.setItem(
      "afaq-language",
      language.value
    );
  }

  if (saveHistorySetting) {
    const enabled = saveHistorySetting.checked;

    localStorage.setItem(
      "afaq-save-history",
      enabled ? "true" : "false"
    );

    if (!enabled) {
      localStorage.removeItem("afaq-chat-history");
    } else {
      saveConversationHistory();
    }
  }

  settingsDialog?.close();
});

/* Clear saved history */

$("clearHistoryBtn")?.addEventListener("click", () => {
  if (!confirm("هل تريد حذف سجل المحادثات المحفوظ؟")) return;

  history = [];

  localStorage.removeItem("afaq-chat-history");

  clearMessages();

  if (welcome && !welcome.isConnected) {
    chat.prepend(welcome);
  }

  alert("تم حذف سجل المحادثات المحفوظ.");
});

/* Restore preferences */

(function restorePreferences() {
  const theme = localStorage.getItem("afaq-theme");

  if (theme) {
    document.body.classList.toggle("light", theme === "light");
  }

  const savedLanguage =
    localStorage.getItem("afaq-language");

  if (savedLanguage && language) {
    language.value = savedLanguage;
    applyLanguage(savedLanguage);
  }

  applyFontSize(
    localStorage.getItem("afaq-font-size") || "14"
  );

  if (localStorage.getItem("afaq-save-history") !== "false") {
    restoreHistory();
  }
})();
