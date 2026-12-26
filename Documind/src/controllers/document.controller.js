
import fs from "fs/promises";

import Document from "../models/document.model.js";
import Chunk from "../models/chunk.model.js";

import { extractPdfText } from "../services/pdf-extraction.service.js";
import { cleanExtractedText } from "../services/text-cleaning.service.js";
import { createParentChildChunks } from "../services/parent-child-chunking.service.js";

import {
  extractSectionHeadings,
  getSectionTitle
} from "../services/section-detection.service.js";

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

      const { bytesRead } = await fileHandle.read(
        buffer,
        0,
        5,
        0
      );

      signature = buffer
        .subarray(0, bytesRead)
        .toString("ascii");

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

    // 3. Clean individual pages
    const cleanedPages = extractedData.pages.map((page) => ({
      pageNumber: page.pageNumber,
      text: page.text?.trim()
        ? cleanExtractedText(page.text)
        : ""
    }));

    // Check whether at least one page contains readable text
    const pagesWithText = cleanedPages.filter(
      (page) => page.text.length > 0
    );

    if (pagesWithText.length === 0) {
      await fs.unlink(req.file.path);

      return res.status(422).json({
        success: false,
        message: "No extractable text found in this PDF. Image-only PDFs require OCR or visual processing."
      });
    }

    // Combine cleaned pages
    const cleanedText = cleanedPages
      .map((page) => page.text)
      .join("\n");

    // 4. Generate parent-child chunks with metadata
    let currentCharacterPosition = 0;
    let currentSection = null;

    const parentChildChunks = [];

    for (const page of cleanedPages) {

      // Skip empty pages
      if (!page.text) {
        currentCharacterPosition += page.text.length + 1;
        continue;
      }

      // Detect headings on the current page
      const headings = extractSectionHeadings(page.text);

      // Generate parent-child chunks
      const pageChunks = createParentChildChunks(page.text);

      for (const parentData of pageChunks) {

        // Find the section associated with this parent
        const detectedSectionTitle = getSectionTitle(
          headings,
          parentData.startChar
        );

        if (detectedSectionTitle) {
          currentSection = detectedSectionTitle;
        }

        parentChildChunks.push({
          ...parentData,

          pageNumber: page.pageNumber,
          sectionTitle: currentSection,

          // Convert page positions into document positions
          startChar:
            parentData.startChar + currentCharacterPosition,

          endChar:
            parentData.endChar + currentCharacterPosition,

          // Adjust child positions too
          children: parentData.children.map((child) => ({
            ...child,

            startChar:
              child.startChar + currentCharacterPosition,

            endChar:
              child.endChar + currentCharacterPosition,
          })),
        });
      }

      // Preserve the last heading for the next page
      if (headings.length > 0) {
        currentSection = headings[headings.length - 1].title;
      }

      // Move to the next page's global position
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

      // Save parent first to obtain its MongoDB ID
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
        sectionTitle: parentData.sectionTitle,
      });

      // Prepare child documents
      const childDocuments = parentData.children.map((child) => ({
        documentId: document._id,
        parentId: parent._id,
        chunkType: "child",
        content: child.content,
        chunkIndex: child.chunkIndex,
        startChar: child.startChar,
        endChar: child.endChar,

        // Chunk metadata inherited from parent
        pageNumber: parentData.pageNumber,
        sourceType: "text",
        sectionTitle: parentData.sectionTitle,
      }));

      // Insert children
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
