
import fs from "fs/promises";
import mongoose from "mongoose";

import Document from "../models/document.models.js";
import Chunk from "../models/chucking.model.js";

import { createChunks } from "../services/chucking.service.js";

export const chunkDocument = async (req, res) => {
  try {
    const { documentId } = req.params;

    if (!mongoose.isValidObjectId(documentId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid document ID"
      });
    }

    const document = await Document.findOne({
      _id: documentId,
      ownerId: req.user.id
    });

    if (!document) {
      return res.status(404).json({
        success: false,
        message: "Document not found"
      });
    }

    if (!document.cleanedTextPath) {
      return res.status(400).json({
        success: false,
        message: "Clean the document text before chunking"
      });
    }

    if (document.status === "processing") {
      return res.status(409).json({
        success: false,
        message: "Document is currently being processed"
      });
    }

    document.status = "processing";
    document.errorMessage = null;
    await document.save();

    const cleanedText = await fs.readFile(
      document.cleanedTextPath,
      "utf8"
    );

    const chunkContents = createChunks(cleanedText);

    if (chunkContents.length === 0) {
      throw new Error("No chunks generated");
    }

    const chunkDocuments = chunkContents.map(
      (content, index) => ({
        documentId: document._id,
        ownerId: document.ownerId,
        content,
        chunkIndex: index,

        metadata: {
          sourceName: document.originalName,
          characterCount: content.length,
          estimatedTokenCount: Math.ceil(content.length / 4)
        }
      })
    );

    // Remove previously generated chunks for this document.
    await Chunk.deleteMany({
      documentId: document._id,
      ownerId: req.user.id
    });

    // Save the newly generated chunks.
    await Chunk.insertMany(chunkDocuments);

    document.chunkCount = chunkDocuments.length;
    document.status = "chunked";

    await document.save();

    return res.status(200).json({
      success: true,
      message: "Document chunked successfully",

      document: {
        id: document._id,
        originalName: document.originalName,
        status: document.status,
        chunkCount: document.chunkCount
      },

      configuration: {
        chunkSize: 1000,
        chunkOverlap: 150
      }
    });

  } catch (error) {
    await Document.findOneAndUpdate(
      {
        _id: req.params.documentId,
        ownerId: req.user.id
      },
      {
        status: "failed",
        errorMessage: error.message
      }
    ).catch(() => {});

    console.error("Document chunking error:", error);

    return res.status(500).json({
      success: false,
      message: "Document chunking failed"
    });
  }
};
