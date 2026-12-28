
import Chunk from "../models/chunk.model.js";

import { generateEmbedding } from "./embedding.service.js";
import { getChunkCollection } from "./chroma-collection.service.js";

// Maximum accepted cosine distance
const MAX_COSINE_DISTANCE = 0.35;

export const retrieveMultiVectorResults = async ({
  query,
  documentId = null,
  topK = 5
}) => {
  try {
    if (!query || typeof query !== "string" || !query.trim()) {
      throw new Error("A valid search query is required");
    }

    if (!Number.isInteger(topK) || topK < 1 || topK > 20) {
      throw new Error("topK must be between 1 and 20");
    }

    // 1. Convert the search query into an embedding
    const queryEmbedding = await generateEmbedding(
      query,
      "RETRIEVAL_QUERY"
    );

    // 2. Connect to the ChromaDB collection
    const collection = await getChunkCollection();

    // 3. Apply document-level filtering if documentId is provided
    const where = documentId
      ? { documentId: documentId.toString() }
      : undefined;

    // 4. Retrieve vector matches
    const results = await collection.query({
      queryEmbeddings: [queryEmbedding],
      nResults: Math.min(topK * 5, 100),
      where
    });

    const ids = results.ids?.[0] || [];
    const metadatas = results.metadatas?.[0] || [];
    const distances = results.distances?.[0] || [];

    const matchedSources = new Map();

    // 5. Filter irrelevant matches and deduplicate source chunks
    for (let i = 0; i < ids.length; i++) {
      const metadata = metadatas[i];
      const distance = distances[i];

      if (
        typeof distance !== "number" ||
        !Number.isFinite(distance) ||
        distance > MAX_COSINE_DISTANCE
      ) {
        continue;
      }

      if (!metadata?.sourceChunkId) {
        continue;
      }

      const sourceId = metadata.sourceChunkId;

      if (!matchedSources.has(sourceId)) {
        matchedSources.set(sourceId, {
          sourceChunkId: sourceId,
          matchedRepresentationId: ids[i],
          representationType: metadata.representationType,
          distance,
          pageNumber: metadata.pageNumber
        });
      }
    }

    const sourceIds = [...matchedSources.keys()];

    // 6. Return early when no relevant matches remain
    if (sourceIds.length === 0) {
      return {
        query,
        totalMatches: 0,
        results: []
      };
    }

    // 7. Fetch matching child chunks from MongoDB
    const childChunks = await Chunk.find({
      _id: { $in: sourceIds },
      chunkType: "child"
    }).lean();

    const childMap = new Map(
      childChunks.map((chunk) => [
        chunk._id.toString(),
        chunk
      ])
    );

    // 8. Collect unique parent chunk IDs
    const parentIds = [
      ...new Set(
        childChunks
          .map((chunk) => chunk.parentId?.toString())
          .filter(Boolean)
      )
    ];

    // 9. Fetch parent chunks
    const parents = await Chunk.find({
      _id: { $in: parentIds },
      chunkType: "parent"
    }).lean();

    const parentMap = new Map(
      parents.map((parent) => [
        parent._id.toString(),
        parent
      ])
    );

    // 10. Combine child and parent chunks
    const finalResults = sourceIds
      .map((sourceId) => {
        const child = childMap.get(sourceId);

        if (!child) {
          return null;
        }

        const parent = child.parentId
          ? parentMap.get(child.parentId.toString()) || null
          : null;

        return {
          ...matchedSources.get(sourceId),
          childChunk: child,
          parentChunk: parent
        };
      })
      .filter(Boolean)
      .slice(0, topK);

    return {
      query,
      totalMatches: finalResults.length,
      results: finalResults
    };
  } catch (error) {
    console.error("Multi-vector retrieval error:", error.message);
    throw error;
  }
};
