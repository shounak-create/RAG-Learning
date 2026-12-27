
import "dotenv/config";
import { getChunkCollection } from "../services/chroma-collection.service.js";

const testChroma = async () => {
  try {
    const collection = await getChunkCollection();

    console.log("ChromaDB connected successfully");
    console.log("Collection:", collection.name);
    console.log("Stored records:", await collection.count());
  } catch (error) {
    console.error("ChromaDB test failed:", error.message);
  }
};

testChroma();
