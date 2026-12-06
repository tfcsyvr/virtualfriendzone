import React from "react";
import { motion } from "framer-motion";
import { Check } from "lucide-react";

const personalities = [
  { value: "cheerful", label: "Cheerful", emoji: "☀️", desc: "Always positive and upbeat" },
  { value: "calm", label: "Calm", emoji: "🌊", desc: "Peaceful and soothing presence" },
  { value: "witty", label: "Witty", emoji: "🎭", desc: "Quick humor and clever remarks" },
  { value: "adventurous", label: "Adventurous", emoji: "🚀", desc: "Bold and loves exploring ideas" },
  { value: "wise", label: "Wise", emoji: "🦉", desc: "Thoughtful and insightful" },
  { value: "playful", label: "Playful", emoji: "🎮", desc: "Fun-loving and lighthearted" },
];

export default function PersonalityPicker({ selected = [], onToggle }) {
  const selectedArr = Array.isArray(selected) ? selected : selected ? [selected] : [];

  return (
    <div className="space-y-3">
      <p className="text-center text-sm text-gray-500">Pick one or more — they'll blend together.</p>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {personalities.map((p) => {
          const isSelected = selectedArr.includes(p.value);
          return (
            <motion.button
              key={p.value}
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => onToggle(p.value)}
              className={`relative p-4 rounded-2xl border-2 text-left transition-all ${
                isSelected
                  ? "border-purple-500 bg-purple-50 shadow-md"
                  : "border-gray-200 bg-white hover:border-gray-300"
              }`}
            >
              {isSelected && (
                <span className="absolute top-2 right-2 w-5 h-5 rounded-full bg-purple-600 text-white flex items-center justify-center">
                  <Check className="w-3 h-3" />
                </span>
              )}
              <span className="text-2xl">{p.emoji}</span>
              <p className="font-semibold mt-2 text-gray-900">{p.label}</p>
              <p className="text-xs text-gray-500 mt-1">{p.desc}</p>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
