
import fs from "fs/promises";
import { PDFParse } from "pdf-parse";

export const extractPdfText = async (filePath) => {
  let parser;

  try {
    const fileBuffer = await fs.readFile(filePath);

    parser = new PDFParse({
      data: fileBuffer
    });

    const result = await parser.getText();

    if (!result.text || !result.text.trim()) {
      throw new Error("No readable text found in PDF");
    }

    return {
      text: result.text,
      totalPages: result.total
    };

  } catch (error) {
    console.error("PDF extraction error:", error.message);
    throw error;

  } finally {
    if (parser) {
      await parser.destroy();
    }
  }
};
