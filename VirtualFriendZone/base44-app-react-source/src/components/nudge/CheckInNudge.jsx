import React, { useEffect } from "react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { MessageCircle, X, Heart } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { differenceInHours, parseISO } from "date-fns";

/**
 * Returns profiles that haven't been chatted with or mood-logged in >24h.
 * Pass allProfiles + allMoodLogs (keyed by profile_id) from the parent.
 */
export function getInactiveProfiles(profiles, moodLogs) {
  const now = new Date();
  return profiles.filter((profile) => {
    // Check last chat message
    const history = profile.chat_history || [];
    const lastMsg = history.length > 0 ? history[history.length - 1] : null;
    const lastChatHours = lastMsg
      ? differenceInHours(now, parseISO(lastMsg.timestamp))
      : Infinity;

    // Check last mood log for this profile
    const profileLogs = moodLogs.filter((l) => l.profile_id === profile.id);
    const lastLog = profileLogs.sort((a, b) => b.log_date.localeCompare(a.log_date))[0];
    const lastLogHours = lastLog
      ? differenceInHours(now, parseISO(lastLog.log_date + "T00:00:00"))
      : Infinity;

    return lastChatHours > 24 && lastLogHours > 24;
  });
}

export default function CheckInNudge({ profile, onDismiss }) {
  useEffect(() => {
    const timer = setTimeout(onDismiss, 20000);
    return () => clearTimeout(timer);
  }, [onDismiss]);

  if (!profile) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, x: 40 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, y: -40 }}
        className="fixed top-16 right-3 z-50 w-64 rounded-2xl bg-gradient-to-br from-violet-500 to-purple-600 text-white shadow-xl shadow-purple-300/40 overflow-hidden"
      >
        <div className="flex items-center gap-2 p-3">
          <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center shrink-0">
            {profile.avatar_url ? (
              <img src={profile.avatar_url} alt="" className="w-full h-full object-cover rounded-full" />
            ) : (
              <Heart className="w-4 h-4" />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-xs leading-tight">
              {profile.friend_name} misses you! 💜
            </p>
            <p className="text-white/80 text-xs mt-0.5 leading-tight truncate">
              No chat or log in 24h
            </p>
          </div>
          <button
            onClick={onDismiss}
            className="p-1 rounded-full hover:bg-white/20 transition-colors shrink-0 no-min-h"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
        <Link
          to={createPageUrl("FriendProfile") + `?id=${profile.id}`}
          className="flex items-center justify-center gap-1.5 bg-white/15 hover:bg-white/25 transition-colors py-2 text-xs font-medium border-t border-white/20"
        >
          <MessageCircle className="w-3.5 h-3.5" />
          Say hi
        </Link>
      </motion.div>
    </AnimatePresence>
  );
}
