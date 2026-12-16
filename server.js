
require("dotenv").config();

const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: "1mb" }));

app.use(express.static(path.join(__dirname, "public")));

// فحص حالة التطبيق
app.get("/api/health", (req, res) => {
  res.json({
    status: "online",
    name: "AFAQ AI",
    message: "آفاق AI يعمل بنجاح"
  });
});

// استقبال رسائل الذكاء الاصطناعي
app.post("/api/chat", async (req, res) => {
  try {
    const { message, history = [] } = req.body;

    if (typeof message !== "string" || !message.trim()) {
      return res.status(400).json({
        error: "الرجاء كتابة رسالة صحيحة."
      });
    }

    if (!process.env.AI_API_KEY) {
      return res.status(503).json({
        error: "لم يتم إعداد مفتاح خدمة الذكاء الاصطناعي."
      });
    }

    const safeHistory = Array.isArray(history)
      ? history.slice(-10).filter(item =>
          item &&
          ["user", "assistant"].includes(item.role) &&
          typeof item.content === "string"
        ).map(item => ({
          role: item.role,
          content: item.content.slice(0, 4000)
        }))
      : [];

    const baseUrl = (
      process.env.AI_BASE_URL ||
      "https://openrouter.ai/api/v1"
    ).replace(/\/+$/, "");

    const response = await fetch(
      `${baseUrl}/chat/completions`,
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${process.env.AI_API_KEY}`,
          "Content-Type": "application/json",
          "HTTP-Referer": "https://afaq-ai.example",
          "X-Title": "AFAQ AI"
        },
        body: JSON.stringify({
          model: process.env.AI_MODEL || "openai/gpt-4o-mini",
          messages: [
            {
              role: "system",
              content: "You are AFAQ AI, a helpful multilingual assistant. Respond in the user's language, including Arabic, French and English."
            },
            ...safeHistory,
            {
              role: "user",
              content: message.trim().slice(0, 4000)
            }
          ]
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("AI Provider Error:", data);
      return res.status(502).json({
        error: "تعذر الحصول على إجابة من خدمة الذكاء الاصطناعي."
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
    console.error("Server Error:", error);

    res.status(500).json({
      error: "حدث خطأ داخلي. حاول مرة أخرى."
    });
  }
});

// تشغيل التطبيق
app.listen(PORT, () => {
  console.log(`AFAQ AI is running on port ${PORT}`);
});
