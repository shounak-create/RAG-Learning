
import express from "express";

import authenticate from "../middlewares/auth.middleware.js";
import upload from "../middlewares/upload.middleware.js";

import {
  uploadDocument,
  processDocument
} from "../controllers/document.controller.js";

import {
  cleanDocumentText
} from "../controllers/text-cleaning.controller.js";

import { chunkDocument } from "../controllers/chunking.controller.js";
import { embedDocument } from "../controllers/embedding.controller.js";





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
router.post("/:documentId/embed", authenticate, embedDocument);

export default router;
