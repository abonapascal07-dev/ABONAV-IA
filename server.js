require("dotenv").config();

const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 10000;

app.use(express.json({ limit: "1mb" }));
app.use(express.static(__dirname));

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.get("/health", (req, res) => {
  res.json({
    status: "ok",
    service: "ABONAVA AI"
  });
});

// Generate quiz questions with Gemini
app.post("/api/quiz", async (req, res) => {
  try {
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        error: "Gemini API key is not configured."
      });
    }

    const topic = String(req.body.topic || "").trim();
    const difficulty = String(req.body.difficulty || "Medium");
    const count = Math.min(
      Math.max(parseInt(req.body.count, 10) || 5, 1),
      15
    );

    if (!topic || topic.length > 150) {
      return res.status(400).json({
        error: "Please provide a valid topic."
      });
    }

    const prompt = `
Create ${count} multiple-choice quiz questions about: ${topic}.
Difficulty: ${difficulty}.

Return ONLY valid JSON in this exact format:
{
  "questions": [
    {
      "question": "Question text",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "answer": "Option A",
      "explanation": "Explanation of the correct answer"
    }
  ]
}

Make sure every question has four options and one correct answer.
`;

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=" + encodeURIComponent(apiKey),
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          contents: [{
            parts: [{ text: prompt }]
          }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.7
          }
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("Gemini error:", data);
      return res.status(502).json({
        error: "The AI quiz generator is temporarily unavailable."
      });
    }

    const generatedText =
      data.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!generatedText) {
      return res.status(502).json({
        error: "Gemini returned an empty response."
      });
    }

    const quiz = JSON.parse(generatedText);

    if (!Array.isArray(quiz.questions)) {
      throw new Error("Invalid quiz format");
    }

    res.json(quiz);

  } catch (error) {
    console.error("Quiz error:", error.message);
    res.status(500).json({
      error: "Unable to generate the quiz. Please try again."
    });
  }
});

app.listen(PORT, () => {
  console.log(`ABONAVA AI running on port ${PORT}`);
});
      
