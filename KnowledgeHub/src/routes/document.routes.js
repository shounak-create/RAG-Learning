
import express from "express";

import authenticate from "../middleware/auth.middleware.js";
import upload from "../middleware/upload.middleware.js";

import {
  uploadDocument,
  processDocument
} from "../controllers/document.controller.js";

import {
  cleanDocumentText
} from "../controllers/text-cleaning.controller.js";

import { chunkDocument } from "../controllers/chunk.controller.js";

const router = express.Router();

router.post(
  "/upload",
  authenticate,
  upload.single("document"),
  uploadDocument
);
router.post("/:documentId/process", authenticate, processDocument);
router.post("/:documentId/clean", authenticate, cleanDocumentText);
router.post("/:documentId/chunk", authenticate, chunkDocument);

export default router;
