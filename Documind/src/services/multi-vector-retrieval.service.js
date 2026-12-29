
import Chunk from "../models/chunk.model.js";

import { generateEmbedding } from "./embedding.service.js";
import { getChunkCollection } from "./chroma-collection.service.js";

const MAX_COSINE_DISTANCE = 0.35;

export const retrieveMultiVectorResults = async ({
  query,
  documentId = null,
  filters = {},
  topK = 5
}) => {
  try {
    if (!query || typeof query !== "string" || !query.trim()) {
      throw new Error("A valid search query is required");
    }

    if (!Number.isInteger(topK) || topK < 1 || topK > 20) {
      throw new Error("topK must be between 1 and 20");
    }

    // 1. Generate query embedding
    const queryEmbedding = await generateEmbedding(
      query,
      "RETRIEVAL_QUERY"
    );

    // 2. Get ChromaDB collection
    const collection = await getChunkCollection();

    // 3. Apply document-level vector filter
    const where = documentId
      ? { documentId: documentId.toString() }
      : undefined;

    // 4. Search vector representations
    const results = await collection.query({
      queryEmbeddings: [queryEmbedding],
      nResults: Math.min(topK * 10, 100),
      where
    });

    const ids = results.ids?.[0] || [];
    const metadatas = results.metadatas?.[0] || [];
    const distances = results.distances?.[0] || [];

    const matchedSources = new Map();

    // 5. Filter distances and deduplicate source chunks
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

    if (sourceIds.length === 0) {
      return {
        query,
        totalMatches: 0,
        results: []
      };
    }

    // 6. Retrieve corresponding child chunks
    const mongoFilters = {
      _id: { $in: sourceIds },
      chunkType: "child"
    };

    if (documentId) {
      mongoFilters.documentId = documentId;
    }

    if (filters.pageNumber !== undefined) {
      mongoFilters.pageNumber = filters.pageNumber;
    }

    if (filters.sourceType) {
      mongoFilters.sourceType = filters.sourceType;
    }

    if (filters.sectionTitle) {
      mongoFilters.sectionTitle = {
        $regex: filters.sectionTitle.replace(
          /[.*+?^${}()|[\]\\]/g,
          "\\$&"
        ),
        $options: "i"
      };
    }

    const childChunks = await Chunk.find(mongoFilters).lean();

    const childMap = new Map(
      childChunks.map((chunk) => [
        chunk._id.toString(),
        chunk
      ])
    );

    // 7. Collect parent IDs
    const parentIds = [
      ...new Set(
        childChunks
          .map((chunk) => chunk.parentId?.toString())
          .filter(Boolean)
      )
    ];

    // 8. Fetch parent chunks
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

    // 9. Combine vector metadata and document content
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
