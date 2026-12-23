
const RRF_K = 60;

export const reciprocalRankFusion = (
  rankings,
  limit = 10
) => {
  const fused = new Map();

  for (const ranking of rankings) {
    ranking.forEach((item, index) => {
      const rank = index + 1;

      if (!fused.has(item.id)) {
        fused.set(item.id, {
          id: item.id,
          score: 0
        });
      }

      fused.get(item.id).score +=
        1 / (RRF_K + rank);
    });
  }

  return [...fused.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
};
