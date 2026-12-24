
import mongoose from "mongoose";

const conversationSchema = new mongoose.Schema(
  {
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },

    title: {
      type: String,
      default: "New conversation",
      trim: true,
      maxlength: 100
    },

    lastMessageAt: {
      type: Date,
      default: Date.now
    }
  },
  { timestamps: true }
);

conversationSchema.index({
  ownerId: 1,
  lastMessageAt: -1
});

const Conversation = mongoose.model(
  "Conversation",
  conversationSchema
);

export default Conversation;
