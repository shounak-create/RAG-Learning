
import express from "express";

import authenticate from "../middlewares/auth.middleware.js";
import { evaluateRetrieval } from "../controllers/evaluation.controller.js";

const router = express.Router();

router.use(authenticate);

router.post("/retrieval", evaluateRetrieval);

export default router;
