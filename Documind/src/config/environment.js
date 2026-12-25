
import "dotenv/config";

export const env = {
  PORT: process.env.PORT || 5000,
  NODE_ENV: process.env.NODE_ENV || "development",

  GEMINI_API_KEY: process.env.GEMINI_API_KEY,

  GEMINI_GENERATION_MODEL: process.env.GEMINI_GENERATION_MODEL,

  GEMINI_EMBEDDING_MODEL:
    process.env.GEMINI_EMBEDDING_MODEL || "gemini-embedding-2",

  GEMINI_EMBEDDING_DIMENSIONS: Number(
    process.env.GEMINI_EMBEDDING_DIMENSIONS || 768
  ),

  CHROMA_URL: process.env.CHROMA_URL || "http://localhost:8000"
};
