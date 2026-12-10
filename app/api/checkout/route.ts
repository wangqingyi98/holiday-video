import { creem, db, type Preview } from "../../../lib/payments";
import { makeMessage } from "../../../lib/message";

export async function POST(req: Request) {
  const origin = process.env.APP_ORIGIN;
  if (!origin || (req.headers.get("origin") && req.headers.get("origin") !== origin)) return new Response(null, {status: 403});
  const body = await req.json().catch(() => null);
  const { id, name, praise } = body ?? {};
  if (typeof id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id) ||
      typeof name !== "string" || !name.trim() || name.length > 40 ||
      typeof praise !== "string" || !praise.trim() || praise.length > 180) return new Response(null, {status: 400});
  const message = makeMessage(name.trim(), praise.trim());
  const store = db();
  store.prepare("INSERT OR IGNORE INTO previews (id,name,message) VALUES (?,?,?)").run(id,name.trim(),message);
  const preview = store.prepare("SELECT * FROM previews WHERE id=?").get(id) as Preview;
  if (preview.message !== message) return new Response(null, {status: 409});
  if (preview.url) return Response.json({url: preview.url});
  try {
    const checkout = await creem("checkouts", {product_id: process.env.CREEM_PRODUCT_ID, request_id: id,
      metadata: { preview_id: id }, success_url: origin + "/receipt"});
    if (checkout.mode !== "test" || !checkout.id || !checkout.checkout_url) throw new Error("Invalid test checkout");
    store.prepare("UPDATE previews SET checkout=?, url=? WHERE id=? AND checkout IS NULL").run(checkout.id, checkout.checkout_url, id);
    return Response.json(store.prepare("SELECT url FROM previews WHERE id=?").get(id));
  } catch (error) {
    console.error("Test checkout unavailable", error instanceof Error ? error.message : "");
    return Response.json({error: "Test checkout is unavailable. Please retry."}, {status: 502});
  }
}
