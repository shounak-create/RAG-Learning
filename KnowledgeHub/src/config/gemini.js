import { GoogleGenAI } from "@google/genai";
import { env } from "./environment.js";

if (!env.GEMINI_API_KEY) {
  throw new Error("GEMINI_API_KEY is missing");
}

const gemini = new GoogleGenAI({
  apiKey: env.GEMINI_API_KEY
});

export default gemini;