
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY
});

const EMBEDDING_MODEL = "gemini-embedding-2";
const EMBEDDING_DIMENSIONS = 768;
const EMBEDDING_BATCH_SIZE = 50;

// Generate one embedding
export const generateEmbedding = async (
  text,
  taskType = "RETRIEVAL_DOCUMENT"
) => {
  try {
    if (!text || typeof text !== "string") {
      throw new Error("Valid text is required for embedding");
    }

    const response = await ai.models.embedContent({
      model: EMBEDDING_MODEL,
      contents: text,
      config: {
        taskType,
        outputDimensionality: EMBEDDING_DIMENSIONS
      }
    });

    const embedding = response.embeddings?.[0]?.values;

    if (!embedding || embedding.length !== EMBEDDING_DIMENSIONS) {
      throw new Error("Invalid embedding returned by Gemini");
    }

    return embedding;
  } catch (error) {
    console.error("Embedding generation error:", error.message);
    throw error;
  }
};

// Generate embeddings for multiple texts

export const generateEmbeddings = async (
  texts,
  taskType = "RETRIEVAL_DOCUMENT"
) => {
  try {
    if (!Array.isArray(texts) || texts.length === 0) {
      throw new Error("A non-empty array of texts is required");
    }

    const allEmbeddings = [];

    for (
      let i = 0;
      i < texts.length;
      i += EMBEDDING_BATCH_SIZE
    ) {
      const batch = texts.slice(i, i + EMBEDDING_BATCH_SIZE);

      if (batch.some(
        (text) => !text || typeof text !== "string"
      )) {
        throw new Error("Every item must contain valid text");
      }

      // Explicitly create separate Content objects.
      const contents = batch.map((text) => ({
        role: "user",
        parts: [{ text }]
      }));

      const response = await ai.models.embedContent({
        model: EMBEDDING_MODEL,
        contents,
        config: {
          taskType,
          outputDimensionality: EMBEDDING_DIMENSIONS
        }
      });

      const embeddings = response.embeddings?.map(
        (item) => item.values
      );

      console.log("Embedding batch:", {
        inputCount: batch.length,
        outputCount: embeddings?.length || 0
      });

      if (
        !embeddings ||
        embeddings.length !== batch.length ||
        embeddings.some(
          (embedding) =>
            !embedding ||
            embedding.length !== EMBEDDING_DIMENSIONS
        )
      ) {
        throw new Error(
          `Embedding count mismatch: expected ${batch.length}, received ${embeddings?.length || 0}`
        );
      }

      allEmbeddings.push(...embeddings);
    }

    return allEmbeddings;
  } catch (error) {
    console.error("Batch embedding error:", error.message);
    throw error;
  }
};


export { EMBEDDING_DIMENSIONS };
