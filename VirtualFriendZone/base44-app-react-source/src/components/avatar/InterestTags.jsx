import React, { useState } from "react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { X, Plus } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

const suggestions = [
  "Music", "Gaming", "Movies", "Books", "Cooking", "Travel",
  "Science", "Art", "Sports", "Technology", "Nature", "Fashion",
  "Photography", "Fitness", "Meditation", "Comedy", "History", "Space",
];

export default function InterestTags({ interests = [], onChange }) {
  const [input, setInput] = useState("");

  const addInterest = (tag) => {
    const trimmed = tag.trim();
    if (trimmed && !interests.includes(trimmed) && interests.length < 8) {
      onChange([...interests, trimmed]);
    }
    setInput("");
  };

  const removeInterest = (tag) => {
    onChange(interests.filter((i) => i !== tag));
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      addInterest(input);
    }
  };

  const availableSuggestions = suggestions.filter((s) => !interests.includes(s));

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <Input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Type an interest and press Enter..."
          className="flex-1"
        />
      </div>

      <AnimatePresence>
        {interests.length > 0 && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            className="flex flex-wrap gap-2"
          >
            {interests.map((tag) => (
              <motion.div
                key={tag}
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
              >
                <Badge
                  variant="secondary"
                  className="pl-3 pr-1 py-1.5 bg-purple-100 text-purple-800 hover:bg-purple-200 cursor-pointer gap-1 text-sm"
                  onClick={() => removeInterest(tag)}
                >
                  {tag}
                  <X className="w-3 h-3 ml-1" />
                </Badge>
              </motion.div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex flex-wrap gap-2">
        {availableSuggestions.slice(0, 10).map((s) => (
          <button
            key={s}
            onClick={() => addInterest(s)}
            className="flex items-center gap-1 px-3 py-1.5 rounded-full border border-dashed border-gray-300 text-sm text-gray-500 hover:border-purple-400 hover:text-purple-600 hover:bg-purple-50 transition-all"
          >
            <Plus className="w-3 h-3" />
            {s}
          </button>
        ))}
      </div>

      <p className="text-xs text-gray-400">{interests.length}/8 interests selected</p>
    </div>
  );
}
