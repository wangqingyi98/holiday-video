import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

export type Preview = { id: string; name: string; message: string; checkout: string | null; url: string | null; order_id: string | null };
let database: DatabaseSync;
export function db() {
  if (!database) {
    const dir = join(process.cwd(), ".wonderpost");
    mkdirSync(dir, { recursive: true });
    database = new DatabaseSync(join(dir, "test.sqlite"));
    database.exec("CREATE TABLE IF NOT EXISTS previews (id TEXT PRIMARY KEY, name TEXT NOT NULL, message TEXT NOT NULL, checkout TEXT UNIQUE, url TEXT, order_id TEXT UNIQUE)");
  }
  return database;
}

export async function creem(path: string, body?: object) {
  const key = process.env.CREEM_API_KEY;
  if (!key?.startsWith("creem_test_") || !process.env.CREEM_PRODUCT_ID) throw new Error("Missing test configuration");
  const response = await fetch("https://test-api.creem.io/v1/" + path, {
    method: body ? "POST" : "GET", cache: "no-store",
    headers: { "x-api-key": key, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(20000)
  });
  if (!response.ok) throw new Error("Creem request failed: " + response.status);
  return response.json();
}

export async function verifyPayment(preview: Preview) {
  if (preview.order_id) return true;
  if (!preview.checkout) return false;
  const checkout = await creem("checkouts?checkout_id=" + encodeURIComponent(preview.checkout));
  const order = checkout.order;
  if (checkout.id !== preview.checkout || checkout.mode !== "test" || checkout.status !== "completed" ||
      checkout.request_id !== preview.id || checkout.metadata?.preview_id !== preview.id ||
      (checkout.product?.id ?? checkout.product) !== process.env.CREEM_PRODUCT_ID ||
      order?.status !== "paid" || order.amount !== 499 || order.currency !== "USD" || !order.id) return false;
  db().prepare("UPDATE previews SET order_id = ? WHERE id = ? AND checkout = ?").run(order.id, preview.id, preview.checkout);
  return true;
}
