const K1 = 1.5;
const B = 0.75;

const tokenize = (text) => {
  return text
    .toLowerCase()
    .match(/[a-z0-9]+/g) || [];
};

export const searchBM25 = (query, chunks, limit = 20) => {
  if (!query.trim() || !chunks.length) return [];

  const queryTerms = [...new Set(tokenize(query))];

  const documents = chunks.map((chunk) =>
    tokenize(chunk.content)
  );

  const documentLengths = documents.map(
    (tokens) => tokens.length
  );

  const averageLength =
    documentLengths.reduce((sum, length) => sum + length, 0) /
    chunks.length || 1;

  const scores = chunks.map((chunk, index) => {
    const terms = documents[index];
    const documentLength = documentLengths[index];

    let score = 0;

    for (const term of queryTerms) {
      const frequency = terms.filter(
        (token) => token === term
      ).length;

      if (!frequency) continue;

      const documentFrequency = documents.filter(
        (doc) => doc.includes(term)
      ).length;

      const idf = Math.log(
        1 +
        (chunks.length - documentFrequency + 0.5) /
        (documentFrequency + 0.5)
      );

      const denominator =
        frequency +
        K1 * (
          1 - B +
          B * documentLength / averageLength
        );

      score +=
        idf *
        (frequency * (K1 + 1)) /
        denominator;
    }

    return {
      id: `${chunk.documentId}:chunk:${chunk.chunkIndex}`,
      score,
      chunk
    };
  });

  return scores
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
};
