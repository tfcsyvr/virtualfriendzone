import React from "react";
import { motion } from "framer-motion";

const themeColors = {
  purple: "from-purple-500 to-violet-600",
  blue: "from-blue-500 to-cyan-600",
  pink: "from-pink-500 to-rose-600",
  green: "from-emerald-500 to-teal-600",
  orange: "from-orange-500 to-amber-600",
};

const moodEmojis = {
  happy: "😊",
  excited: "🤩",
  thoughtful: "🤔",
  relaxed: "😌",
  energetic: "⚡",
};

export default function AvatarDisplay({ profile, size = "lg" }) {
  const sizeClasses = {
    sm: "w-16 h-16",
    md: "w-24 h-24",
    lg: "w-40 h-40",
    xl: "w-56 h-56",
  };

  const gradient = themeColors[profile?.color_theme] || themeColors.purple;

  return (
    <motion.div
      className="relative inline-block"
      whileHover={{ scale: 1.05 }}
      transition={{ type: "spring", stiffness: 300 }}
    >
      <div className={`${sizeClasses[size]} rounded-full bg-gradient-to-br ${gradient} p-[3px] shadow-xl`}>
        <div className="w-full h-full rounded-full overflow-hidden bg-white">
          {profile?.avatar_url ? (
            <img
              src={profile.avatar_url}
              alt={profile.friend_name}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className={`w-full h-full bg-gradient-to-br ${gradient} opacity-20 flex items-center justify-center`}>
              <span className="text-4xl">🤖</span>
            </div>
          )}
        </div>
      </div>
      {profile?.mood && (
        <motion.div
          className="absolute -bottom-1 -right-1 w-8 h-8 bg-white rounded-full shadow-lg flex items-center justify-center text-lg"
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ delay: 0.3, type: "spring" }}
        >
          {moodEmojis[profile.mood] || "😊"}
        </motion.div>
      )}
    </motion.div>
  );
}
