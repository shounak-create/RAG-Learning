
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

    const chunk = text.slice(start, end).trim();

    if (chunk) {
      chunks.push(chunk);
    }

    start += chunkSize - chunkOverlap;
  }

  return chunks;
};
