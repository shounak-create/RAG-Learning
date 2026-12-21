
export const cleanExtractedText = (text) => {
  if (typeof text !== "string") {
    throw new TypeError("Input must be a string");
  }

  let cleanedText = text;

  // Normalize Windows and old Mac line endings.
  cleanedText = cleanedText.replace(/\r\n?/g, "\n");

  // Remove null characters.
  cleanedText = cleanedText.replace(/\0/g, "");

  // Normalize non-breaking spaces.
  cleanedText = cleanedText.replace(/\u00A0/g, " ");

  // Remove trailing whitespace from each line.
  cleanedText = cleanedText.replace(/[ \t]+$/gm, "");

  // Collapse excessive horizontal whitespace.
  cleanedText = cleanedText.replace(/[ \t]{2,}/g, " ");

  // Reduce excessive blank lines while preserving paragraphs.
  cleanedText = cleanedText.replace(/\n{3,}/g, "\n\n");

  // Remove leading and trailing whitespace.
  cleanedText = cleanedText.trim();

  return cleanedText;
};
