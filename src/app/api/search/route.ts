import type { NextRequest } from "next/server";
import { searchAllStores } from "@/lib/search";

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  if (q.length < 2) {
    return Response.json({ error: "Query must have at least 2 characters" }, { status: 400 });
  }
  if (q.length > 100) {
    return Response.json({ error: "Query too long" }, { status: 400 });
  }
  return Response.json(await searchAllStores(q));
}
