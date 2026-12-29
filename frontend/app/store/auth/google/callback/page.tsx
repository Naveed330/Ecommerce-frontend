"use client";

import { useEffect, useRef } from "react";

export default function GoogleCallbackPage() {
  const processed = useRef(false);

  useEffect(() => {
    if (processed.current) return;
    processed.current = true;
    const params = new URLSearchParams(window.location.hash.slice(1));
    window.history.replaceState(null, "", window.location.pathname);
    const channelId = params.get("channel");
    const result = params.get("result");
    if (!channelId || !/^[a-f0-9]{32}$/.test(channelId) || !result) {
      return;
    }
    try {
      const message = JSON.parse(result);
      if (message?.type !== "CUSTOMER_AUTH_SUCCESS" && message?.type !== "CUSTOMER_AUTH_ERROR") {
        return;
      }
      const channel = new BroadcastChannel(`customer-google-${channelId}`);
      channel.postMessage(message);
      channel.close();
      window.close();
    } catch {
      return;
    }
  }, []);

  return (
    <main style={{ padding: "3rem 1.5rem", textAlign: "center" }}>
      <h1>Return to checkout</h1>
      <p>You can close this window. If sign-in did not complete, please try again at checkout.</p>
    </main>
  );
}
