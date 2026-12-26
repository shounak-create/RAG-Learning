import fs from "fs/promises";

import Document from "../models/document.model.js";
import Chunk from "../models/chunk.model.js";

import { extractPdfText } from "../services/pdf-extraction.service.js";
import { cleanExtractedText } from "../services/text-cleaning.service.js";
import { createParentChildChunks } from "../services/parent-child-chunking.service.js";

export const uploadDocument = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please upload a PDF file",
      });
    }

    // 1. Validate PDF signature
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

    // 2. Extract PDF text
    const extractedData = await extractPdfText(req.file.path);
    console.log("Total pages:", extractedData.totalPages);

console.log(
  extractedData.pages.map((page) => ({
    pageNumber: page.pageNumber,
    characters: page.text.length
  }))
);

    const cleanedPages = extractedData.pages.map((page) => ({
      pageNumber: page.pageNumber,
      text: cleanExtractedText(page.text),
    }));

    const cleanedText = cleanedPages.map((page) => page.text).join("\n");

    let currentCharacterPosition = 0;

    const parentChildChunks = [];

    for (const page of cleanedPages) {
      const pageChunks = createParentChildChunks(page.text);

      for (const parentData of pageChunks) {
        parentChildChunks.push({
          ...parentData,
          pageNumber: page.pageNumber,
          startChar: parentData.startChar + currentCharacterPosition,
          endChar: parentData.endChar + currentCharacterPosition,

          children: parentData.children.map((child) => ({
            ...child,
            startChar: child.startChar + currentCharacterPosition,
            endChar: child.endChar + currentCharacterPosition,
          })),
        });
      }

      currentCharacterPosition += page.text.length + 1;
    }

    // 5. Save document metadata
    const document = await Document.create({
      originalName: req.file.originalname,
      storedName: req.file.filename,
      filePath: req.file.path,
      mimeType: req.file.mimetype,
      fileSize: req.file.size,
      totalPages: extractedData.totalPages,
      extractedCharacters: extractedData.text.length,
      cleanedCharacters: cleanedText.length,
      status: "processed",
    });

    let totalChildChunks = 0;

    // 6. Save parent chunks and their children
    for (const parentData of parentChildChunks) {
      const parent = await Chunk.create({
        documentId: document._id,
        parentId: null,
        chunkType: "parent",
        content: parentData.content,
        chunkIndex: parentData.chunkIndex,
        startChar: parentData.startChar,
        endChar: parentData.endChar,

        // Chunk metadata
        pageNumber: parentData.pageNumber,
        sourceType: "text",
        sectionTitle: null,
      });

      const childDocuments = parentData.children.map((child) => ({
        documentId: document._id,
        parentId: parent._id,
        chunkType: "child",
        content: child.content,
        chunkIndex: child.chunkIndex,
        startChar: child.startChar,
        endChar: child.endChar,

        // Chunk metadata
        pageNumber: parentData.pageNumber,
        sourceType: "text",
        sectionTitle: null,
      }));

      if (childDocuments.length > 0) {
        await Chunk.insertMany(childDocuments);
        totalChildChunks += childDocuments.length;
      }
    }

    // 7. Update document chunk counts
    document.parentChunkCount = parentChildChunks.length;
    document.childChunkCount = totalChildChunks;

    await document.save();

    // 8. Return processing information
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
        parentChunkCount: document.parentChunkCount,
        childChunkCount: document.childChunkCount,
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
