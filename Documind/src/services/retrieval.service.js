
import { retrieveMultiVectorResults } from "./multi-vector-retrieval.service.js";
import { retrieveBM25Results } from "./bm25-retrieval.service.js";
import { reciprocalRankFusion } from "./rrf.service.js";
import { buildRetrievalContext } from "./context-builder.service.js";

export const retrieveContext = async ({
  query,
  documentId = null,
  filters = {},
  topK = 5,
  maxContextChars = 12000
}) => {
  try {
    if (!query || typeof query !== "string" || !query.trim()) {
      throw new Error("A valid search query is required");
    }

    if (!Number.isInteger(topK) || topK < 1 || topK > 20) {
      throw new Error("topK must be between 1 and 20");
    }

    // 1. Run vector and keyword retrieval in parallel
    const [vectorResults, keywordResults] =
      await Promise.all([
        retrieveMultiVectorResults({
          query,
          documentId,
          filters,
          topK: Math.min(topK * 2, 20)
        }),

        retrieveBM25Results({
          query,
          documentId,
          filters,
          topK: topK * 2
        })
      ]);

    // 2. Combine rankings using RRF
    const fusedResults = reciprocalRankFusion(
      [
        vectorResults.results,
        keywordResults.results
      ],
      topK
    );

    // 3. Construct context
    const contextResult = buildRetrievalContext(
      fusedResults,
      maxContextChars
    );

    // 4. Return complete retrieval output
    return {
      query,
      totalVectorMatches: vectorResults.totalMatches,
      totalKeywordMatches: keywordResults.totalMatches,
      totalFusedMatches: fusedResults.length,

      results: fusedResults,

      context: contextResult.context,
      contextBlocks: contextResult.totalContextBlocks,
      contextCharacters: contextResult.totalCharacters
    };
  } catch (error) {
    console.error("Retrieval orchestration error:", error.message);
    throw error;
  }
};
