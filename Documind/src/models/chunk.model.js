
import mongoose from "mongoose";

const chunkSchema = new mongoose.Schema(
  {
    documentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Document",
      required: true,
      index: true
    },

    parentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Chunk",
      default: null,
      index: true
    },

    chunkType: {
      type: String,
      enum: ["parent", "child"],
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

    startChar: {
      type: Number,
      required: true
    },

    endChar: {
      type: Number,
      required: true
    },

    pageNumber: {
      type: Number,
      default: null
    },

    sourceType: {
      type: String,
      enum: ["text", "image", "table", "ocr"],
      default: "text"
    },

    sectionTitle: {
      type: String,
      default: null
    }
  },
  {
    timestamps: true
  }
);

chunkSchema.index({ documentId: 1, chunkType: 1 });
chunkSchema.index({ parentId: 1, chunkIndex: 1 });
chunkSchema.index({ documentId: 1, pageNumber: 1 });

const Chunk = mongoose.model("Chunk", chunkSchema);

export default Chunk;
