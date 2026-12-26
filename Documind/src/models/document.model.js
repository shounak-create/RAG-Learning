import mongoose from "mongoose";

const documentSchema = new mongoose.Schema(
  {
    originalName: {
      type: String,
      required: true,
    },

    storedName: {
      type: String,
      required: true,
      unique: true,
    },

    filePath: {
      type: String,
      required: true,
    },

    mimeType: {
      type: String,
      required: true,
      default: "application/pdf",
    },

    fileSize: {
      type: Number,
      required: true,
    },

    totalPages: {
      type: Number,
      required: true,
    },

    extractedCharacters: {
      type: Number,
      required: true,
    },

    cleanedCharacters: {
      type: Number,
      required: true,
    },

    cleanedText: {
      type: String,
      required: true,
    },

    status: {
      type: String,
      enum: ["uploaded", "processed", "failed"],
      default: "processed",
    },
    parentChunkCount: {
      type: Number,
      default: 0,
    },

    childChunkCount: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  },
);

const Document = mongoose.model("Document", documentSchema);

export default Document;
