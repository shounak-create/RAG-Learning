
import gemini from "../config/gemini.js";
import { env } from "../config/environment.js";

export const rerankCandidates = async ({
  query,
  candidates,
  topK = 5
}) => {
  if (!query?.trim()) {
    throw new Error("Query is required for reranking");
  }

  if (!candidates?.length) {
    return [];
  }

  const candidateData = candidates.map((candidate) => ({
    chunkId: candidate.chunkId,
    content: candidate.content.slice(0, 1800)
  }));

  const prompt = `
You are a document retrieval relevance evaluator.

Your task is to rank the provided document chunks according
to how relevant they are to the user's query.

QUERY:
${query}

CANDIDATE CHUNKS:
${JSON.stringify(candidateData)}

Instructions:
1. Evaluate relevance to the exact query.
2. Prioritize chunks that directly answer the question.
3. Do not reward chunks merely for sharing keywords.
4. Do not invent information.
5. Return every candidate exactly once.
6. Use a relevance score between 0 and 1.
7. Sort from most relevant to least relevant.

Return ONLY valid JSON in this format:

{
  "rankings": [
    {
      "chunkId": "candidate-id",
      "score": 0.95
    }
  ]
}
`;

  const response = await gemini.models.generateContent({
    model: env.GEMINI_GENERATION_MODEL,
    contents: prompt,
    config: {
      temperature: 0.1,
      responseMimeType: "application/json"
    }
  });

  const rawText = response.text;

  if (!rawText) {
    throw new Error("Empty response from reranking model");
  }

  let parsed;

  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error("Invalid JSON returned by reranking model");
  }

  if (!Array.isArray(parsed.rankings)) {
    throw new Error("Invalid reranking response structure");
  }

  const candidateMap = new Map(
    candidates.map((candidate) => [
      candidate.chunkId,
      candidate
    ])
  );

  const seen = new Set();

  const rankedCandidates = parsed.rankings
    .filter((item) => {
      return (
        candidateMap.has(item.chunkId) &&
        !seen.has(item.chunkId) &&
        Number.isFinite(item.score) &&
        item.score >= 0 &&
        item.score <= 1 &&
        seen.add(item.chunkId)
      );
    })
    .map((item) => ({
      ...candidateMap.get(item.chunkId),
      relevanceScore: item.score
    }));

  // Preserve candidates omitted by the model.
  const missingCandidates = candidates
    .filter((candidate) => !seen.has(candidate.chunkId))
    .map((candidate) => ({
      ...candidate,
      relevanceScore: null
    }));

  return [...rankedCandidates, ...missingCandidates].slice(0, topK);
};
