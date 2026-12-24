
import express from "express";
import authenticate from "../middlewares/auth.middleware.js";

import {
  createConversation,
  getConversations,
  getConversation,
  sendMessage,
  deleteConversation
} from "../controllers/conversation.controller.js";

const router = express.Router();

router.use(authenticate);

router.post("/", createConversation);
router.get("/", getConversations);

router.get("/:conversationId", getConversation);
router.post("/:conversationId/messages", sendMessage);
router.delete("/:conversationId", deleteConversation);

export default router;
