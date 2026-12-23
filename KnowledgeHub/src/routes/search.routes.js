
import express from "express";
import authenticate from "../middlewares/auth.middleware.js";
import { searchDocuments } from "../controllers/search.controller.js";

const router = express.Router();

router.post("/", authenticate, searchDocuments);

export default router;
