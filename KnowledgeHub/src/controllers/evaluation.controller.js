
import mongoose from "mongoose";

import Document from "../models/document.models.js";

import { optimizeQuery } from "../services/query-optimization.service.js";
import { retrieveWithMultipleQueries } from "../services/multi-query-retrieval.service.js";
import { rerankCandidates } from "../services/reranking.service.js";

import {
  calculateRetrievalMetrics,
  calculateAverageMetrics
} from "../services/retrieval-evaluation.service.js";

export const evaluateRetrieval = async (req, res) => {
  try {
    const {
      cases,
      documentId,
      topK = 5
    } = req.body;

    // Validate cases
    if (!Array.isArray(cases) || cases.length === 0 || cases.length > 20) {
      return res.status(400).json({
        success: false,
        message: "Provide between 1 and 20 evaluation cases"
      });
    }

    // Validate topK
    const k = Number(topK);

    if (!Number.isInteger(k) || k < 1 || k > 20) {
      return res.status(400).json({
        success: false,
        message: "topK must be an integer between 1 and 20"
      });
    }

    // Validate optional document ID
    if (documentId && !mongoose.Types.ObjectId.isValid(documentId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid document ID"
      });
    }

    // Verify document ownership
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

    // Validate individual cases
    for (const testCase of cases) {
      if (
        typeof testCase.query !== "string" ||
        !testCase.query.trim()
      ) {
        return res.status(400).json({
          success: false,
          message: "Every evaluation case must have a valid query"
        });
      }

      if (
        !Array.isArray(testCase.relevantChunkIds) ||
        testCase.relevantChunkIds.length === 0 ||
        !testCase.relevantChunkIds.every(
          (id) => typeof id === "string" && id.trim()
        )
      ) {
        return res.status(400).json({
          success: false,
          message: "Every case must contain relevantChunkIds"
        });
      }

      if (
        new Set(testCase.relevantChunkIds).size !==
        testCase.relevantChunkIds.length
      ) {
        return res.status(400).json({
          success: false,
          message: "Duplicate relevant chunk IDs are not allowed"
        });
      }
    }

    const evaluationResults = [];

    // Process sequentially to avoid unnecessary Gemini request bursts
    for (const testCase of cases) {
      const query = testCase.query.trim();
      const relevantChunkIds = testCase.relevantChunkIds.map(
        (id) => id.trim()
      );

      // Step 1: Optimize query
      const optimizedQuery = await optimizeQuery(query);

      // Step 2: Retrieve candidates before reranking
      const retrieval = await retrieveWithMultipleQueries({
        originalQuery: query,
        optimizedQuery,
        ownerId: req.user.id,
        documentId: documentId || null,
        topK: 20
      });

      const beforeRerankingIds = retrieval.results.map(
        (item) => String(item.chunkId)
      );

      // Step 3: Calculate metrics before reranking
      const beforeReranking = calculateRetrievalMetrics({
        retrievedChunkIds: beforeRerankingIds,
        relevantChunkIds,
        k
      });

      // Step 4: Rerank the retrieved candidates
      const rerankedResults = await rerankCandidates({
        query: optimizedQuery.rewrittenQuery,
        candidates: retrieval.results,
        topK: 20
      });

      const afterRerankingIds = rerankedResults.map(
        (item) => String(item.chunkId)
      );

      // Step 5: Calculate metrics after reranking
      const afterReranking = calculateRetrievalMetrics({
        retrievedChunkIds: afterRerankingIds,
        relevantChunkIds,
        k
      });

      evaluationResults.push({
        query,
        relevantChunkCount: relevantChunkIds.length,
        retrievedCandidateCount: retrieval.totalUniqueCandidates,

        beforeReranking: {
          metrics: beforeReranking,
          retrievedChunkIds: beforeRerankingIds.slice(0, k)
        },

        afterReranking: {
          metrics: afterReranking,
          retrievedChunkIds: afterRerankingIds.slice(0, k)
        }
      });
    }

    // Step 6: Calculate aggregate metrics
    const beforeAverage = calculateAverageMetrics(
      evaluationResults.map((result) => result.beforeReranking.metrics)
    );

    const afterAverage = calculateAverageMetrics(
      evaluationResults.map((result) => result.afterReranking.metrics)
    );

    // Step 7: Calculate metric improvements
    const improvement = {
      precisionAtK: Number(
        (afterAverage.precisionAtK - beforeAverage.precisionAtK).toFixed(4)
      ),

      recallAtK: Number(
        (afterAverage.recallAtK - beforeAverage.recallAtK).toFixed(4)
      ),

      mrr: Number(
        (afterAverage.mrr - beforeAverage.mrr).toFixed(4)
      )
    };

    return res.status(200).json({
      success: true,
      evaluation: {
        totalCases: evaluationResults.length,
        topK: k,
        documentId: documentId || null,

        beforeReranking: beforeAverage,
        afterReranking: afterAverage,
        improvement
      },
      results: evaluationResults
    });

  } catch (error) {
    console.error("Retrieval evaluation error:", error);

    return res.status(500).json({
      success: false,
      message: "Retrieval evaluation failed",
      error: error.message
    });
  }
};
