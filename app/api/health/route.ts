
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function checkService(url: string): Promise<boolean> {
  try {
    const response = await fetch(url, {
      method: "GET",
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });

    return response.ok;
  } catch {
    return false;
  }
}

export async function GET() {
  const [ollama, chroma] = await Promise.all([
    checkService("http://127.0.0.1:11434/api/tags"),
    checkService("http://127.0.0.1:8000/api/v2/heartbeat"),
  ]);

  return NextResponse.json(
    {
      ollama,
      chroma,
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
