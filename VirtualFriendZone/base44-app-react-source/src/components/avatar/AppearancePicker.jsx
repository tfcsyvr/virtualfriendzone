import React from "react";

const hairColors = [
  { value: "black", label: "Black", hex: "#1a1a1a" },
  { value: "dark_brown", label: "Dark Brown", hex: "#3b1f0e" },
  { value: "brown", label: "Brown", hex: "#7b4c2a" },
  { value: "auburn", label: "Auburn", hex: "#a0522d" },
  { value: "blonde", label: "Blonde", hex: "#e8c97a" },
  { value: "platinum", label: "Platinum", hex: "#f0e6c8" },
  { value: "red", label: "Red", hex: "#c0392b" },
  { value: "gray", label: "Gray", hex: "#9e9e9e" },
  { value: "white", label: "White", hex: "#f5f5f5" },
  { value: "blue", label: "Blue", hex: "#3b82f6" },
  { value: "pink", label: "Pink", hex: "#ec4899" },
  { value: "purple", label: "Purple", hex: "#8b5cf6" },
];

const eyeColors = [
  { value: "brown", label: "Brown", hex: "#6b3e26" },
  { value: "dark_brown", label: "Dark Brown", hex: "#3b1f0e" },
  { value: "hazel", label: "Hazel", hex: "#8b7355" },
  { value: "green", label: "Green", hex: "#4a7c59" },
  { value: "blue", label: "Blue", hex: "#4a90d9" },
  { value: "gray", label: "Gray", hex: "#7f8c8d" },
  { value: "amber", label: "Amber", hex: "#d4a017" },
  { value: "violet", label: "Violet", hex: "#7c3aed" },
];

const skinTones = [
  { value: "very_light", label: "Very Light", hex: "#fde8d8" },
  { value: "light", label: "Light", hex: "#f5cba7" },
  { value: "light_medium", label: "Light Medium", hex: "#e8b58a" },
  { value: "medium", label: "Medium", hex: "#d4956a" },
  { value: "medium_tan", label: "Medium Tan", hex: "#c07850" },
  { value: "tan", label: "Tan", hex: "#a0622a" },
  { value: "dark", label: "Dark", hex: "#7a4520" },
  { value: "very_dark", label: "Very Dark", hex: "#4a2010" },
];

const hairStyles = [
  { value: "short", label: "Short", emoji: "💇" },
  { value: "medium", label: "Medium", emoji: "👱" },
  { value: "long", label: "Long", emoji: "👩‍🦱" },
  { value: "curly", label: "Curly", emoji: "🧑‍🦱" },
  { value: "wavy", label: "Wavy", emoji: "👩‍🦳" },
  { value: "bun", label: "Bun", emoji: "🙆" },
  { value: "braids", label: "Braids", emoji: "👩‍🦲" },
  { value: "buzz_cut", label: "Buzz Cut", emoji: "👨‍🦲" },
];

function ColorSwatch({ color, selected, onSelect }) {
  return (
    <button
      onClick={() => onSelect(color.value)}
      title={color.label}
      className={`w-9 h-9 rounded-full border-2 transition-all ${
        selected === color.value
          ? "border-purple-500 scale-110 ring-2 ring-purple-300 ring-offset-1"
          : "border-gray-200 hover:scale-105"
      }`}
      style={{ backgroundColor: color.hex }}
    />
  );
}

export default function AppearancePicker({ appearance, onChange }) {
  const app = appearance || {};

  const update = (key, val) => onChange({ ...app, [key]: val });

  return (
    <div className="space-y-6">
      {/* Skin Tone */}
      <div>
        <p className="text-sm font-semibold text-gray-700 mb-2">🌿 Skin Tone</p>
        <div className="flex flex-wrap gap-2">
          {skinTones.map((s) => (
            <ColorSwatch key={s.value} color={s} selected={app.skin_tone} onSelect={(v) => update("skin_tone", v)} />
          ))}
        </div>
        {app.skin_tone && (
          <p className="text-xs text-gray-400 mt-1">{skinTones.find(s => s.value === app.skin_tone)?.label}</p>
        )}
      </div>

      {/* Hair Color */}
      <div>
        <p className="text-sm font-semibold text-gray-700 mb-2">💇 Hair Color</p>
        <div className="flex flex-wrap gap-2">
          {hairColors.map((h) => (
            <ColorSwatch key={h.value} color={h} selected={app.hair_color} onSelect={(v) => update("hair_color", v)} />
          ))}
        </div>
        {app.hair_color && (
          <p className="text-xs text-gray-400 mt-1">{hairColors.find(h => h.value === app.hair_color)?.label}</p>
        )}
      </div>

      {/* Hair Style */}
      <div>
        <p className="text-sm font-semibold text-gray-700 mb-2">✂️ Hair Style</p>
        <div className="grid grid-cols-4 gap-2">
          {hairStyles.map((s) => (
            <button
              key={s.value}
              onClick={() => update("hair_style", s.value)}
              className={`flex flex-col items-center gap-1 p-2 rounded-xl border-2 text-xs transition-all ${
                app.hair_style === s.value
                  ? "border-purple-500 bg-purple-50 text-purple-700"
                  : "border-gray-200 hover:border-purple-200 text-gray-600"
              }`}
            >
              <span className="text-xl">{s.emoji}</span>
              <span>{s.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Eye Color */}
      <div>
        <p className="text-sm font-semibold text-gray-700 mb-2">👁️ Eye Color</p>
        <div className="flex flex-wrap gap-2">
          {eyeColors.map((e) => (
            <ColorSwatch key={e.value} color={e} selected={app.eye_color} onSelect={(v) => update("eye_color", v)} />
          ))}
        </div>
        {app.eye_color && (
          <p className="text-xs text-gray-400 mt-1">{eyeColors.find(e => e.value === app.eye_color)?.label}</p>
        )}
      </div>
    </div>
  );
}
