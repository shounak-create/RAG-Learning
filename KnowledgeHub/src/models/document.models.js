import mongoose from "mongoose";

const documentSchema = new mongoose.Schema(
  {
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    originalName: {
      type: String,
      required: true,
      trim: true,
    },

    storedName: {
      type: String,
      required: true,
      unique: true,
    },

    storagePath: {
      type: String,
      required: true,
    },

    mimeType: {
      type: String,
      required: true,
    },

    fileSize: {
      type: Number,
      required: true,
    },
    extractedTextPath: {
      type: String,
      default: null,
    },
    cleanedTextPath: {
      type: String,
      default: null,
    },
    status: {
      type: String,
      enum: [
        "uploaded",
        "processing",
        "extracted",
        "cleaned",
        "chunked",
        "completed",
        "failed",
      ],
      default: "uploaded",
    },

    pageCount: {
      type: Number,
      default: 0,
    },

    chunkCount: {
      type: Number,
      default: 0,
    },

    errorMessage: {
      type: String,
      default: null,
    },

    embeddingStatus: {
  type: String,
  enum: ["pending", "processing", "completed", "failed"],
  default: "pending"
},

embeddingCount: {
  type: Number,
  default: 0
},

embeddingDimensions: {
  type: Number,
  default: 0
},

embeddedAt: {
  type: Date,
  default: null
},

embeddingError: {
  type: String,
  default: null
}
  },
  {
    timestamps: true,
  },
);

documentSchema.index({ ownerId: 1, createdAt: -1 });

const Document = mongoose.model("Document", documentSchema);

export default Document;
