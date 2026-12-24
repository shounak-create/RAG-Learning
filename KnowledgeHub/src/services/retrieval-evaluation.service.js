
export const calculateRetrievalMetrics = ({
  retrievedChunkIds,
  relevantChunkIds,
  k
}) => {
  const relevantSet = new Set(relevantChunkIds);

  const topK = retrievedChunkIds.slice(0, k);

  const relevantRetrieved = topK.filter((chunkId) =>
    relevantSet.has(chunkId)
  ).length;

  // Precision@K
  const precisionAtK = relevantRetrieved / k;

  // Recall@K
  const recallAtK = relevantRetrieved / relevantSet.size;

  // Reciprocal rank of the first relevant result within K
  const firstRelevantIndex = topK.findIndex((chunkId) =>
    relevantSet.has(chunkId)
  );

  const reciprocalRank =
    firstRelevantIndex === -1 ? 0 : 1 / (firstRelevantIndex + 1);

  return {
    precisionAtK: Number(precisionAtK.toFixed(4)),
    recallAtK: Number(recallAtK.toFixed(4)),
    reciprocalRank: Number(reciprocalRank.toFixed(4)),
    relevantRetrieved,
    retrievedCount: topK.length,
    firstRelevantRank:
      firstRelevantIndex === -1 ? null : firstRelevantIndex + 1
  };
};

export const calculateAverageMetrics = (results) => {
  if (!results.length) {
    return {
      precisionAtK: 0,
      recallAtK: 0,
      mrr: 0
    };
  }

  const total = results.reduce(
    (acc, result) => ({
      precisionAtK: acc.precisionAtK + result.precisionAtK,
      recallAtK: acc.recallAtK + result.recallAtK,
      mrr: acc.mrr + result.reciprocalRank
    }),
    {
      precisionAtK: 0,
      recallAtK: 0,
      mrr: 0
    }
  );

  const count = results.length;

  return {
    precisionAtK: Number((total.precisionAtK / count).toFixed(4)),
    recallAtK: Number((total.recallAtK / count).toFixed(4)),
    mrr: Number((total.mrr / count).toFixed(4))
  };
};
