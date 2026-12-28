
import express from "express";

import {
  embedDocument,
  searchVectors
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

export default router;
