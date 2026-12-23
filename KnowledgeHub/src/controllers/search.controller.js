
import mongoose from "mongoose";
import Document from "../models/document.models.js";

import { optimizeQuery } from "../services/query-optimization.service.js";
import { retrieveWithMultipleQueries } from "../services/multi-query-retrieval.service.js";
import { rerankCandidates } from "../services/reranking.service.js";
import { compressContext } from "../services/context-compression.service.js";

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

    // Step 1: Optimize query.
    const optimizedQuery = await optimizeQuery(query);

    // Step 2: Multi-query hybrid retrieval.
    const retrieval = await retrieveWithMultipleQueries({
      originalQuery: query,
      optimizedQuery,
      ownerId: req.user.id,
      documentId: documentId || null,
      topK: 20
    });

    // Step 3: Rerank candidates.
    const rerankedResults = await rerankCandidates({
      query: optimizedQuery.rewrittenQuery,
      candidates: retrieval.results,
      topK: finalTopK
    });

    // Step 4: Compress retrieved context.
    const compressedResults = await compressContext({
      query: optimizedQuery.rewrittenQuery,
      candidates: rerankedResults
    });

    // Step 5: Calculate compression statistics.
    const originalCharacters = rerankedResults.reduce(
      (total, item) => total + item.content.length,
      0
    );

    const compressedCharacters = compressedResults.reduce(
      (total, item) => total + item.content.length,
      0
    );

    const compressionRatio = originalCharacters > 0
      ? Number(
          (compressedCharacters / originalCharacters).toFixed(3)
        )
      : 0;

    return res.status(200).json({
      success: true,
      originalQuery: query,
      optimizedQuery,
      retrievalQueries: retrieval.retrievalQueries,
      searchType: "optimized_hybrid_reranked_compressed",
      totalUniqueCandidates: retrieval.totalUniqueCandidates,
      rerankedCount: rerankedResults.length,
      compressedCount: compressedResults.length,
      compressionStats: {
        originalCharacters,
        compressedCharacters,
        compressionRatio
      },
      results: compressedResults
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
