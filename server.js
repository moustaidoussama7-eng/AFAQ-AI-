
require("dotenv").config();

const express = require("express");
const path = require("path");

const app = express();

app.use(express.json({ limit: "2mb" }));
app.use(express.static(path.join(__dirname, "public")));

// فحص حالة الخادم
app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    app: "AFAQ AI",
    message: "AFAQ AI server is running"
  });
});

// الاتصال بالذكاء الاصطناعي
app.post("/api/chat", async (req, res) => {
  try {
    const { message, history = [] } = req.body || {};

    if (!message || typeof message !== "string" || !message.trim()) {
      return res.status(400).json({
        error: "المرجو كتابة رسالة صحيحة."
      });
    }

    const apiKey = process.env.AI_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        error: "لم يتم إعداد مفتاح خدمة الذكاء الاصطناعي."
      });
    }

    const baseUrl = (
      process.env.AI_BASE_URL ||
      "https://openrouter.ai/api/v1"
    ).replace(/\/+$/, "");

    const model =
      process.env.AI_MODEL || "openai/gpt-4o-mini";

    const safeHistory = Array.isArray(history)
      ? history
          .filter(item =>
            item &&
            ["user", "assistant"].includes(item.role) &&
            typeof item.content === "string"
          )
          .slice(-10)
          .map(item => ({
            role: item.role,
            content: item.content.slice(0, 4000)
          }))
      : [];

    const messages = [
      {
        role: "system",
        content:
          "أنت AFAQ AI، مساعد ذكي متعدد اللغات. أجب بوضوح ودقة وبأسلوب مفيد. استعمل لغة المستخدم، وكن صريحاً عندما لا تعرف الإجابة."
      },
      ...safeHistory,
      {
        role: "user",
        content: message.trim().slice(0, 8000)
      }
    ];

    const response = await fetch(
      `${baseUrl}/chat/completions`,
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "HTTP-Referer":
            process.env.APP_URL || "https://afaq-ai.vercel.app",
          "X-Title": "AFAQ AI"
        },
        body: JSON.stringify({
          model,
          messages,
          temperature: 0.7
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("AI provider error:", data);

      return res.status(502).json({
        error: "تعذر الحصول على رد من خدمة الذكاء الاصطناعي."
      });
    }

    const reply = data.choices?.[0]?.message?.content;

    if (!reply) {
      return res.status(502).json({
        error: "لم تصل إجابة صالحة من خدمة الذكاء الاصطناعي."
      });
    }

    res.json({ reply });

  } catch (error) {
    console.error("Server error:", error);

    res.status(500).json({
      error: "حدث خطأ داخلي. حاول مرة أخرى."
    });
  }
});

// تشغيل الخادم
const PORT = process.env.PORT || 3000;

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`AFAQ AI running on port ${PORT}`);
  });
}

module.exports = app;
