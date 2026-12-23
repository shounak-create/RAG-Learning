import fs from "fs/promises";
import { getVectorCollection } from "../config/chroma.js";
import { generateEmbeddings } from "./embedding.service.js";
import { env } from "../config/environment.js";

const BATCH_SIZE = 25;

const createDocumentEmbedding = (embeddings) => {
  const dimensions = embeddings[0].length;

  const average = Array(dimensions).fill(0);

  for (const embedding of embeddings) {
    embedding.forEach((value, index) => {
      average[index] += value;
    });
  }

  for (let i = 0; i < dimensions; i++) {
    average[i] /= embeddings.length;
  }

  const magnitude = Math.sqrt(
    average.reduce((sum, value) => sum + value * value, 0)
  );

  if (magnitude === 0) {
    throw new Error("Cannot create document embedding");
  }

  return average.map((value) => value / magnitude);
};

export const storeDocumentVectors = async (document, chunks) => {
  if (!chunks.length) {
    throw new Error("No chunks found for embedding");
  }

  const collection = await getVectorCollection();

  const ownerId = document.ownerId.toString();
  const documentId = document._id.toString();

  const allEmbeddings = [];
  const expectedChunkIds = [];

  // Generate and store chunk embeddings in batches.
  for (let i = 0; i < chunks.length; i += BATCH_SIZE) {
    const batch = chunks.slice(i, i + BATCH_SIZE);

    const embeddings = await generateEmbeddings(
      batch.map((chunk) => chunk.content)
    );

    const ids = batch.map(
      (chunk) => `${documentId}:chunk:${chunk.chunkIndex}`
    );

    const metadatas = batch.map((chunk) => ({
      ownerId,
      documentId,
      type: "chunk",
      chunkIndex: chunk.chunkIndex,
      sourceName: document.originalName,
      characterCount: chunk.metadata.characterCount
    }));

    await collection.upsert({
      ids,
      documents: batch.map((chunk) => chunk.content),
      embeddings,
      metadatas
    });

    allEmbeddings.push(...embeddings);
    expectedChunkIds.push(...ids);
  }

  // Create a document-level vector from the average chunk embedding.
  const documentEmbedding = createDocumentEmbedding(allEmbeddings);

  const cleanedText = await fs.readFile(
    document.cleanedTextPath,
    "utf-8"
  );

  // Store the complete cleaned document as a separate record.
  await collection.upsert({
    ids: [`${documentId}:document`],
    documents: [cleanedText],
    embeddings: [documentEmbedding],
    metadatas: [{
      ownerId,
      documentId,
      type: "document",
      sourceName: document.originalName,
      pageCount: document.pageCount,
      chunkCount: chunks.length
    }]
  });

  // Remove obsolete chunk records if the document was re-chunked.
  const existingChunks = await collection.get({
    where: {
      $and: [
        { ownerId: { $eq: ownerId } },
        { documentId: { $eq: documentId } },
        { type: { $eq: "chunk" } }
      ]
    }
  });

  const expectedIds = new Set(expectedChunkIds);

  const obsoleteIds = existingChunks.ids.filter(
    (id) => !expectedIds.has(id)
  );

  if (obsoleteIds.length) {
    await collection.delete({
      ids: obsoleteIds
    });
  }

  return {
    chunkCount: chunks.length,
    documentCount: 1,
    totalVectors: chunks.length + 1,
    dimensions: env.GEMINI_EMBEDDING_DIMENSIONS
  };
};