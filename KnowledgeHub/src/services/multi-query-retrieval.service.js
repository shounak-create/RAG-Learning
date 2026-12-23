
import { hybridSearch } from "./hybrid-search.service.js";
import { reciprocalRankFusion } from "./rrf.service.js";

export const retrieveWithMultipleQueries = async ({
  originalQuery,
  optimizedQuery,
  ownerId,
  documentId = null,
  topK = 20
}) => {
  const expandedQuery = [
    optimizedQuery.rewrittenQuery,
    ...optimizedQuery.expansionTerms
  ].join(" ");

  const queries = [
    originalQuery,
    optimizedQuery.rewrittenQuery,
    expandedQuery,
    ...optimizedQuery.multiQueries
  ];

  // Remove duplicate queries.
  const uniqueQueries = [
    ...new Map(
      queries
        .filter((query) => query?.trim())
        .map((query) => [query.toLowerCase(), query.trim()])
    ).values()
  ].slice(0, 5);

  // Run hybrid retrieval for each query.
  const searchResults = await Promise.all(
    uniqueQueries.map((query) =>
      hybridSearch({
        query,
        ownerId,
        documentId,
        topK
      })
    )
  );

  const candidateMap = new Map();

  const rankings = searchResults.map((searchResult) => {
    return searchResult.results.map((result) => {
      candidateMap.set(result.chunkId, result);

      return {
        id: result.chunkId
      };
    });
  });

  // Merge all rankings using Reciprocal Rank Fusion.
  const fusedResults = reciprocalRankFusion(rankings, topK);

  const results = fusedResults
    .map((item, index) => {
      const candidate = candidateMap.get(item.id);

      if (!candidate) return null;

      return {
        ...candidate,
        reference: `R${index + 1}`,
        multiQueryScore: item.score
      };
    })
    .filter(Boolean);

  return {
    retrievalQueries: uniqueQueries,
    totalUniqueCandidates: candidateMap.size,
    results
  };
};
