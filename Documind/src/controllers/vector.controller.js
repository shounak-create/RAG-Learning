
import mongoose from "mongoose";

import { embedAndStoreDocument } from "../services/vector-storage.service.js";
import { retrieveMultiVectorResults } from "../services/multi-vector-retrieval.service.js";

export const embedDocument = async (req, res) => {
  try {
    const { documentId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(documentId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid document ID"
      });
    }

    const result = await embedAndStoreDocument(documentId);

    return res.status(200).json({
      success: true,
      message: "Document embeddings generated and stored successfully",
      result
    });
  } catch (error) {
    console.error("Document embedding controller:", error.message);

    return res.status(500).json({
      success: false,
      message: error.message || "Document embedding failed"
    });
  }
};

export const searchVectors = async (req, res) => {
  try {
    const { query, documentId, topK = 5 } = req.body;

    if (!query || typeof query !== "string" || !query.trim()) {
      return res.status(400).json({
        success: false,
        message: "Search query is required"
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

    const parsedTopK = Number(topK);

    if (
      !Number.isInteger(parsedTopK) ||
      parsedTopK < 1 ||
      parsedTopK > 20
    ) {
      return res.status(400).json({
        success: false,
        message: "topK must be between 1 and 20"
      });
    }

    const result = await retrieveMultiVectorResults({
      query: query.trim(),
      documentId: documentId || null,
      topK: parsedTopK
    });

    return res.status(200).json({
      success: true,
      message: "Multi-vector search completed successfully",
      result
    });
  } catch (error) {
    console.error("Vector search controller:", error.message);

    return res.status(500).json({
      success: false,
      message: error.message || "Vector search failed"
    });
  }
};
