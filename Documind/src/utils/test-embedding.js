import "dotenv/config";
import { generateEmbedding } from "../services/embedding.service.js";

const testEmbedding = async () => {
  try {
    const text = "JavaScript closures retain access to lexical scope.";

    const embedding = await generateEmbedding(text);

    console.log("Embedding generated successfully");
    console.log("Dimensions:", embedding.length);
    console.log("First five values:", embedding.slice(0, 5));
  } catch (error) {
    console.error("Embedding test failed:", error.message);
  }
};

testEmbedding();