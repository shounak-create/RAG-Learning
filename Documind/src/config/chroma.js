import { ChromaClient } from "chromadb";
import { env } from "./environment.js";

const chromaUrl = new URL(env.CHROMA_URL);

const chromaClient = new ChromaClient({
  host: chromaUrl.hostname,
  port: Number(chromaUrl.port || 8000),
  ssl: chromaUrl.protocol === "https:"
});

let collection;

export const getVectorCollection = async () => {
  if (collection) return collection;

  collection = await chromaClient.getOrCreateCollection({
    name: "knowledgehub",
    metadata: {
      "hnsw:space": "cosine"
    }
  });

  return collection;
};

export const checkChromaConnection = async () => {
  return await chromaClient.heartbeat();
};