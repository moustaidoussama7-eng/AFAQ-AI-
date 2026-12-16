
const chat = document.getElementById("chat");
const form = document.getElementById("chatForm");
const input = document.getElementById("message");
const welcome = document.getElementById("welcome");
const fileInput = document.getElementById("fileInput");
const filePreview = document.getElementById("filePreview");
const imageBtn = document.getElementById("imageBtn");
const voiceBtn = document.getElementById("voiceBtn");
const generateImageBtn = document.getElementById("generateImageBtn");

let history = [];
let busy = false;
let selectedFiles = [];

function addMessage(content, type) {
  const div = document.createElement("div");
  div.className = `message ${type}`;
  div.textContent = content;
  chat.appendChild(div);
  chat.scrollTop = chat.scrollHeight;
  return div;
}

function resetChat() {
  history = [];
  saveConversationHistory();
  chat.innerHTML = "";
  if (welcome) chat.appendChild(welcome);
  input.focus();
}

document.getElementById("newChat")?.addEventListener("click", resetChat);
document.getElementById("newChatTop")?.addEventListener("click", resetChat);

document.getElementById("themeBtn")?.addEventListener("click", () => {
  document.body.classList.toggle("light");
  localStorage.setItem("afaq-theme", document.body.classList.contains("light") ? "light" : "dark");
  const themeSetting = document.getElementById("settingTheme");
  if (themeSetting) themeSetting.value = document.body.classList.contains("light") ? "light" : "dark";
});

document.getElementById("menuBtn")?.addEventListener("click", () => {
  document.getElementById("sidebar")?.classList.toggle("open");
});

// عرض الملفات المختارة
function showSelectedFiles() {
  if (!filePreview) return;

  filePreview.textContent = selectedFiles.length
    ? "الملفات المختارة: " +
      selectedFiles.map(file => file.name).join("، ")
    : "";
}

fileInput?.addEventListener("change", () => {
  selectedFiles = Array.from(fileInput.files || []);
  showSelectedFiles();
});

imageBtn?.addEventListener("click", () => {
  if (!fileInput) return;

  fileInput.accept = "image/*";
  fileInput.click();
});

document.querySelector('label[for="fileInput"]')?.addEventListener("click", () => {
  if (fileInput) {
    fileInput.accept =
      ".pdf,.docx,.xlsx,.xls,.pptx,.txt,.csv,.jpg,.jpeg,.png,.webp";
  }
});

// التعرف على الصوت
const SpeechRecognition =
  window.SpeechRecognition || window.webkitSpeechRecognition;

