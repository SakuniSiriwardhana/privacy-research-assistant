import { NextResponse } from "next/server";
import { ChromaClient } from "chromadb";
export const runtime = "nodejs";
const chroma = new ChromaClient({ host: "127.0.0.1", port: 8000 });
export async function GET() {
  try {
    const collection = await chroma.getCollection({ name: "research_documents", embeddingFunction: null as unknown as undefined });
    const results = await collection.get({ include: ["metadatas"] });
    const documentMap = new Map<string, { name: string; chunks: number }>();
    for (const metadata of results.metadatas ?? []) {
      const source = metadata?.source;
      if (typeof source !== "string" || !source.trim()) continue;
      const existing = documentMap.get(source);
      if (existing) existing.chunks += 1;
      else documentMap.set(source, { name: source, chunks: 1 });
    }
    return NextResponse.json({ documents: Array.from(documentMap.values()).sort((a,b) => a.name.localeCompare(b.name)) });
  } catch {
    console.error("Failed to load documents.");
    return NextResponse.json({ error: "Could not load documents. Check the local database." }, { status: 500 });
  }
}
export async function DELETE(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const filename = body?.filename;
    if (typeof filename !== "string" || !filename.trim() || filename.length > 500) return NextResponse.json({ error: "Invalid document name." }, { status: 400 });
    const collection = await chroma.getCollection({ name: "research_documents", embeddingFunction: null as unknown as undefined });
    const results = await collection.get({ where: { source: filename }, include: ["metadatas"] });
    const ids = results.ids ?? [];
    if (!ids.length) return NextResponse.json({ error: "Document not found." }, { status: 404 });
    await collection.delete({ ids });
    const remaining = await collection.get({ where: { source: filename }, include: ["metadatas"], limit: 1 });
    if (remaining.ids.length) return NextResponse.json({ error: "Deletion could not be verified. Refresh the document list and try again." }, { status: 500 });
    return NextResponse.json({ success: true, message: `${filename} deleted successfully.`, filename, deletedChunks: ids.length, deletionVerified: true });
  } catch {
    console.error("Failed to delete document.");
    return NextResponse.json({ error: "Could not complete or verify deletion. Refresh the document list and check the local database." }, { status: 500 });
  }
}
