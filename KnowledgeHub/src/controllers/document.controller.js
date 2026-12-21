import fs from "fs/promises";
import Document from "../models/document.model.js";
import path from "path";
// import fs from "fs/promises";
// import Document from "../models/document.model.js";
import { extractPdfText } from "../services/pdf.service.js";

export const uploadDocument = async (req, res) => {
  let file;

  try {
    file = req.file;

    if (!file) {
      return res.status(400).json({
        success: false,
        message: "Please upload a PDF"
      });
    }

    // Verify PDF file signature
    const handle = await fs.open(file.path, "r");

    let signature;

    try {
      const buffer = Buffer.alloc(5);
      await handle.read(buffer, 0, 5, 0);
      signature = buffer.toString("ascii");
    } finally {
      await handle.close();
    }

    if (signature !== "%PDF-") {
      await fs.unlink(file.path);

      return res.status(400).json({
        success: false,
        message: "Invalid PDF file"
      });
    }

    const document = await Document.create({
      ownerId: req.user.id,
      originalName: file.originalname,
      storedName: file.filename,
      storagePath: file.path,
      mimeType: file.mimetype,
      fileSize: file.size,
      status: "uploaded"
    });

    return res.status(201).json({
      success: true,
      message: "Document uploaded successfully",
      document
    });

  } catch (error) {
    if (file?.path) {
      await fs.unlink(file.path).catch(() => {});
    }

    console.error("Document upload error:", error);

    return res.status(500).json({
      success: false,
      message: "Document upload failed"
    });
  }
};




export const processDocument = async (req, res) => {
  let extractedPath;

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

    if (document.status === "processing") {
      return res.status(409).json({
        success: false,
        message: "Document is already being processed"
      });
    }

    document.status = "processing";
    document.errorMessage = null;
    await document.save();

    const { text, pageCount } = await extractPdfText(
      document.storagePath
    );

    if (!text.trim()) {
      throw new Error(
        "No extractable text found. The PDF may be scanned or empty."
      );
    }

    const outputDirectory = path.resolve("uploads/extracted");
    await fs.mkdir(outputDirectory, { recursive: true });

    extractedPath = path.join(
      outputDirectory,
      `${document._id}.txt`
    );

    await fs.writeFile(extractedPath, text, "utf8");

    document.extractedTextPath = extractedPath;
    document.pageCount = pageCount;
    document.status = "extracted";

    await document.save();

    return res.status(200).json({
      success: true,
      message: "PDF text extracted successfully",
      document: {
        id: document._id,
        originalName: document.originalName,
        pageCount,
        status: document.status
      }
    });

  } catch (error) {
    if (extractedPath) {
      await fs.unlink(extractedPath).catch(() => {});
    }

    await Document.findOneAndUpdate(
      { _id: req.params.documentId, ownerId: req.user.id },
      {
        status: "failed",
        errorMessage: error.message
      }
    );

    console.error("PDF extraction error:", error);

    return res.status(500).json({
      success: false,
      message: "PDF text extraction failed"
    });
  }
};
