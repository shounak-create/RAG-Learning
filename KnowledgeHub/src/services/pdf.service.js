
import fs from "fs/promises";
import { PDFParse } from "pdf-parse";

export const extractPdfText = async (filePath) => {
  const buffer = await fs.readFile(filePath);

  const parser = new PDFParse({ data: buffer });

  try {
    const result = await parser.getText();

    return {
      text: result.text,
      pageCount: result.total
    };
  } finally {
    await parser.destroy();
  }
};
