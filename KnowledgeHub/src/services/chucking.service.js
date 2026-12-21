
const CHUNK_SIZE = 1000;
const CHUNK_OVERLAP = 150;

const SEPARATORS = ["\n\n", "\n", ". ", " ", ""];

const splitRecursively = (text, separators, chunkSize) => {
  if (text.length <= chunkSize) {
    return [text];
  }

  if (separators.length === 0) {
    return text.match(new RegExp(`[\\s\\S]{1,${chunkSize}}`, "g")) || [];
  }

  const separator = separators[0];

  if (separator === "") {
    return text.match(new RegExp(`[\\s\\S]{1,${chunkSize}}`, "g")) || [];
  }

  if (!text.includes(separator)) {
    return splitRecursively(
      text,
      separators.slice(1),
      chunkSize
    );
  }

  const parts = text.split(separator);
  const smallerParts = [];

  parts.forEach((part, index) => {
    const segment =
      part + (index < parts.length - 1 ? separator : "");

    if (!segment) return;

    if (segment.length > chunkSize) {
      smallerParts.push(
        ...splitRecursively(
          segment,
          separators.slice(1),
          chunkSize
        )
      );
    } else {
      smallerParts.push(segment);
    }
  });

  return smallerParts;
};

const mergeChunks = (splits, chunkSize, overlap) => {
  const chunks = [];
  let currentChunk = "";

  for (const split of splits) {
    const candidate = currentChunk + split;

    if (candidate.length <= chunkSize) {
      currentChunk = candidate;
      continue;
    }

    if (currentChunk.trim()) {
      chunks.push(currentChunk.trim());
    }

    const availableOverlap = Math.min(
      overlap,
      Math.max(0, chunkSize - split.length)
    );

    currentChunk =
      currentChunk.slice(-availableOverlap) + split;
  }

  if (currentChunk.trim()) {
    chunks.push(currentChunk.trim());
  }

  return chunks;
};

export const createChunks = (
  text,
  chunkSize = CHUNK_SIZE,
  overlap = CHUNK_OVERLAP
) => {
  if (typeof text !== "string") {
    throw new TypeError("Text must be a string");
  }

  if (
    !Number.isInteger(chunkSize) ||
    !Number.isInteger(overlap) ||
    chunkSize <= 0 ||
    overlap < 0 ||
    overlap >= chunkSize
  ) {
    throw new Error("Invalid chunk size or overlap");
  }

  const normalizedText = text.trim();

  if (!normalizedText) {
    return [];
  }

  const splits = splitRecursively(
    normalizedText,
    SEPARATORS,
    chunkSize
  );

  return mergeChunks(splits, chunkSize, overlap);
};
