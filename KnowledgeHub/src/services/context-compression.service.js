
import gemini from "../config/gemini.js";
import { env } from "../config/environment.js";

export const compressContext = async ({
  query,
  candidates
}) => {
  if (!query?.trim()) {
    throw new Error("Query is required for context compression");
  }

  if (!Array.isArray(candidates) || candidates.length === 0) {
    return [];
  }

  const inputChunks = candidates.map((candidate) => ({
    chunkId: candidate.chunkId,
    content: candidate.content.slice(0, 3000)
  }));

  const prompt = `
You are a context compression engine for a RAG system.

Your task is to extract only the information relevant to answering
the user's question from the provided document chunks.

USER QUESTION:
${query}

DOCUMENT CHUNKS:
${JSON.stringify(inputChunks)}

Instructions:
1. Preserve all relevant facts and important details.
2. Remove unrelated sentences and redundant information.
3. Do not introduce new facts.
4. Do not answer the user's question.
5. Preserve technical terms, numbers, dates and names exactly.
6. Keep the original meaning unchanged.
7. Return an empty compressedContent if a chunk has no relevant information.
8. Return each chunkId exactly as provided.

Return ONLY valid JSON in this format:

{
  "compressedChunks": [
    {
      "chunkId": "original-chunk-id",
      "compressedContent": "Relevant information only"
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

  if (!response.text) {
    throw new Error("Empty context compression response");
  }

  let parsed;

  try {
    parsed = JSON.parse(response.text);
  } catch {
    throw new Error("Invalid JSON returned by context compression");
  }

  if (!Array.isArray(parsed.compressedChunks)) {
    throw new Error("Invalid compression response structure");
  }

  const candidateMap = new Map(
    candidates.map((candidate) => [
      candidate.chunkId,
      candidate
    ])
  );

  const seen = new Set();

  return parsed.compressedChunks
    .filter((item) => {
      if (
        typeof item.chunkId !== "string" ||
        typeof item.compressedContent !== "string"
      ) {
        return false;
      }

      if (
        !candidateMap.has(item.chunkId) ||
        seen.has(item.chunkId)
      ) {
        return false;
      }

      seen.add(item.chunkId);
      return true;
    })
    .map((item) => {
      const original = candidateMap.get(item.chunkId);
      const compressedContent = item.compressedContent.trim();

      return {
        ...original,
        content: compressedContent,
        originalCharacterCount: original.content.length,
        compressedCharacterCount: compressedContent.length
      };
    })
    .filter((item) => item.content.length > 0);
};
