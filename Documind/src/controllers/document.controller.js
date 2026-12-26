import fs from "fs/promises";

import Document from "../models/document.model.js";
import { extractPdfText } from "../services/pdf-extraction.service.js";
import { cleanExtractedText } from "../services/text-cleaning.service.js";
import { chunkText } from "../services/chunking.service.js";

import Chunk from "../models/chunk.model.js";
import { createParentChildChunks } from "../services/parent-child-chunking.service.js";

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

    // Generate chunks from cleaned text
    const chunks = chunkText(cleanedText, 1000, 200);

    // Save document metadata
    const document = await Document.create({
      originalName: req.file.originalname,
      storedName: req.file.filename,
      filePath: req.file.path,
      mimeType: req.file.mimetype,
      fileSize: req.file.size,
      totalPages: extractedData.totalPages,
      extractedCharacters: extractedData.text.length,
      cleanedCharacters: cleanedText.length,
      cleanedText,
      status: "processed",
    });

    const parentChildChunks = createParentChildChunks(cleanedText);

    let totalChildChunks = 0;

    for (const parentData of parentChildChunks) {
      // Save the parent first so it has a MongoDB ID.
      const parent = await Chunk.create({
        documentId: document._id,
        parentId: null,
        chunkType: "parent",
        content: parentData.content,
        chunkIndex: parentData.chunkIndex,
        startChar: parentData.startChar,
        endChar: parentData.endChar,
      });

      // Save its children using the parent's MongoDB ID.
      const childDocuments = parentData.children.map((child) => ({
        documentId: document._id,
        parentId: parent._id,
        chunkType: "child",
        content: child.content,
        chunkIndex: child.chunkIndex,
        startChar: child.startChar,
        endChar: child.endChar,
      }));

      if (childDocuments.length > 0) {
        await Chunk.insertMany(childDocuments);
        totalChildChunks += childDocuments.length;
      }
    }

    document.parentChunkCount = parentChildChunks.length;
    document.childChunkCount = totalChildChunks;

    await document.save();

    // Return document and chunking information
    return res.status(201).json({
      success: true,
      message: "Document uploaded and processed successfully",

      document: {
        id: document._id,
        originalName: document.originalName,
        fileSize: document.fileSize,
        totalPages: document.totalPages,
        extractedCharacters: document.extractedCharacters,
        cleanedCharacters: document.cleanedCharacters,
        status: document.status,
        createdAt: document.createdAt,
      },

      chunking: {
        totalParentChunks: document.parentChunkCount,
        totalChildChunks: document.childChunkCount,
        parentChunkSize: 2000,
        childChunkSize: 1000,
        overlap: 200,
      },
    });
  } catch (error) {
    if (req.file?.path) {
      await fs.unlink(req.file.path).catch(() => {});
    }

    console.error("Document upload error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to upload and process document",
    });
  }
};
