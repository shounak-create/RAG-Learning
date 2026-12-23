import { getVectorCollection } from "../config/chroma.js";

const collection = await getVectorCollection();

const result = await collection.get({
  include: ["documents", "metadatas"]
});

console.log("Total vectors:", result.ids.length);

console.log(
  result.ids.map((id, index) => ({
    id,
    metadata: result.metadatas[index],
    contentPreview: result.documents[index]?.slice(0, 100)
  }))
);