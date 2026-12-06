import React, { useState } from "react";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { Plus, X } from "lucide-react";
import { Input } from "@/components/ui/input";

const HUMOR_STYLES = [
  { value: "witty", label: "Witty", emoji: "🎭" },
  { value: "dry", label: "Dry", emoji: "🌵" },
  { value: "slapstick", label: "Slapstick", emoji: "🤡" },
  { value: "sarcastic", label: "Sarcastic", emoji: "😏" },
  { value: "wholesome", label: "Wholesome", emoji: "🌻" },
  { value: "dark", label: "Dark", emoji: "🖤" },
];

const QUIRK_SUGGESTIONS = [
  "Always quotes movies", "Obsessed with coffee", "Refers to themselves in third person",
  "Uses lots of emojis", "Loves conspiracy theories", "Always references weather",
  "Makes everything a competition", "Randomly bursts into song", "Collects fun facts",
  "Always late but worth it",
];

// directness: 0=diplomatic, 50=balanced, 100=blunt
// expressiveness: 0=stoic, 50=balanced, 100=effusive

export default function TraitsPicker({ traits, onChange }) {
  const [quirkInput, setQuirkInput] = useState("");

  const update = (key, val) => onChange({ ...traits, [key]: val });

  const toggleHumor = (val) => {
    const current = traits.humor_styles || [];
    const updated = current.includes(val)
      ? current.filter((h) => h !== val)
      : [...current, val];
    update("humor_styles", updated);
  };

  const addQuirk = (q) => {
    const text = q || quirkInput.trim();
    if (!text) return;
    const current = traits.quirks || [];
    if (current.includes(text) || current.length >= 6) return;
    update("quirks", [...current, text]);
    setQuirkInput("");
  };

  const removeQuirk = (q) => {
    update("quirks", (traits.quirks || []).filter((x) => x !== q));
  };

  const directness = traits.directness ?? 50;
  const expressiveness = traits.expressiveness ?? 50;

  const directnessLabel =
    directness < 30 ? "Diplomatic 🕊️" : directness > 70 ? "Blunt 🗡️" : "Balanced ⚖️";
  const expressivenessLabel =
    expressiveness < 30 ? "Stoic 🗿" : expressiveness > 70 ? "Effusive 🌊" : "Reserved 🤐";

  return (
    <div className="space-y-7">
      {/* Humor Style */}
      <div>
        <p className="font-semibold text-gray-800 mb-1">Humor Style <span className="text-gray-400 font-normal text-sm">(pick any)</span></p>
        <div className="flex flex-wrap gap-2 mt-2">
          {HUMOR_STYLES.map((h) => {
            const selected = (traits.humor_styles || []).includes(h.value);
            return (
              <button
                key={h.value}
                onClick={() => toggleHumor(h.value)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-full border-2 text-sm font-medium transition-all ${
                  selected
                    ? "border-purple-500 bg-purple-50 text-purple-700"
                    : "border-gray-200 text-gray-600 hover:border-gray-300"
                }`}
              >
                <span>{h.emoji}</span> {h.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Communication Directness */}
      <div>
        <div className="flex justify-between items-center mb-3">
          <p className="font-semibold text-gray-800">Communication Style</p>
          <span className="text-sm font-medium text-purple-600">{directnessLabel}</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs text-gray-400 w-20 text-right">Diplomatic</span>
          <Slider
            value={[directness]}
            onValueChange={([val]) => update("directness", val)}
            min={0} max={100} step={1}
            className="flex-1"
          />
          <span className="text-xs text-gray-400 w-12">Blunt</span>
        </div>
      </div>

      {/* Emotional Expressiveness */}
      <div>
        <div className="flex justify-between items-center mb-3">
          <p className="font-semibold text-gray-800">Emotional Expressiveness</p>
          <span className="text-sm font-medium text-purple-600">{expressivenessLabel}</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs text-gray-400 w-20 text-right">Stoic</span>
          <Slider
            value={[expressiveness]}
            onValueChange={([val]) => update("expressiveness", val)}
            min={0} max={100} step={1}
            className="flex-1"
          />
          <span className="text-xs text-gray-400 w-12">Effusive</span>
        </div>
      </div>

      {/* Quirks */}
      <div>
        <p className="font-semibold text-gray-800 mb-1">Quirks & Habits <span className="text-gray-400 font-normal text-sm">(up to 6)</span></p>
        <p className="text-xs text-gray-400 mb-3">Things your friend will frequently reference or do.</p>

        {/* Active quirks */}
        {(traits.quirks || []).length > 0 && (
          <div className="flex flex-wrap gap-2 mb-3">
            {(traits.quirks || []).map((q) => (
              <Badge key={q} className="bg-violet-100 text-violet-700 border-0 gap-1 pr-1.5 py-1">
                {q}
                <button onClick={() => removeQuirk(q)} className="ml-1 hover:text-red-500">
                  <X className="w-3 h-3" />
                </button>
              </Badge>
            ))}
          </div>
        )}

        {/* Custom input */}
        {(traits.quirks || []).length < 6 && (
          <div className="flex gap-2 mb-3">
            <Input
              value={quirkInput}
              onChange={(e) => setQuirkInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addQuirk()}
              placeholder="Type a custom quirk..."
              className="rounded-xl bg-gray-50 border-gray-200 text-sm text-gray-900"
            />
            <button
              onClick={() => addQuirk()}
              disabled={!quirkInput.trim()}
              className="p-2 rounded-xl bg-purple-600 text-white disabled:opacity-40 hover:bg-purple-700 transition-colors"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Suggestions */}
        {(traits.quirks || []).length < 6 && (
          <div className="flex flex-wrap gap-2">
            {QUIRK_SUGGESTIONS.filter((q) => !(traits.quirks || []).includes(q)).slice(0, 6).map((q) => (
              <button
                key={q}
                onClick={() => addQuirk(q)}
                className="px-3 py-1 rounded-full border border-dashed border-gray-300 text-xs text-gray-500 hover:border-purple-400 hover:text-purple-600 transition-colors"
              >
                + {q}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
