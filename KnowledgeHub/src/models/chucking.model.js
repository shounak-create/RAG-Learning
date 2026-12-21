
import mongoose from "mongoose";

const chunkSchema = new mongoose.Schema(
  {
    documentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Document",
      required: true
    },

    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    content: {
      type: String,
      required: true
    },

    chunkIndex: {
      type: Number,
      required: true
    },

    metadata: {
      sourceName: {
        type: String,
        required: true
      },

      characterCount: {
        type: Number,
        required: true
      },

      estimatedTokenCount: {
        type: Number,
        required: true
      }
    }
  },
  {
    timestamps: true
  }
);

chunkSchema.index(
  { documentId: 1, chunkIndex: 1 },
  { unique: true }
);

chunkSchema.index({ ownerId: 1, documentId: 1 });

const Chunk = mongoose.model("Chunk", chunkSchema);

export default Chunk;
