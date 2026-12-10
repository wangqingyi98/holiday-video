"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function PendingReceipt() {
  const router = useRouter();
  useEffect(() => {
    const timer = window.setInterval(() => router.refresh(), 4000);
    const timeout = window.setTimeout(() => window.clearInterval(timer), 60000);
    return () => {
      window.clearInterval(timer);
      window.clearTimeout(timeout);
    };
  }, [router]);
  return <p role="status">Checking your test payment for up to a minute. You can also refresh this page.</p>;
}
