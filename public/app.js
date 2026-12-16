
const chat = document.getElementById("chat");
const form = document.getElementById("chatForm");
const input = document.getElementById("message");
const welcome = document.getElementById("welcome");
const fileInput = document.getElementById("fileInput");
const filePreview = document.getElementById("filePreview");
const imageBtn = document.getElementById("imageBtn");
const voiceBtn = document.getElementById("voiceBtn");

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
  chat.innerHTML = "";
  if (welcome) chat.appendChild(welcome);
  input.focus();
}

document.getElementById("newChat")?.addEventListener("click", resetChat);
document.getElementById("newChatTop")?.addEventListener("click", resetChat);

document.getElementById("themeBtn")?.addEventListener("click", () => {
  document.body.classList.toggle("light");
});

document.getElementById("menuBtn")?.addEventListener("click", () => {
  document.getElementById("sidebar")?.classList.toggle("open");
});

function showSelectedFiles() {
  if (!filePreview) return;
  filePreview.textContent = selectedFiles.length
    ? "الملفات المختارة: " + selectedFiles.map(file => file.name).join("، ")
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
    fileInput.accept = ".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.jpg,.jpeg,.png,.webp,.mp3,.wav,.mp4,.webm";
  }
});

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
    } catch (error) {
      voiceBtn.textContent = "🎙";
    }
  });
} else if (voiceBtn) {
  voiceBtn.addEventListener("click", () => {
    alert("التعرف على الصوت غير مدعوم في هذا المتصفح.");
  });
}

async function sendMessage(message) {
  if (!message.trim() || busy) return;

  busy = true;
  welcome?.remove();

  addMessage(message, "user");
  input.value = "";

  if (selectedFiles.length) {
    addMessage(
      "تم اختيار: " +
      selectedFiles.map(file => file.name).join("، ") +
      ". تحليل الملفات لم يتم تفعيله بعد.",
      "ai"
    );

    selectedFiles = [];
    if (fileInput) fileInput.value = "";
    showSelectedFiles();
  }

  const loading = addMessage("آفاق يفكر الآن...", "ai");

  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        message,
        history
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "تعذر الاتصال بالخدمة.");
    }

    loading.textContent = data.reply;

    history.push(
      { role: "user", content: message },
      { role: "assistant", content: data.reply }
    );

    if (history.length > 20) {
      history = history.slice(-20);
    }

  } catch (error) {
    loading.textContent = "حدث خطأ: " + error.message;
  } finally {
    busy = false;
  }
}

form.addEventListener("submit", event => {
  event.preventDefault();
  sendMessage(input.value);
});

document.querySelectorAll(".suggestion").forEach(button => {
  button.addEventListener("click", () => {
    input.value = button.textContent.replace(/^\\S+\\s*/, "");
    input.focus();
  });
});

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
  const lang = language.value;
  const t = translations[lang];

  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";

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

const generateImageBtn = document.getElementById("generateImageBtn");

generateImageBtn?.addEventListener("click", async () => {
  const prompt = input.value.trim();

  if (!prompt) {
    alert("اكتب وصف الصورة التي تريد إنشاءها أولاً.");
    input.focus();
    return;
  }

  generateImageBtn.disabled = true;
  generateImageBtn.textContent = "⏳ جارٍ توليد الصورة...";

  welcome?.remove();
  addMessage("🎨 أريد إنشاء صورة: " + prompt, "user");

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
    generateImageBtn.disabled = false;
    generateImageBtn.innerHTML = "🎨 توليد صورة";
  }
});
