
import Chunk from "../models/chunk.model.js";

const BM25_K1 = 1.5;
const BM25_B = 0.75;
const MAX_CORPUS_SIZE = 10000;

const tokenize = (text) => {
  return text
    .toLowerCase()
    .match(/[a-z0-9]+/g) || [];
};

const calculateBM25 = (
  queryTerms,
  documentTerms,
  documentFrequency,
  totalDocuments,
  averageLength
) => {
  const termFrequency = new Map();

  for (const term of documentTerms) {
    termFrequency.set(
      term,
      (termFrequency.get(term) || 0) + 1
    );
  }

  const documentLength = documentTerms.length;
  let score = 0;

  for (const term of queryTerms) {
    const frequency = termFrequency.get(term) || 0;

    if (frequency === 0) {
      continue;
    }

    const df = documentFrequency.get(term) || 0;

    const idf = Math.log(
      1 +
      (totalDocuments - df + 0.5) /
      (df + 0.5)
    );

    const numerator = frequency * (BM25_K1 + 1);

    const denominator =
      frequency +
      BM25_K1 *
      (
        1 -
        BM25_B +
        BM25_B * documentLength / averageLength
      );

    score += idf * numerator / denominator;
  }

  return score;
};

export const retrieveBM25Results = async ({
  query,
  documentId = null,
  filters = {},
  topK = 10
}) => {
  try {
    if (!query || typeof query !== "string" || !query.trim()) {
      throw new Error("A valid search query is required");
    }

    const queryTerms = [...new Set(tokenize(query))];

    if (queryTerms.length === 0) {
      return { totalMatches: 0, results: [] };
    }

    // 1. Build MongoDB filters
    const mongoFilters = {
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

    // 2. Retrieve the searchable corpus
    const documents = await Chunk.find(mongoFilters)
      .select(
        "_id documentId parentId content chunkIndex pageNumber sourceType sectionTitle"
      )
      .limit(MAX_CORPUS_SIZE)
      .lean();

    if (documents.length === 0) {
      return { totalMatches: 0, results: [] };
    }

    // 3. Tokenize every chunk
    const tokenizedDocuments = documents.map((document) => ({
      document,
      terms: tokenize(document.content)
    }));

    // 4. Calculate document frequency
    const documentFrequency = new Map();

    for (const item of tokenizedDocuments) {
      const uniqueTerms = new Set(item.terms);

      for (const term of uniqueTerms) {
        documentFrequency.set(
          term,
          (documentFrequency.get(term) || 0) + 1
        );
      }
    }

    // 5. Calculate average document length
    const totalLength = tokenizedDocuments.reduce(
      (total, item) => total + item.terms.length,
      0
    );

    const averageLength = Math.max(
      totalLength / tokenizedDocuments.length,
      1
    );

    // 6. Calculate BM25 scores
    const scoredResults = tokenizedDocuments.map((item) => {
      const score = calculateBM25(
        queryTerms,
        item.terms,
        documentFrequency,
        tokenizedDocuments.length,
        averageLength
      );

      return {
        childChunk: item.document,
        bm25Score: score
      };
    });

    // 7. Remove zero-score results and sort
    const rankedResults = scoredResults
      .filter((item) => item.bm25Score > 0)
      .sort((a, b) => b.bm25Score - a.bm25Score)
      .slice(0, topK);

    // 8. Fetch parent chunks
    const parentIds = [
      ...new Set(
        rankedResults
          .map((item) => item.childChunk.parentId?.toString())
          .filter(Boolean)
      )
    ];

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

    const results = rankedResults.map((item) => ({
      sourceChunkId: item.childChunk._id.toString(),
      childChunk: item.childChunk,
      parentChunk: item.childChunk.parentId
        ? parentMap.get(
            item.childChunk.parentId.toString()
          ) || null
        : null,
      bm25Score: item.bm25Score
    }));

    return {
      totalMatches: results.length,
      results
    };
  } catch (error) {
    console.error("BM25 retrieval error:", error.message);
    throw error;
  }
};
