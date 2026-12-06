import React from "react";
import { motion } from "framer-motion";

const styles = [
  { value: "anime", label: "Anime", emoji: "🎌", color: "from-pink-400 to-purple-500" },
  { value: "realistic", label: "Realistic", emoji: "📸", color: "from-gray-400 to-slate-600" },
  { value: "cartoon", label: "Cartoon", emoji: "🎨", color: "from-yellow-400 to-orange-500" },
  { value: "pixel_art", label: "Pixel Art", emoji: "👾", color: "from-green-400 to-emerald-600" },
  { value: "watercolor", label: "Watercolor", emoji: "🖌️", color: "from-blue-300 to-indigo-500" },
  { value: "cyberpunk", label: "Cyberpunk", emoji: "🤖", color: "from-cyan-400 to-violet-600" },
];

export default function StylePicker({ selected, onSelect }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
      {styles.map((s) => (
        <motion.button
          key={s.value}
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.97 }}
          onClick={() => onSelect(s.value)}
          className={`relative overflow-hidden p-4 rounded-2xl border-2 text-left transition-all ${
            selected === s.value
              ? "border-purple-500 shadow-md ring-2 ring-purple-200"
              : "border-gray-200 hover:border-gray-300"
          }`}
        >
          <div className={`absolute inset-0 bg-gradient-to-br ${s.color} opacity-10`} />
          <span className="relative text-2xl">{s.emoji}</span>
          <p className="relative font-semibold mt-2 text-gray-900">{s.label}</p>
        </motion.button>
      ))}
    </div>
  );
}
