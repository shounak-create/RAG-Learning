
const RRF_K = 60;

export const reciprocalRankFusion = (
  resultLists,
  topK = 10
) => {
  const fusedResults = new Map();

  for (const resultList of resultLists) {
    for (let i = 0; i < resultList.length; i++) {
      const result = resultList[i];

      const chunkId =
        result.sourceChunkId ||
        result.childChunk?._id?.toString();

      if (!chunkId) {
        continue;
      }

      const rank = i + 1;
      const rrfScore = 1 / (RRF_K + rank);

      if (!fusedResults.has(chunkId)) {
        fusedResults.set(chunkId, {
          sourceChunkId: chunkId,
          childChunk: result.childChunk,
          parentChunk: result.parentChunk,
          rrfScore,
          retrievalSources: []
        });
      } else {
        const existing = fusedResults.get(chunkId);
        existing.rrfScore += rrfScore;
      }

      const existing = fusedResults.get(chunkId);

      existing.retrievalSources.push({
        rank,
        type: result.representationType
          ? "vector"
          : "bm25"
      });
    }
  }

  return [...fusedResults.values()]
    .sort((a, b) => b.rrfScore - a.rrfScore)
    .slice(0, topK);
};
