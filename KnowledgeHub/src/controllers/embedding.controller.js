import mongoose from "mongoose";
import fs from "fs/promises";

import Document from "../models/document.models.js";
import Chunk from "../models/chucking.model.js";

import { storeDocumentVectors } from "../services/vector-storage.service.js";

export const embedDocument = async (req, res) => {
  let document;

  try {
    const { documentId } = req.params;
    const ownerId = req.user.id;

    if (!mongoose.isValidObjectId(documentId)) {
      return res.status(400).json({
        message: "Invalid document ID"
      });
    }

    document = await Document.findOne({
      _id: documentId,
      ownerId
    });

    if (!document) {
      return res.status(404).json({
        message: "Document not found"
      });
    }

    if (!document.cleanedTextPath || document.status !== "chunked") {
      return res.status(400).json({
        message: "Document must be cleaned and chunked first"
      });
    }

    if (document.embeddingStatus === "processing") {
      return res.status(409).json({
        message: "Document embedding is already in progress"
      });
    }

    const chunks = await Chunk.find({
      documentId,
      ownerId
    }).sort({ chunkIndex: 1 });

    if (!chunks.length) {
      return res.status(400).json({
        message: "No chunks found for this document"
      });
    }

    // Verify that the cleaned document still exists.
    await fs.access(document.cleanedTextPath);

    document.embeddingStatus = "processing";
    document.embeddingError = null;
    await document.save();

    const result = await storeDocumentVectors(document, chunks);

    document.embeddingStatus = "completed";
    document.embeddingCount = result.totalVectors;
    document.embeddingDimensions = result.dimensions;
    document.embeddedAt = new Date();

    await document.save();

    return res.status(200).json({
      message: "Document and chunk embeddings stored successfully",
      documentId: document._id,
      ...result
    });

  } catch (error) {
    console.error("Document embedding error:", error);

    if (document) {
      document.embeddingStatus = "failed";
      document.embeddingError = error.message;
      await document.save();
    }

    return res.status(500).json({
      message: "Failed to generate document embeddings",
      error: error.message
    });
  }
};