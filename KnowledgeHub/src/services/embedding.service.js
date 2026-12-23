import gemini from "../config/gemini.js";
import { env } from "../config/environment.js";

export const generateEmbeddings = async (texts) => {
  if (!Array.isArray(texts) || texts.length === 0) {
    throw new Error("Texts must be a non-empty array");
  }

  const embeddings = [];

  // Generate one independent embedding per text.
  for (const text of texts) {
    const response = await gemini.models.embedContent({
      model: env.GEMINI_EMBEDDING_MODEL,
      contents: text,
      config: {
        outputDimensionality: env.GEMINI_EMBEDDING_DIMENSIONS
      }
    });

    const values = response.embeddings?.[0]?.values;

    if (
      !values ||
      values.length !== env.GEMINI_EMBEDDING_DIMENSIONS
    ) {
      throw new Error("Invalid embedding response from Gemini");
    }

    embeddings.push(values);
  }

  return embeddings;
};
