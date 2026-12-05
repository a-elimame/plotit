const { GoogleGenAI } = require("@google/genai");

const express = require("express");
const cors = require("cors");
require("dotenv").config();
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});

const app = express();

app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.send(`Plotit server is running! `);
});

const PORT = 3000;

app.post("/api/chat", async (req, res) => {
  const message = req.body.message;

  if (!message) {
    return res.status(400).json({
      error: "Message is required",
    });
  }

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: message,
    });

    res.json({ reply: response.text });
  } catch (error) {
    console.error("Gemini API error:", error);

    const isQuotaError =
      error.status === 429 ||
      error.code === 429 ||
      error.message?.includes("RESOURCE_EXHAUSTED");

    res.status(isQuotaError ? 429 : 500).json({
      reply: isQuotaError
        ? "Daily API limit reached. Please try again later."
        : "Something went wrong. Please try again later.",
    });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
