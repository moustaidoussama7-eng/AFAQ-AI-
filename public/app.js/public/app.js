
const chat = document.getElementById("chat");
const form = document.getElementById("chatForm");
const input = document.getElementById("message");
const welcome = document.getElementById("welcome");

let history = [];
let busy = false;

function addMessage(content, type) {
  const div = document.createElement("div");
  div.className = `message ${type}`;
  div.textContent = content;
  chat.appendChild(div);
  chat.scrollTop = chat.scrollHeight;
  return div;
}

async function sendMessage(message) {
  if (!message.trim() || busy) return;

  busy = true;
  welcome?.remove();

  addMessage(message, "user");
  input.value = "";

  const loading = addMessage("AFAQ AI يفكر...", "ai");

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
      throw new Error(data.error || "حدث خطأ أثناء الاتصال.");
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
    loading.textContent = "تعذر الاتصال: " + error.message;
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
    input.value = button.textContent;
    input.focus();
  });
});

document.getElementById("newChat").addEventListener("click", () => {
  history = [];
  chat.innerHTML = "";
  chat.appendChild(welcome);
});

document.getElementById("themeBtn").addEventListener("click", () => {
  document.body.classList.toggle("light");
});

document.getElementById("menuBtn").addEventListener("click", () => {
  document.getElementById("sidebar").classList.toggle("open");
});

const language = document.getElementById("language");

language.addEventListener("change", () => {
  const lang = language.value;

  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";

  const texts = {
    ar: {
      welcome: "مرحباً بك في AFAQ AI",
      description: "ذكاء اصطناعي بلا حدود. كيف يمكنني مساعدتك؟",
      placeholder: "اكتب رسالتك هنا...",
      newChat: "+ محادثة جديدة",
      theme: "تغيير المظهر"
    },
    fr: {
      welcome: "Bienvenue sur AFAQ AI",
      description: "Une intelligence sans frontières. Comment puis-je vous aider ?",
      placeholder: "Écrivez votre message...",
      newChat: "+ Nouvelle conversation",
      theme: "Changer le thème"
    },
    en: {
      welcome: "Welcome to AFAQ AI",
      description: "Intelligence without borders. How can I help you?",
      placeholder: "Type your message...",
      newChat: "+ New chat",
      theme: "Change theme"
    }
  };

  const t = texts[lang];

  document.querySelector(".welcome h1").textContent = t.welcome;
  document.querySelector(".welcome p").textContent = t.description;
  input.placeholder = t.placeholder;
  document.getElementById("newChat").textContent = t.newChat;
  document.getElementById("themeBtn").textContent = t.theme;
});
