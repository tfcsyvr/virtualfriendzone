import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Crown, X, Sparkles, Check } from "lucide-react";
import { Button } from "@/components/ui/button";

const PRICE = "$4.99/month";

const PERKS = [
  "Unlimited Virtual friends",
  "Priority avatar generation",
  "Advanced personality customization",
  "Exclusive avatar styles",
];

export default function UpgradeModal({ open, onClose }) {
  const handleUpgrade = () => {
    // Placeholder — wire up real payment (e.g. Stripe) when ready
    alert("Upgrade flow coming soon! For now, contact support to upgrade your plan.");
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm px-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="bg-white rounded-3xl w-full max-w-sm p-7 shadow-2xl relative"
            initial={{ y: 60, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 60, opacity: 0 }}
            onClick={e => e.stopPropagation()}
          >
            <button
              onClick={onClose}
              className="absolute top-4 right-4 p-1 text-gray-300 hover:text-gray-500 no-min-h"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Icon */}
            <div className="w-16 h-16 bg-gradient-to-br from-yellow-400 to-orange-400 rounded-2xl flex items-center justify-center mx-auto mb-5 shadow-lg">
              <Crown className="w-8 h-8 text-white" />
            </div>

            <h2 className="text-xl font-bold text-gray-900 text-center">Upgrade to Premium</h2>
            <p className="text-gray-500 text-sm text-center mt-1 mb-5">
              You've reached the free plan limit of <strong>1 Virtual friend</strong>. Unlock unlimited friends and more!
            </p>

            {/* Perks */}
            <ul className="space-y-2 mb-6">
              {PERKS.map(perk => (
                <li key={perk} className="flex items-center gap-2 text-sm text-gray-700">
                  <span className="w-5 h-5 rounded-full bg-purple-100 flex items-center justify-center shrink-0">
                    <Check className="w-3 h-3 text-purple-600" />
                  </span>
                  {perk}
                </li>
              ))}
            </ul>

            {/* Price + CTA */}
            <div className="text-center mb-4">
              <span className="text-3xl font-bold text-gray-900">{PRICE}</span>
            </div>
            <Button
              onClick={handleUpgrade}
              className="w-full bg-gradient-to-r from-purple-600 to-violet-600 hover:from-purple-700 hover:to-violet-700 text-white rounded-2xl py-3 font-semibold gap-2"
            >
              <Sparkles className="w-4 h-4" /> Upgrade Now
            </Button>
            <p className="text-center text-xs text-gray-400 mt-3">Cancel anytime. No hidden fees.</p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
