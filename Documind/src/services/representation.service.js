
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY
});

const GENERATION_MODEL =
  process.env.GEMINI_GENERATION_MODEL || "gemini-3.5-flash-lite";

export const generateRepresentations = async (content) => {
  try {
    if (!content || typeof content !== "string") {
      throw new Error("Valid chunk content is required");
    }

    const prompt = `
You are preparing document content for a multi-vector RAG system.

Analyze the following text.

Return valid JSON with exactly these fields:
{
  "summary": "A concise but informative summary",
  "questions": [
    "Question 1",
    "Question 2",
    "Question 3"
  ]
}

Rules:
- Preserve the original meaning.
- Do not introduce facts that are not in the text.
- Questions must be answerable using the provided text.
- Questions should represent different ways a user might search.
- Do not include markdown or additional commentary.

TEXT:
${content}
`;

    const response = await ai.models.generateContent({
      model: GENERATION_MODEL,
      contents: prompt,
      config: {
        responseMimeType: "application/json"
      }
    });

    const result = JSON.parse(response.text);

    if (
      typeof result.summary !== "string" ||
      !result.summary.trim() ||
      !Array.isArray(result.questions) ||
      result.questions.length !== 3 ||
      result.questions.some(
        (question) =>
          typeof question !== "string" || !question.trim()
      )
    ) {
      throw new Error("Invalid representation response");
    }

    return {
      summary: result.summary.trim(),
      questions: result.questions.map((question) => question.trim())
    };
  } catch (error) {
    console.error("Representation generation error:", error.message);
    throw error;
  }
};
