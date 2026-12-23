
import fs from "fs/promises";
import path from "path";

import Document from "../models/document.models.js";
import { cleanExtractedText } from "../services/text-cleaning.service.js";

export const cleanDocumentText = async (req, res) => {
  let cleanedPath;

  try {
    const document = await Document.findOne({
      _id: req.params.documentId,
      ownerId: req.user.id
    });

    if (!document) {
      return res.status(404).json({
        success: false,
        message: "Document not found"
      });
    }

    if (!document.extractedTextPath) {
      return res.status(400).json({
        success: false,
        message: "Extract the PDF text before cleaning"
      });
    }

    if (document.status === "processing") {
      return res.status(409).json({
        success: false,
        message: "Document is currently being processed"
      });
    }

    const rawText = await fs.readFile(
      document.extractedTextPath,
      "utf8"
    );

    const cleanedText = cleanExtractedText(rawText);

    if (!cleanedText) {
      return res.status(400).json({
        success: false,
        message: "No usable text found after cleaning"
      });
    }

    const outputDirectory = path.resolve("uploads/cleaned");

    await fs.mkdir(outputDirectory, { recursive: true });

    cleanedPath = path.join(
      outputDirectory,
      `${document._id}.txt`
    );

    await fs.writeFile(cleanedPath, cleanedText, "utf8");

    document.cleanedTextPath = cleanedPath;
    document.status = "cleaned";
    document.errorMessage = null;

    await document.save();

    return res.status(200).json({
      success: true,
      message: "Document text cleaned successfully",
      document: {
        id: document._id,
        originalName: document.originalName,
        status: document.status,
        rawCharacters: rawText.length,
        cleanedCharacters: cleanedText.length
      }
    });

  } catch (error) {
    if (cleanedPath) {
      await fs.unlink(cleanedPath).catch(() => {});
    }

    console.error("Text cleaning error:", error);

    return res.status(500).json({
      success: false,
      message: "Document text cleaning failed"
    });
  }
};
