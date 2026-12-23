
import mongoose from "mongoose";
import Document from "../models/document.model.js";

import { hybridSearch } from "../services/hybrid-search.service.js";
import { rerankCandidates } from "../services/reranking.service.js";

export const searchDocuments = async (req, res) => {
  try {
    const {
      query,
      documentId,
      topK = 5
    } = req.body;

    if (!query?.trim()) {
      return res.status(400).json({
        success: false,
        message: "Search query is required"
      });
    }

    const finalTopK = Number(topK);

    if (
      !Number.isInteger(finalTopK) ||
      finalTopK < 1 ||
      finalTopK > 20
    ) {
      return res.status(400).json({
        success: false,
        message: "topK must be an integer between 1 and 20"
      });
    }

    if (
      documentId &&
      !mongoose.Types.ObjectId.isValid(documentId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid document ID"
      });
    }

    if (documentId) {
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
    }

    // Step 1: Retrieve candidates using hybrid search.
    const hybridResults = await hybridSearch({
      query,
      ownerId: req.user.id,
      documentId: documentId || null,
      topK: 20
    });

    // Step 2: Rerank the retrieved candidates.
    const rerankedResults = await rerankCandidates({
      query,
      candidates: hybridResults.results,
      topK: finalTopK
    });

    return res.status(200).json({
      success: true,
      query,
      searchType: "hybrid_reranked",
      retrievedCount: hybridResults.results.length,
      resultCount: rerankedResults.length,
      results: rerankedResults
    });

  } catch (error) {
    console.error("Search error:", error);

    return res.status(500).json({
      success: false,
      message: "Search failed",
      error: error.message
    });
  }
};
