
export const cleanExtractedText = (text) => {
  if (!text || typeof text !== "string") {
    throw new Error("Invalid text provided for cleaning");
  }

  return text
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]+\n/g, "\n")
    .trim();
};
