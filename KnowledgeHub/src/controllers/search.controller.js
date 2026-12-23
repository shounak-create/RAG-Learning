
import mongoose from "mongoose";
import Document from "../models/document.models.js";
import { hybridSearch } from "../services/hybrid-search.service.js";

export const searchDocuments = async (req, res) => {
  try {
    const { query, documentId, topK = 10 } = req.body;

    if (typeof query !== "string" || !query.trim()) {
      return res.status(400).json({
        message: "A search query is required"
      });
    }

    const limit = Number(topK);

    if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
      return res.status(400).json({
        message: "topK must be an integer between 1 and 50"
      });
    }

    if (
      documentId &&
      !mongoose.isValidObjectId(documentId)
    ) {
      return res.status(400).json({
        message: "Invalid document ID"
      });
    }

    // Optional document-level restriction must respect ownership.
    if (documentId) {
      const document = await Document.findOne({
        _id: documentId,
        ownerId: req.user.id
      });

      if (!document) {
        return res.status(404).json({
          message: "Document not found"
        });
      }
    }

    const result = await hybridSearch({
      query: query.trim(),
      ownerId: req.user.id,
      documentId: documentId || null,
      topK: limit
    });

    return res.status(200).json({
      message: "Hybrid search completed",
      query,
      searchType: "hybrid",
      resultCount: result.results.length,
      results: result.results
    });

  } catch (error) {
    console.error("Hybrid search error:", error);

    return res.status(500).json({
      message: "Hybrid search failed",
      error: error.message
    });
  }
};
