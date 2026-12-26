
export const chunkText = (
  text,
  chunkSize = 1000,
  chunkOverlap = 200
) => {
  if (!text || typeof text !== "string") {
    throw new Error("Invalid text provided for chunking");
  }

  if (
    chunkSize <= 0 ||
    chunkOverlap < 0 ||
    chunkOverlap >= chunkSize
  ) {
    throw new Error("Invalid chunk size or overlap");
  }

  const chunks = [];

  let start = 0;

  while (start < text.length) {
    const end = Math.min(start + chunkSize, text.length);

    // Replace your old chunk extraction code with this.
    const rawChunk = text.slice(start, end);
    const content = rawChunk.trim();

    if (content) {
      const leadingWhitespace =
        rawChunk.length - rawChunk.trimStart().length;

      chunks.push({
        content,
        startChar: start + leadingWhitespace,
        endChar: start + leadingWhitespace + content.length
      });
    }

    start += chunkSize - chunkOverlap;
  }

  return chunks;
};
