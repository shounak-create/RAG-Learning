
import "dotenv/config";

import { getChunkCollection } from "../services/chroma-collection.service.js";

const testVectorStorage = async () => {
  try {
    const collection = await getChunkCollection();

    const count = await collection.count();

    console.log("Vector storage verified");
    console.log("Collection:", collection.name);
    console.log("Total vector records:", count);
  } catch (error) {
    console.error("Vector storage test failed:", error.message);
  }
};

testVectorStorage();
