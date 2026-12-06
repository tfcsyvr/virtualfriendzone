import { useState, useEffect } from "react";
import { api } from "@/api/wpClient";

/**
 * Returns { plan, isPlus, isPro, isPaid, loading }
 * plan: "free" | "plus" | "pro"
 *
 * The plan is resolved server-side (Stripe, plus admin / bypass rules from the
 * plugin settings) and delivered with the signed-in user, so no browser-side
 * allow-list of emails exists any more.
 */
export function useSubscription() {
  const [plan, setPlan] = useState("free");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.auth
      .me()
      .then((user) => setPlan(user?.plan === "pro" || user?.plan === "plus" ? user.plan : "free"))
      .catch(() => setPlan("free"))
      .finally(() => setLoading(false));
  }, []);

  return {
    plan,
    isPlus: plan === "plus" || plan === "pro",
    isPro: plan === "pro",
    isPaid: plan !== "free",
    loading,
  };
}
