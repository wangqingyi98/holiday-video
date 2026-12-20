import PendingReceipt from "./pending";
import { db, verifyPayment, type Preview } from "../../lib/payments";
export const dynamic = "force-dynamic";

export default async function Receipt({searchParams}: {searchParams: Promise<{checkout_id?: string}>}) {
  const {checkout_id} = await searchParams;
  const preview = typeof checkout_id === "string" ? db().prepare("SELECT * FROM previews WHERE checkout=?").get(checkout_id) as Preview | undefined : undefined;
  const paid = preview && await verifyPayment(preview).catch(() => false);
  return <main><section className="sample"><p className="eyebrow">Wonderpost · Test checkout</p>
    <h1>{paid ? "Payment confirmed" : "Payment unconfirmed"}</h1>
    {paid ? <><h2>Santa’s message for {preview.name}</h2><p>{preview.message}</p><p>US$4.99 · One-time test payment</p><p>You can close this page. Your video and certificate will go to the configured test inbox when ready.</p></> :
      preview ? <PendingReceipt/> : <p>No matching test checkout was found.</p>}
    <a className="secondary" href="/">Back to Wonderpost</a></section></main>;
}

