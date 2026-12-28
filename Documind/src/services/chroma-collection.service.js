
import chromaClient from "../config/chroma.js";

const COLLECTION_NAME = "documind_chunks";

export const getChunkCollection = async () => {
  try {
    const collection = await chromaClient.getOrCreateCollection({
      name: COLLECTION_NAME,
      metadata: {
        "hnsw:space": "cosine"
      },
      embeddingFunction: null
    });

    return collection;
  } catch (error) {
    console.error("ChromaDB collection error:", error.message);
    throw error;
  }
};
