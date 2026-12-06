import React, { useState } from "react";
import { api } from "@/api/wpClient";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import { format } from "date-fns";

const MOODS = [
  { value: "awful", score: 1, emoji: "😞", label: "Awful" },
  { value: "bad", score: 2, emoji: "😕", label: "Bad" },
  { value: "okay", score: 3, emoji: "😐", label: "Okay" },
  { value: "good", score: 4, emoji: "😊", label: "Good" },
  { value: "great", score: 5, emoji: "🤩", label: "Great" },
];

export default function MoodLogger({ profileId, friendMood, existingLog, onSaved }) {
  const [selected, setSelected] = useState(existingLog?.user_mood || null);
  const [note, setNote] = useState(existingLog?.note || "");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(!!existingLog);

  const handleSave = async () => {
    if (!selected) return;
    setSaving(true);
    const today = format(new Date(), "yyyy-MM-dd");
    const moodObj = MOODS.find((m) => m.value === selected);
    const data = {
      profile_id: profileId,
      user_mood: selected,
      user_mood_score: moodObj.score,
      friend_mood: friendMood || "happy",
      note: note.trim(),
      log_date: today,
    };
    if (existingLog?.id) {
      await api.entities.MoodLog.update(existingLog.id, data);
    } else {
      await api.entities.MoodLog.create(data);
    }
    setSaving(false);
    setSaved(true);
    onSaved();
  };

  return (
    <div className="bg-gradient-to-br from-purple-50 to-pink-50 rounded-2xl p-5 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-gray-800">How are you feeling today?</h3>
        {saved && <span className="text-xs text-green-600 font-medium">✓ Logged</span>}
      </div>

      <div className="flex justify-between gap-1">
        {MOODS.map((mood) => (
          <button
            key={mood.value}
            onClick={() => { setSelected(mood.value); setSaved(false); }}
            className={`flex-1 flex flex-col items-center gap-1 py-3 rounded-xl transition-all border-2 ${
              selected === mood.value
                ? "border-purple-400 bg-purple-100 scale-105 shadow-md"
                : "border-transparent bg-white/70 hover:bg-white hover:border-purple-200"
            }`}
          >
            <span className="text-2xl">{mood.emoji}</span>
            <span className="text-xs font-medium text-gray-600">{mood.label}</span>
          </button>
        ))}
      </div>

      <textarea
        value={note}
        onChange={(e) => { setNote(e.target.value); setSaved(false); }}
        placeholder="Add a note about today... (optional)"
        rows={2}
        className="w-full text-sm rounded-xl border border-purple-200 bg-white/80 px-3 py-2 resize-none focus:outline-none focus:ring-2 focus:ring-purple-300 text-gray-700 placeholder:text-gray-400"
      />

      <Button
        onClick={handleSave}
        disabled={!selected || saving}
        className="w-full bg-gradient-to-r from-purple-500 to-pink-500 hover:opacity-90 rounded-xl"
      >
        {saving ? <><Loader2 className="w-4 h-4 animate-spin" /> Saving...</> : saved ? "Update Mood" : "Log My Mood"}
      </Button>
    </div>
  );
}
