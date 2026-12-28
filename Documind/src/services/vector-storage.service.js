
import Chunk from "../models/chunk.model.js";

import { generateEmbeddings } from "./embedding.service.js";
import { generateRepresentations } from "./representation.service.js";
import { getChunkCollection } from "./chroma-collection.service.js";

const REPRESENTATION_BATCH_SIZE = 5;
const STORAGE_BATCH_SIZE = 50;

// Convert one child chunk into five representations
const prepareChunkRepresentations = async (chunk) => {
  const generated = await generateRepresentations(chunk.content);

  return [
    {
      id: `${chunk._id}::original`,
      content: chunk.content,
      type: "original"
    },
    {
      id: `${chunk._id}::summary`,
      content: generated.summary,
      type: "summary"
    },
    ...generated.questions.map((question, index) => ({
      id: `${chunk._id}::question::${index}`,
      content: question,
      type: "question"
    }))
  ].map((representation) => ({
    ...representation,
    sourceChunkId: chunk._id.toString(),
    documentId: chunk.documentId.toString(),
    parentId: chunk.parentId?.toString() || "",
    pageNumber: chunk.pageNumber ?? 0,
    chunkIndex: chunk.chunkIndex,
    sectionTitle: chunk.sectionTitle || ""
  }));
};

// Store prepared representations in ChromaDB
const storeRepresentationBatch = async (
  collection,
  representations
) => {
  const embeddings = await generateEmbeddings(
    representations.map((item) => item.content),
    "RETRIEVAL_DOCUMENT"
  );

  await collection.upsert({
    ids: representations.map((item) => item.id),

    embeddings,

    documents: representations.map(
      (item) => item.content
    ),

    metadatas: representations.map((item) => ({
      sourceChunkId: item.sourceChunkId,
      documentId: item.documentId,
      parentId: item.parentId,
      pageNumber: item.pageNumber,
      chunkIndex: item.chunkIndex,
      sectionTitle: item.sectionTitle,
      representationType: item.type
    }))
  });
};

// Embed and store every child chunk belonging to a document
export const embedAndStoreDocument = async (documentId) => {
  try {
    const collection = await getChunkCollection();

    const childChunks = await Chunk.find({
      documentId,
      chunkType: "child"
    }).lean();

    if (childChunks.length === 0) {
      throw new Error("No child chunks found for this document");
    }

    let totalRepresentations = 0;

    for (
      let i = 0;
      i < childChunks.length;
      i += REPRESENTATION_BATCH_SIZE
    ) {
      const chunkBatch = childChunks.slice(
        i,
        i + REPRESENTATION_BATCH_SIZE
      );

      const representationGroups = await Promise.all(
        chunkBatch.map(prepareChunkRepresentations)
      );

      const representations = representationGroups.flat();

      for (
        let j = 0;
        j < representations.length;
        j += STORAGE_BATCH_SIZE
      ) {
        const storageBatch = representations.slice(
          j,
          j + STORAGE_BATCH_SIZE
        );

        await storeRepresentationBatch(
          collection,
          storageBatch
        );

        totalRepresentations += storageBatch.length;
      }
    }

    return {
      documentId: documentId.toString(),
      totalChildChunks: childChunks.length,
      totalRepresentations,
      representationsPerChunk: 5
    };
  } catch (error) {
    console.error("Document vector storage error:", error.message);
    throw error;
  }
};
