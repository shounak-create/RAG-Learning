
import gemini from "../config/gemini.js";
import { env } from "../config/environment.js";

export const optimizeQuery = async (query) => {
  if (!query?.trim()) {
    throw new Error("Query is required");
  }

  const prompt = `
You are a query optimization engine for a document retrieval system.

Analyze the user's question and generate:

1. rewrittenQuery:
   Rewrite the question clearly without changing its intent.

2. expansionTerms:
   Provide up to 5 relevant keywords, synonyms, or technical terms.

3. multiQueries:
   Generate 3 different search-query variations that preserve
   the original intent.

Original query:
${JSON.stringify(query)}

Rules:
- Preserve the user's actual intent.
- Do not answer the question.
- Do not invent facts.
- Keep queries concise and suitable for document search.
- Return only valid JSON.

Required JSON structure:
{
  "rewrittenQuery": "string",
  "expansionTerms": ["term1", "term2"],
  "multiQueries": ["query1", "query2", "query3"]
}
`;

  const response = await gemini.models.generateContent({
    model: env.GEMINI_GENERATION_MODEL,
    contents: prompt,
    config: {
      temperature: 0.2,
      responseMimeType: "application/json"
    }
  });

  if (!response.text) {
    throw new Error("Empty query optimization response");
  }

  let parsed;

  try {
    parsed = JSON.parse(response.text);
  } catch {
    throw new Error("Invalid JSON from query optimization model");
  }

  if (
    typeof parsed.rewrittenQuery !== "string" ||
    !Array.isArray(parsed.expansionTerms) ||
    !Array.isArray(parsed.multiQueries)
  ) {
    throw new Error("Invalid query optimization response structure");
  }

  const cleanStrings = (items, limit) =>
    items
      .filter((item) => typeof item === "string")
      .map((item) => item.trim().slice(0, 300))
      .filter(Boolean)
      .slice(0, limit);

  const rewrittenQuery = parsed.rewrittenQuery.trim().slice(0, 300);

  if (!rewrittenQuery) {
    throw new Error("Model returned an empty rewritten query");
  }

  return {
    rewrittenQuery,
    expansionTerms: cleanStrings(parsed.expansionTerms, 5),
    multiQueries: cleanStrings(parsed.multiQueries, 3)
  };
};
