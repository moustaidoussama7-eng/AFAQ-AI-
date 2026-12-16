
require("dotenv").config();

const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "public")));

app.get("/api/health", (req, res) => {
  res.json({
    status: "online",
    name: "AFAQ AI"
  });
});

app.post("/api/chat", async (req, res) => {
  try {
    const { message, history = [] } = req.body;

    if (!message || typeof message !== "string") {
      return res.status(400).json({
        error: "Please enter a message."
      });
    }

    if (!process.env.AI_API_KEY) {
      return res.status(503).json({
        error: "AI service is not configured yet."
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

    const response = await fetch(
      `${process.env.AI_BASE_URL || "https://openrouter.ai/api/v1"}/chat/completions`,
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${process.env.AI_API_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: process.env.AI_MODEL || "openai/gpt-4o-mini",
          messages: [
            {
              role: "system",
              content: "You are AFAQ AI, a helpful multilingual assistant. Respond in the user's language."
            },
            ...safeHistory,
            {
              role: "user",
              content: message.slice(0, 4000)
            }
          ]
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return res.status(502).json({
        error: "The AI provider could not complete the request."
      });
    }

    res.json({
      reply: data.choices?.[0]?.message?.content || "No response received."
    });

  } catch (error) {
    console.error("Chat error:", error.message);

    res.status(500).json({
      error: "An internal server error occurred."
    });
  }
});

app.listen(PORT, () => {
  console.log(`AFAQ AI running on port ${PORT}`);
});
