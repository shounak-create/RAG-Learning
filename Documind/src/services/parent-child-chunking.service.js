
const createTextChunks = (text, chunkSize, overlap) => {
  if (
    !text ||
    typeof text !== "string" ||
    chunkSize <= 0 ||
    overlap < 0 ||
    overlap >= chunkSize
  ) {
    throw new Error("Invalid text or chunk configuration");
  }

  const chunks = [];
  let start = 0;

  while (start < text.length) {
    const end = Math.min(start + chunkSize, text.length);
    const content = text.slice(start, end).trim();

    if (content) {
      chunks.push({
        content,
        startChar: start,
        endChar: end
      });
    }

    start += chunkSize - overlap;
  }

  return chunks;
};

export const createParentChildChunks = (text) => {
  const parentChunks = createTextChunks(text, 2000, 200);

  return parentChunks.map((parent, parentIndex) => {
    const childChunks = createTextChunks(
      parent.content,
      1000,
      200
    );

    return {
      content: parent.content,
      chunkIndex: parentIndex,
      startChar: parent.startChar,
      endChar: parent.endChar,

      children: childChunks.map((child, childIndex) => ({
        content: child.content,
        chunkIndex: childIndex,
        startChar: parent.startChar + child.startChar,
        endChar: parent.startChar + child.endChar
      }))
    };
  });
};