if (SpeechRecognition && voiceBtn) {
  const recognition = new SpeechRecognition();
  recognition.lang = "ar-MA";
  recognition.interimResults = false;

  recognition.addEventListener("result", event => {
    const spokenText = event.results[0][0].transcript;
    input.value = [input.value, spokenText].filter(Boolean).join(" ").trim();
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

// تحليل الملفات فعلياً
async function analyzeFile(file, question) {
  const formData = new FormData();

  formData.append("file", file);
  formData.append(
    "question",
    question ||
      "حلل هذا الملف تلقائياً، واشرح محتواه واستخرج أهم المعلومات."
  );

  const response = await fetch("/api/analyze-file", {
    method: "POST",
    body: formData
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || "تعذر تحليل الملف.");
  }

  return data.reply;
}

// إرسال الرسائل والملفات
async function sendMessage(message) {
  if (busy) return;

  const files = [...selectedFiles];
  const question = message.trim();

  if (!question && files.length === 0) return;

  busy = true;
  welcome?.remove();

  if (question) {
    addMessage(question, "user");
  }

  input.value = "";

  selectedFiles = [];
  if (fileInput) fileInput.value = "";
  showSelectedFiles();

  const loading = addMessage(
    files.length ? "آفاق يقرأ ملفاتك ويحلل محتواها..." : "آفاق يفكر الآن...",
    "ai"
  );

  try {
    let reply;

    if (files.length) {
      if (files.length > 1) {
        throw new Error("ارفع ملفاً واحداً في كل مرة حالياً.");
      }

      reply = await analyzeFile(files[0], question);
    } else {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          message: question,
          history
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "تعذر الاتصال بالخدمة.");
      }

      reply = data.reply;

      history.push(
        { role: "user", content: question },
        { role: "assistant", content: reply }
      );

      if (history.length > 20) {
        history = history.slice(-20);
      }
      saveConversationHistory();
    }

    loading.textContent = reply;

  } catch (error) {
    loading.textContent = "حدث خطأ: " + error.message;
  } finally {
    busy = false;
  }
}

form?.addEventListener("submit", event => {
  event.preventDefault();
  sendMessage(input.value);
});

document.querySelectorAll(".suggestion").forEach(button => {
  button.addEventListener("click", () => {
    input.value = button.textContent.replace(/^\S+\s*/, "");
    input.focus();
  });
});

// اللغات
const language = document.getElementById("language");

const translations = {
  ar: {
    welcome: "مرحباً بك في AFAQ AI",
    description: "مساحتك الذكية للإبداع والتعلم والإنجاز.",
    placeholder: "اكتب رسالتك إلى آفاق...",
    newChat: "＋ محادثة جديدة",
    theme: "◐ تغيير المظهر"
  },
  fr: {
    welcome: "Bienvenue sur AFAQ AI",
    description: "Votre espace intelligent pour créer et apprendre.",
    placeholder: "Écrivez votre message à AFAQ...",
    newChat: "＋ Nouvelle conversation",
    theme: "◐ Changer le thème"
  },
  en: {
    welcome: "Welcome to AFAQ AI",
    description: "Your intelligent space to create and learn.",
    placeholder: "Message AFAQ...",
    newChat: "＋ New chat",
    theme: "◐ Change appearance"
  }
};

language?.addEventListener("change", () => {
  const t = translations[language.value];
  if (!t) return;

  document.documentElement.lang = language.value;
  document.documentElement.dir =
    language.value === "ar" ? "rtl" : "ltr";

  const heading = document.querySelector(".welcome h1");
  const description = document.querySelector(".welcome p");

  if (heading) heading.textContent = t.welcome;
  if (description) description.textContent = t.description;

  input.placeholder = t.placeholder;

  const newChat = document.getElementById("newChat");
  const themeBtn = document.getElementById("themeBtn");

  if (newChat) newChat.textContent = t.newChat;
  if (themeBtn) themeBtn.textContent = t.theme;
});

// توليد الصور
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
  generateImageBtn.textContent = "⏳ جارٍ توليد الصورة...";

  welcome?.remove();
  addMessage("🎨 " + prompt, "user");

  const loading = addMessage("آفاق يصمم صورتك الآن...", "ai");

  try {
    const response = await fetch("/api/generate-image", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ prompt })
    });

    const data = await response.json();

    if (!response.ok || !data.image) {
      throw new Error(data.error || "تعذر توليد الصورة.");
    }

    loading.textContent = "تم إنشاء الصورة بنجاح!";

    const image = document.createElement("img");
    image.src = data.image;
    image.alt = prompt;
    image.style.width = "100%";
    image.style.maxWidth = "600px";
    image.style.borderRadius = "16px";
    image.style.display = "block";
    image.style.marginTop = "12px";

    loading.appendChild(image);
    input.value = "";

  } catch (error) {
    loading.textContent = "حدث خطأ: " + error.message;
  } finally {
    busy = false;
    generateImageBtn.disabled = false;
    generateImageBtn.textContent = "🎨 توليد صورة";
  }
});


// ===== AFAQ AI SETTINGS & LOCAL PREFERENCES =====
const settingsDialog = document.getElementById("settingsDialog");
const settingsBtn = document.getElementById("settingsBtn");
const closeSettings = document.getElementById("closeSettings");
const settingTheme = document.getElementById("settingTheme");
const settingLanguage = document.getElementById("settingLanguage");
const fontSizeSetting = document.getElementById("fontSizeSetting");
const fontSizeValue = document.getElementById("fontSizeValue");
const saveHistorySetting = document.getElementById("saveHistorySetting");

