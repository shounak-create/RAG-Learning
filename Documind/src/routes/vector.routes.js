
import express from "express";

import {
  embedDocument,
  searchVectors,
  retrieveDocuments
} from "../controllers/vector.controller.js";

const router = express.Router();

router.post(
  "/documents/:documentId/embed",
  embedDocument
);

router.post(
  "/search",
  searchVectors
);

// Phase 4: complete retrieval pipeline
router.post(
  "/retrieve",
  retrieveDocuments
);

export default router;
