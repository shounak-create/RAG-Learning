import express from "express";
import cors from "cors";
import morgan from "morgan";
import cookieParser from "cookie-parser";

// import authRoutes from "./routes/auth.routes.js";
// import documentRoutes from "./routes/document.routes.js";
// import searchRoutes from "./routes/search.routes.js";
// import conversationRoutes from "./routes/conversation.routes.js";
// import evaluationRoutes from "./routes/evaluation.routes.js";


const app = express();

app.use(cors({
  origin: process.env.CLIENT_ORIGIN || "http://localhost:3000",
  credentials: true
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(morgan("dev"));

app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Documind API is running"
  });
});

// app.use("/api/auth", authRoutes);
// app.use("/api/documents", documentRoutes);
// app.use("/api/search", searchRoutes);
// app.use("/api/conversations", conversationRoutes);
// app.use("/api/evaluation", evaluationRoutes);

export default app;