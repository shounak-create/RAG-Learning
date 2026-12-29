
export const buildRetrievalContext = (
  results,
  maxContextChars = 12000
) => {
  if (!Array.isArray(results)) {
    throw new Error("Retrieval results must be an array");
  }

  if (
    !Number.isInteger(maxContextChars) ||
    maxContextChars < 1
  ) {
    throw new Error("Invalid context character limit");
  }

  const contextBlocks = [];
  const includedParents = new Set();

  let currentLength = 0;

  for (const result of results) {
    const child = result.childChunk;
    const parent = result.parentChunk;

    if (!child?.content) {
      continue;
    }

    // Prefer parent content when available
    const contentSource = parent || child;

    const sourceId = contentSource._id.toString();

    // Prevent duplicate parent content
    if (includedParents.has(sourceId)) {
      continue;
    }

    const content = contentSource.content;

    const sourceBlock = [
      `Document ID: ${child.documentId}`,
      `Chunk ID: ${child._id}`,
      `Page: ${child.pageNumber ?? "Unknown"}`,
      `Section: ${child.sectionTitle || "Unknown"}`,
      `Content:`,
      content
    ].join("\n");

    if (
      currentLength + sourceBlock.length >
      maxContextChars
    ) {
      continue;
    }

    contextBlocks.push(sourceBlock);

    currentLength += sourceBlock.length;

    includedParents.add(sourceId);
  }

  return {
    context: contextBlocks.join("\n\n---\n\n"),
    totalContextBlocks: contextBlocks.length,
    totalCharacters: currentLength
  };
};
