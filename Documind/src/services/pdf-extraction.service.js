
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

    if (!result.pages || result.pages.length === 0) {
      throw new Error("No pages could be extracted from PDF");
    }

    const pages = result.pages.map((page) => ({
      pageNumber: page.num,
      text: page.text
    }));

    const fullText = pages
      .map((page) => page.text)
      .join("\n");

    if (!fullText.trim()) {
      throw new Error("No readable text found in PDF");
    }

    return {
      text: fullText,
      totalPages: result.total,
      pages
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
