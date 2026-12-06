import React, { useState, useEffect } from "react";
import { api } from "@/api/wpClient";
import { motion, AnimatePresence } from "framer-motion";
import { Sparkles, RefreshCw, MapPin, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";

export const AVATAR_POSES = [
  { emoji: "🧍", label: "Standing" },
  { emoji: "🚶", label: "Walking" },
  { emoji: "🧘", label: "Relaxing" },
  { emoji: "💃", label: "Dancing" },
  { emoji: "🤸", label: "Active" },
  { emoji: "🛋️", label: "Chilling" },
];

const POSE_INTERVAL_MS = 60 * 60 * 1000; // 1 hour

function getPoseForProfile(profileId) {
  const key = `vfz_pose_${profileId}`;
  try {
    const stored = JSON.parse(localStorage.getItem(key) || "{}");
    const now = Date.now();
    if (stored.timestamp && now - stored.timestamp < POSE_INTERVAL_MS) {
      return { index: stored.index, changed: false };
    }
    const next = Math.floor(Math.random() * AVATAR_POSES.length);
    localStorage.setItem(key, JSON.stringify({ index: next, timestamp: now }));
    return { index: next, changed: true };
  } catch {
    return { index: 0, changed: false };
  }
}

function timeAgo(isoString) {
  const diff = Date.now() - new Date(isoString).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export default function FriendLifeFeed({ profile, currentPoseIndex }) {
  const [feed, setFeed] = useState([]);
  const [generating, setGenerating] = useState(false);

  const generateScenario = async () => {
    setGenerating(true);
    try {
      const { data } = await api.functions.invoke("friendLifeUpdate", { profileId: profile.id });
      const newEntry = {
        id: Date.now(),
        text: data.text,
        location: data.location,
        timestamp: new Date().toISOString(),
      };
      setFeed((prev) => [newEntry, ...prev].slice(0, 10));
    } catch (e) {
      // Leave the feed as-is if the AI service is unavailable (e.g. key not configured yet).
    } finally {
      setGenerating(false);
    }
  };

  // Auto-generate first scenario on mount
  useEffect(() => {
    if (feed.length === 0) generateScenario();
  }, []);

  return (
    <div className="px-6 py-5 border-t">
      {/* Section Header */}
      <div className="flex items-center justify-between mb-4">
        <span className="font-semibold text-gray-800 flex items-center gap-2">
          📅 Timeline
        </span>
        <Button
          size="sm"
          variant="ghost"
          onClick={generateScenario}
          disabled={generating}
          className="gap-1.5 text-xs text-purple-600 hover:bg-purple-50"
        >
          {generating ? (
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Sparkles className="w-3.5 h-3.5" />
          )}
          New Update
        </Button>
      </div>

      {/* Timeline Feed */}
      <div className="space-y-3">
        {generating && feed.length === 0 && (
          <div className="flex items-center justify-center py-8 text-gray-400 text-sm gap-2">
            <RefreshCw className="w-4 h-4 animate-spin" />
            Generating scenario...
          </div>
        )}

        <AnimatePresence initial={false}>
          {feed.map((item, i) => (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, y: -12, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.35 }}
              className={`relative flex gap-3 ${i === 0 ? "bg-purple-50/70 border border-purple-100 rounded-2xl p-3.5" : "pl-2 pt-2"}`}
            >
              {/* Timeline line */}
              {i < feed.length - 1 && (
                <div className="absolute left-[6px] top-[28px] bottom-0 w-px bg-gray-100" />
              )}

              {/* Timeline dot */}
              <div className={`shrink-0 mt-1 w-3 h-3 rounded-full border-2 ${i === 0 ? "bg-purple-500 border-purple-500" : "bg-gray-200 border-gray-300"}`} />

              <div className="flex-1 min-w-0">
                <p className="text-sm text-gray-700 leading-relaxed">{item.text}</p>
                <div className="flex items-center gap-3 mt-1.5">
                  <span className="flex items-center gap-1 text-xs text-gray-400">
                    <MapPin className="w-3 h-3" />
                    {item.location}
                  </span>
                  <span className="flex items-center gap-1 text-xs text-gray-400">
                    <Clock className="w-3 h-3" />
                    {timeAgo(item.timestamp)}
                  </span>
                </div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}

export { getPoseForProfile };
