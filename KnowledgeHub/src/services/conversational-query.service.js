
import gemini from "../config/gemini.js";
import { env } from "../config/environment.js";

export const rewriteConversationalQuery = async ({
  query,
  history
}) => {
  if (!query?.trim()) {
    throw new Error("Query is required");
  }

  // No history means no conversational rewriting is needed.
  if (!history?.length) {
    return query.trim();
  }

  const conversationHistory = history
    .slice(-8)
    .map((message) => ({
      role: message.role,
      content: message.content.slice(0, 1500)
    }));

  const prompt = `
You are a conversational query rewriting engine.

Your task is to rewrite the latest user question into a
standalone search query using the conversation history.

CONVERSATION HISTORY:
${JSON.stringify(conversationHistory)}

LATEST USER QUESTION:
${query}

INSTRUCTIONS:
1. Resolve references such as "it", "that", "they", and "those".
2. Preserve the user's original intent.
3. Use previous messages only when relevant.
4. Do not answer the question.
5. Do not invent information.
6. If the question is already standalone, preserve its meaning.
7. Return only the rewritten search query.
`;

  const response = await gemini.models.generateContent({
    model: env.GEMINI_GENERATION_MODEL,
    contents: prompt,
    config: {
      temperature: 0.1
    }
  });

  if (!response.text?.trim()) {
    throw new Error("Empty conversational query response");
  }

  return response.text
    .trim()
    .replace(/^["']|["']$/g, "")
    .slice(0, 1000);
};
