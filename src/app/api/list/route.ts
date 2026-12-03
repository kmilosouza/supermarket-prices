import { priceItems } from "@/lib/basket-search";
import { toBasketItems } from "@/lib/list";

/** Prices the user's list in every store: body `{ items: [{ query, size?, qty }] }`. */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Pedido inválido." }, { status: 400 });
  }
  const items = toBasketItems(body);
  if ("error" in items) return Response.json(items, { status: 400 });
  return Response.json(await priceItems(items));
}
