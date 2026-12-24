
import mongoose from "mongoose";

import Conversation from "../models/conversation.models.js";
import Message from "../models/message.models.js";
import Document from "../models/document.models.js";

import { rewriteConversationalQuery } from "../services/conversational-query.service.js";
import { optimizeQuery } from "../services/query-optimization.service.js";
import { retrieveWithMultipleQueries } from "../services/multi-query-retrieval.service.js";
import { rerankCandidates } from "../services/reranking.service.js";
import { compressContext } from "../services/context-compression.service.js";
import { generateAnswer } from "../services/answer-generation.service.js";

// Create a conversation.
export const createConversation = async (req, res) => {
  try {
    const title =
      typeof req.body.title === "string"
        ? req.body.title.trim().slice(0, 100)
        : "New conversation";

    const conversation = await Conversation.create({
      ownerId: req.user.id,
      title: title || "New conversation"
    });

    return res.status(201).json({
      success: true,
      conversation
    });
  } catch (error) {
    console.error("Create conversation error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create conversation"
    });
  }
};

// Get all conversations belonging to the user.
export const getConversations = async (req, res) => {
  try {
    const conversations = await Conversation.find({
      ownerId: req.user.id
    })
      .sort({ lastMessageAt: -1 })
      .limit(50)
      .select("title lastMessageAt createdAt updatedAt");

    return res.status(200).json({
      success: true,
      count: conversations.length,
      conversations
    });
  } catch (error) {
    console.error("Get conversations error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve conversations"
    });
  }
};

// Get a conversation and its recent messages.
export const getConversation = async (req, res) => {
  try {
    const { conversationId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation ID"
      });
    }

    const conversation = await Conversation.findOne({
      _id: conversationId,
      ownerId: req.user.id
    });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found"
      });
    }

    const messages = await Message.find({
      conversationId,
      ownerId: req.user.id
    })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    messages.reverse();

    return res.status(200).json({
      success: true,
      conversation,
      messages
    });
  } catch (error) {
    console.error("Get conversation error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve conversation"
    });
  }
};

// Send a message and run the conversational RAG pipeline.
export const sendMessage = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { query, documentId, topK = 5 } = req.body;

    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation ID"
      });
    }

    if (
      typeof query !== "string" ||
      !query.trim() ||
      query.trim().length > 4000
    ) {
      return res.status(400).json({
        success: false,
        message: "Query must contain between 1 and 4000 characters"
      });
    }

    const finalTopK = Number(topK);

    if (
      !Number.isInteger(finalTopK) ||
      finalTopK < 1 ||
      finalTopK > 10
    ) {
      return res.status(400).json({
        success: false,
        message: "topK must be an integer between 1 and 10"
      });
    }

    const conversation = await Conversation.findOne({
      _id: conversationId,
      ownerId: req.user.id
    });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found"
      });
    }

    // Optional document-specific retrieval.
    if (documentId) {
      if (!mongoose.Types.ObjectId.isValid(documentId)) {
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
    }

    // Load recent conversation history.
    const previousMessages = await Message.find({
      conversationId,
      ownerId: req.user.id
    })
      .sort({ createdAt: -1 })
      .limit(8)
      .lean();

    const history = previousMessages.reverse();

    // Step 1: Resolve follow-up questions.
    const standaloneQuery = await rewriteConversationalQuery({
      query: query.trim(),
      history
    });

    // Step 2: Optimize the standalone query.
    const optimizedQuery = await optimizeQuery(standaloneQuery);

    // Step 3: Multi-query hybrid retrieval.
    const retrieval = await retrieveWithMultipleQueries({
      originalQuery: standaloneQuery,
      optimizedQuery,
      ownerId: req.user.id,
      documentId: documentId || null,
      topK: 20
    });

    // Step 4: Reranking.
    const rerankedResults = await rerankCandidates({
      query: optimizedQuery.rewrittenQuery,
      candidates: retrieval.results,
      topK: finalTopK
    });

    // Step 5: Context compression.
    const compressedResults = await compressContext({
      query: optimizedQuery.rewrittenQuery,
      candidates: rerankedResults
    });

    // Step 6: Generate the final grounded answer.
    const generated = await generateAnswer({
      query: optimizedQuery.rewrittenQuery,
      history,
      candidates: compressedResults
    });

    // Step 7: Save the user's message.
    const userMessage = await Message.create({
      conversationId,
      ownerId: req.user.id,
      role: "user",
      content: query.trim()
    });

    // Step 8: Save the assistant's response.
    const assistantMessage = await Message.create({
      conversationId,
      ownerId: req.user.id,
      role: "assistant",
      content: generated.answer,
      sources: generated.sources,
      metadata: {
        standaloneQuery,
        optimizedQuery,
        retrievalQueries: retrieval.retrievalQueries,
        totalUniqueCandidates: retrieval.totalUniqueCandidates,
        rerankedCount: rerankedResults.length,
        compressedCount: compressedResults.length
      }
    });

    // Set the title from the first user message.
    const update = {
      lastMessageAt: new Date()
    };

    if (history.length === 0 && conversation.title === "New conversation") {
      update.title = query.trim().slice(0, 80);
    }

    await Conversation.updateOne(
      {
        _id: conversationId,
        ownerId: req.user.id
      },
      { $set: update }
    );

    return res.status(200).json({
      success: true,
      conversationId,
      userMessage,
      assistantMessage,
      answer: generated.answer,
      sources: generated.sources,
      retrievalStats: {
        standaloneQuery,
        optimizedQuery,
        retrievalQueries: retrieval.retrievalQueries,
        totalUniqueCandidates: retrieval.totalUniqueCandidates,
        rerankedCount: rerankedResults.length,
        compressedCount: compressedResults.length
      }
    });
  } catch (error) {
    console.error("Send message error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to process conversational message"
    });
  }
};

// Delete a conversation and its messages.
export const deleteConversation = async (req, res) => {
  try {
    const { conversationId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation ID"
      });
    }

    const conversation = await Conversation.findOneAndDelete({
      _id: conversationId,
      ownerId: req.user.id
    });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found"
      });
    }

    await Message.deleteMany({
      conversationId,
      ownerId: req.user.id
    });

    return res.status(200).json({
      success: true,
      message: "Conversation deleted successfully"
    });
  } catch (error) {
    console.error("Delete conversation error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete conversation"
    });
  }
};
