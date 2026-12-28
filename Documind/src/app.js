import express from "express";
import cors from "cors";
import morgan from "morgan";
import cookieParser from "cookie-parser";

import documentRoutes from "./routes/document.routes.js";
import vectorRoutes from "./routes/vector.routes.js";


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

app.use("/api/documents", documentRoutes);
app.use("/api/vectors", vectorRoutes);

export default app;