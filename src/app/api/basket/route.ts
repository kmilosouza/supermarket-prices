import { connection } from "next/server";
import { getBasket } from "@/lib/basket-search";

export async function GET() {
  // Prices are fetched live on each request (getBasket caches them), never prerendered at build time.
  await connection();
  return Response.json(await getBasket());
}
