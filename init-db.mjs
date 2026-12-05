
import { ChromaClient } from "chromadb";

const chroma = new ChromaClient({
  host: "127.0.0.1",
  port: 8000,
});

async function initializeDatabase() {
  try {
    console.log("Connecting to local ChromaDB...");

    const collection = await chroma.getOrCreateCollection({
      name: "research_documents",
      embeddingFunction: null,
    });

    const count = await collection.count();

    console.log("================================");
    console.log("Database initialized successfully!");
    console.log("Collection: research_documents");
    console.log("Existing chunks:", count);
    console.log("================================");
  } catch {
    console.error("Database initialization failed.");
    console.error("Ensure ChromaDB is running on port 8000.");
    process.exitCode = 1;
  }
}

initializeDatabase();