function saveConversationHistory() {
  try {
    if (localStorage.getItem("afaq-save-history") === "false") {
      localStorage.removeItem("afaq-chat-history");
      return;
    }
    localStorage.setItem("afaq-chat-history", JSON.stringify(history.slice(-20)));
  } catch (error) {
    console.warn("Could not save local chat history:", error);
  }
}

function applyFontSize(value) {
  const size = Math.min(20, Math.max(12, Number(value) || 13));
  document.documentElement.style.setProperty("--afaq-font-size", size + "px");
  if (fontSizeValue) fontSizeValue.textContent = size;
}

function openSettings() {
  if (!settingsDialog) return;
  settingTheme.value = document.body.classList.contains("light") ? "light" : "dark";
  settingLanguage.value = language?.value || "ar";
  fontSizeSetting.value = localStorage.getItem("afaq-font-size") || "13";
  fontSizeValue.textContent = fontSizeSetting.value;
  saveHistorySetting.checked = localStorage.getItem("afaq-save-history") !== "false";
  if (typeof settingsDialog.showModal === "function") settingsDialog.showModal();
  else settingsDialog.setAttribute("open", "");
}

settingsBtn?.addEventListener("click", openSettings);
closeSettings?.addEventListener("click", () => settingsDialog.close());
settingsDialog?.addEventListener("click", event => {
  if (event.target === settingsDialog) settingsDialog.close();
});

fontSizeSetting?.addEventListener("input", () => applyFontSize(fontSizeSetting.value));

document.getElementById("saveSettings")?.addEventListener("click", () => {
  const isLight = settingTheme.value === "light";
  document.body.classList.toggle("light", isLight);
  localStorage.setItem("afaq-theme", isLight ? "light" : "dark");
  localStorage.setItem("afaq-font-size", fontSizeSetting.value);
  applyFontSize(fontSizeSetting.value);

  if (language && language.value !== settingLanguage.value) {
    language.value = settingLanguage.value;
    language.dispatchEvent(new Event("change"));
  }

  localStorage.setItem("afaq-language", settingLanguage.value);
  localStorage.setItem("afaq-save-history", saveHistorySetting.checked ? "true" : "false");
  if (saveHistorySetting.checked) saveConversationHistory();
  else localStorage.removeItem("afaq-chat-history");

  settingsDialog.close();
});

document.getElementById("clearHistoryBtn")?.addEventListener("click", () => {
  if (!confirm("هل تريد حذف سجل المحادثات المحفوظ على هذا الجهاز؟")) return;
  history = [];
  localStorage.removeItem("afaq-chat-history");
  chat.querySelectorAll(".message").forEach(message => message.remove());
  if (welcome && !welcome.isConnected) chat.appendChild(welcome);
  alert("تم حذف سجل المحادثات المحفوظ على هذا الجهاز.");
});

(function restorePreferences() {
  const theme = localStorage.getItem("afaq-theme");
  if (theme) document.body.classList.toggle("light", theme === "light");

  const savedLanguage = localStorage.getItem("afaq-language");
  if (savedLanguage && language) {
    language.value = savedLanguage;
    language.dispatchEvent(new Event("change"));
  }

  const savedFontSize = localStorage.getItem("afaq-font-size") || "13";
  applyFontSize(savedFontSize);

  if (localStorage.getItem("afaq-save-history") !== "false") {
    try {
      const saved = JSON.parse(localStorage.getItem("afaq-chat-history") || "[]");
      if (Array.isArray(saved)) {
        history = saved.filter(item =>
          item && ["user", "assistant"].includes(item.role) &&
          typeof item.content === "string"
        ).slice(-20);
      }
    } catch {
      history = [];
    }
  }
})();
