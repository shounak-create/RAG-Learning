
import mongoose from "mongoose";

import Chunk from "../models/chucking.model.js";
import { getVectorCollection } from "../config/chroma.js";
import { generateEmbeddings } from "./embedding.service.js";
import { searchBM25 } from "./bm25.service.js";
import { reciprocalRankFusion } from "./rrf.service.js";

export const hybridSearch = async ({
  query,
  ownerId,
  documentId = null,
  topK = 10
}) => {
  if (!query?.trim()) {
    throw new Error("Search query is required");
  }

  const mongoFilter = {
    ownerId: new mongoose.Types.ObjectId(ownerId)
  };

  if (documentId) {
    mongoFilter.documentId =
      new mongoose.Types.ObjectId(documentId);
  }

  // 1. Load the user's chunks from MongoDB.
  const chunks = await Chunk.find(mongoFilter)
    .sort({ documentId: 1, chunkIndex: 1 })
    .lean();

  if (!chunks.length) {
    return {
      results: [],
      totalCandidates: 0
    };
  }

  // 2. Perform BM25 keyword search.
  const keywordResults = searchBM25(
    query,
    chunks,
    20
  );

  // 3. Generate query embedding.
  const [queryEmbedding] = await generateEmbeddings([query]);

  // 4. Perform ChromaDB vector search.
  const collection = await getVectorCollection();

  const filters = [
    { ownerId: { $eq: ownerId.toString() } },
    { type: { $eq: "chunk" } }
  ];

  if (documentId) {
    filters.push({
      documentId: { $eq: documentId.toString() }
    });
  }

  const vectorResults = await collection.query({
    queryEmbeddings: [queryEmbedding],
    nResults: 20,
    where: {
      $and: filters
    },
    include: ["metadatas", "distances"]
  });

  const vectorIds = vectorResults.ids?.[0] || [];

  // 5. Convert vector results to ranked candidates.
  const vectorRanking = vectorIds.map((id) => ({ id }));

  const keywordRanking = keywordResults.map(
    (item) => ({ id: item.id })
  );

  // 6. Combine both rankings using RRF.
  const fusedResults = reciprocalRankFusion(
    [vectorRanking, keywordRanking],
    topK
  );
  console.log("VECTOR RESULTS:", vectorRanking);

  // 7. Map fused IDs back to MongoDB chunks.
  const chunkMap = new Map(
    chunks.map((chunk) => [
      `${chunk.documentId}:chunk:${chunk.chunkIndex}`,
      chunk
    ])
  );

  const results = fusedResults
    .map((item, index) => {
      const chunk = chunkMap.get(item.id);

      if (!chunk) return null;

      return {
        reference: `R${index + 1}`,
        chunkId: item.id,
        documentId: chunk.documentId,
        chunkIndex: chunk.chunkIndex,
        sourceName: chunk.metadata.sourceName,
        content: chunk.content,
        fusionScore: item.score
      };
    })
    .filter(Boolean);

  return {
    results,
    totalCandidates: fusedResults.length
  };
};
