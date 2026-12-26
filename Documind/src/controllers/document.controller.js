import fs from "fs/promises";
import { extractPdfText } from "../services/pdf-extraction.service.js";
import { cleanExtractedText } from "../services/text-cleaning.service.js";

export const uploadDocument = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please upload a PDF file",
      });
    }

    const fileHandle = await fs.open(req.file.path, "r");

    let signature;

    try {
      const buffer = Buffer.alloc(5);
      const { bytesRead } = await fileHandle.read(buffer, 0, 5, 0);
      signature = buffer.subarray(0, bytesRead).toString("ascii");
    } finally {
      await fileHandle.close();
    }

    if (signature !== "%PDF-") {
      await fs.unlink(req.file.path);

      return res.status(400).json({
        success: false,
        message: "Invalid PDF file",
      });
    }
    const extractedData = await extractPdfText(req.file.path);

    const cleanedText = cleanExtractedText(extractedData.text);

    return res.status(200).json({
      success: true,
      message: "PDF uploaded and text extracted successfully",
      file: {
        originalName: req.file.originalname,
        filename: req.file.filename,
        size: req.file.size,
      },
      extraction: {
        totalPages: extractedData.totalPages,
        extractedCharacters: extractedData.text.length,
        cleanedCharacters: cleanedText.length,
        text: cleanedText,
      },
    });
  } catch (error) {
    if (req.file?.path) {
      await fs.unlink(req.file.path).catch(() => {});
    }

    console.error("Document upload error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to upload document",
    });
  }
};
