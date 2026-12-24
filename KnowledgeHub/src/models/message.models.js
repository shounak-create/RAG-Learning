
import mongoose from "mongoose";

const messageSchema = new mongoose.Schema(
  {
    conversationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Conversation",
      required: true
    },

    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    role: {
      type: String,
      enum: ["user", "assistant"],
      required: true
    },

    content: {
      type: String,
      required: true,
      maxlength: 20000
    },

    sources: [
      {
        reference: String,
        documentId: String,
        chunkId: String,
        sourceName: String,
        relevanceScore: Number
      }
    ],

    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    }
  },
  { timestamps: true }
);

messageSchema.index({
  conversationId: 1,
  createdAt: 1
});

messageSchema.index({
  ownerId: 1,
  conversationId: 1
});

const Message = mongoose.model("Message", messageSchema);

export default Message;
