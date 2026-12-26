
export const extractSectionHeadings = (text) => {
  const headings = [];

  const lines = text.matchAll(/[^\n]+/g);

  for (const lineMatch of lines) {
    const rawLine = lineMatch[0];
    const title = rawLine.trim();

    if (!title) continue;

    const startChar =
      lineMatch.index + rawLine.indexOf(title);

    const isNumberedHeading =
      /^(?:(?:chapter|section)\s+)?\d+(?:\.\d+)*[.)]?\s+.{1,100}$/i.test(title);

    const isMarkdownHeading =
      /^#{1,6}\s+\S/.test(title);

    const isUppercaseHeading =
      title.length <= 80 &&
      /[A-Z]/.test(title) &&
      title === title.toUpperCase() &&
      title.split(/\s+/).length <= 12 &&
      !/[.!?]$/.test(title);

    if (
      isNumberedHeading ||
      isMarkdownHeading ||
      isUppercaseHeading
    ) {
      headings.push({
        title: title.replace(/^#{1,6}\s*/, ""),
        startChar
      });
    }
  }

  return headings;
};


export const getSectionTitle = (headings, chunkStartChar) => {
  let currentSection = null;

  for (const heading of headings) {
    if (heading.startChar <= chunkStartChar) {
      currentSection = heading.title;
    } else {
      break;
    }
  }

  return currentSection;
};
