import React, { useState, useEffect } from "react";
import { api } from "@/api/wpClient";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Zap, Sparkles, Star, CreditCard, ExternalLink, Loader2, AlertCircle } from "lucide-react";
import { Link } from "react-router-dom";

const PLAN_META = {
  plus: { label: "Plus", icon: <Zap className="w-4 h-4" />, color: "bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300" },
  pro: { label: "Pro", icon: <Sparkles className="w-4 h-4" />, color: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300" },
  free: { label: "Free", icon: <Star className="w-4 h-4" />, color: "bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300" },
};

function detectPlan(nickname) {
  if (!nickname) return "free";
  const n = nickname.toLowerCase();
  if (n.includes("pro")) return "pro";
  if (n.includes("plus")) return "plus";
  return "free";
}

export default function SubscriptionPanel() {
  const [subInfo, setSubInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [portalLoading, setPortalLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchSubscription();
  }, []);

  const fetchSubscription = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.functions.invoke("createPortalSession", {});
      setSubInfo(res.data);
    } catch (err) {
      // 404 = no Stripe customer, 402 = backend functions not available (free plan)
      const status = err?.response?.status;
      if (status === 404 || status === 402 || err?.message?.includes("No Stripe")) {
        setSubInfo({ status: "none", plan: null, url: null });
      } else {
        setError(err.message);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleManage = () => {
    if (!subInfo?.url) return;
    // Stripe's portal must open as a top-level page.
    if (window.self !== window.top) {
      const tab = window.open(subInfo.url, "_blank");
      if (tab) tab.opener = null;
      return;
    }
    window.location.assign(subInfo.url);
  };

  const planKey = detectPlan(subInfo?.plan);
  const meta = PLAN_META[planKey];
  const isActive = subInfo?.status === "active";
  const renewDate = subInfo?.current_period_end
    ? new Date(subInfo.current_period_end * 1000).toLocaleDateString("en-CA", { year: "numeric", month: "long", day: "numeric" })
    : null;

  return (
    <div className="bg-white dark:bg-gray-800 rounded-3xl overflow-hidden shadow-sm border border-gray-100 dark:border-gray-700">
      <div className="px-6 py-4 border-b border-gray-100 dark:border-gray-700">
        <h2 className="font-semibold text-gray-900 dark:text-white">Subscription</h2>
        <p className="text-xs text-gray-400 mt-0.5">Manage your plan and billing</p>
      </div>

      <div className="p-6 space-y-4">
        {loading ? (
          <div className="flex items-center justify-center py-6">
            <Loader2 className="w-5 h-5 animate-spin text-purple-500" />
          </div>
        ) : error ? (
          <div className="flex items-start gap-2 text-sm text-red-500">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <p>{error}</p>
          </div>
        ) : (
          <>
            {/* Current plan badge */}
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-500 dark:text-gray-400">Current Plan</span>
              <span className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full ${meta.color}`}>
                {meta.icon}
                {meta.label}
              </span>
            </div>

            {/* Status + renewal */}
            {isActive && renewDate && (
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-500 dark:text-gray-400">Renews</span>
                <span className="text-gray-700 dark:text-gray-300 font-medium">{renewDate}</span>
              </div>
            )}

            {!isActive && (
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Upgrade to unlock unlimited Virtual friends, advanced customisation, and more.
              </p>
            )}

            {/* Actions */}
            <div className="space-y-2 pt-1">
              {isActive ? (
                <Button
                  onClick={handleManage}
                  disabled={portalLoading}
                  variant="outline"
                  className="w-full gap-2 rounded-xl h-11 border-purple-200 dark:border-purple-700 text-purple-700 dark:text-purple-300 hover:bg-purple-50 dark:hover:bg-purple-900/20"
                >
                  <CreditCard className="w-4 h-4" />
                  {portalLoading ? "Opening portal…" : "Manage Billing"}
                  <ExternalLink className="w-3.5 h-3.5 ml-auto opacity-50" />
                </Button>
              ) : (
                <Link to="/pricing">
                  <Button className="w-full gap-2 rounded-xl h-11 bg-purple-600 hover:bg-purple-700">
                    <Sparkles className="w-4 h-4" />
                    Upgrade Plan
                  </Button>
                </Link>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
