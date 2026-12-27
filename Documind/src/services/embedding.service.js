import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY
});

const EMBEDDING_MODEL = "gemini-embedding-2";

export const generateEmbedding = async (text) => {
  try {
    if (!text || typeof text !== "string") {
      throw new Error("Valid text is required for embedding");
    }

    const response = await ai.models.embedContent({
      model: EMBEDDING_MODEL,
      contents: text
    });

    return response.embeddings[0].values;
  } catch (error) {
    console.error("Embedding generation error:", error.message);
    throw error;
  }
};