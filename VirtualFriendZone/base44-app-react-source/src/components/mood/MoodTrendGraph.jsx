import React from "react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine
} from "recharts";
import { format, parseISO } from "date-fns";

const MOOD_LABELS = { 1: "Awful", 2: "Bad", 3: "Okay", 4: "Good", 5: "Great" };
const MOOD_EMOJIS = { 1: "😞", 2: "😕", 3: "😐", 4: "😊", 5: "🤩" };
const FRIEND_MOOD_SCORES = { awful: 1, bad: 2, okay: 3, relaxed: 3, thoughtful: 3, happy: 4, good: 4, energetic: 5, excited: 5, great: 5 };

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  const d = payload[0]?.payload;
  return (
    <div className="bg-white rounded-xl shadow-lg border border-purple-100 p-3 text-sm max-w-[200px]">
      <p className="font-semibold text-gray-700 mb-1">{label}</p>
      <p className="text-purple-600">{MOOD_EMOJIS[d.user_mood_score]} You: {MOOD_LABELS[d.user_mood_score]}</p>
      {d.friend_mood_score && (
        <p className="text-pink-500">🤖 {d.friend_name}: {d.friend_mood}</p>
      )}
      {d.note && <p className="text-gray-500 mt-1 text-xs italic">"{d.note}"</p>}
    </div>
  );
};

export default function MoodTrendGraph({ logs, profile }) {
  if (!logs || logs.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-10 text-center text-gray-400">
        <span className="text-4xl mb-3">📈</span>
        <p className="text-sm">No mood data yet.<br />Log your first mood above!</p>
      </div>
    );
  }

  const data = [...logs]
    .sort((a, b) => a.log_date.localeCompare(b.log_date))
    .slice(-30)
    .map((log) => ({
      date: format(parseISO(log.log_date), "MMM d"),
      user_mood_score: log.user_mood_score,
      friend_mood_score: FRIEND_MOOD_SCORES[log.friend_mood] || null,
      friend_mood: log.friend_mood,
      friend_name: profile.friend_name,
      note: log.note,
    }));

  const avg = (data.reduce((s, d) => s + d.user_mood_score, 0) / data.length).toFixed(1);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-gray-800">Mood Trend</h3>
        <div className="text-xs text-gray-500 bg-purple-50 px-3 py-1 rounded-full">
          Avg: {MOOD_EMOJIS[Math.round(avg)]} {avg}/5
        </div>
      </div>

      <div className="flex gap-4 text-xs text-gray-500 mb-1">
        <span className="flex items-center gap-1"><span className="w-3 h-1 bg-purple-400 rounded inline-block" /> You</span>
        <span className="flex items-center gap-1"><span className="w-3 h-1 bg-pink-400 rounded inline-block" /> {profile.friend_name}</span>
      </div>

      <ResponsiveContainer width="100%" height={180}>
        <LineChart data={data} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#f0e8ff" />
          <XAxis dataKey="date" tick={{ fontSize: 10, fill: "#9ca3af" }} tickLine={false} axisLine={false} />
          <YAxis domain={[1, 5]} ticks={[1, 2, 3, 4, 5]} tick={{ fontSize: 10, fill: "#9ca3af" }} tickLine={false} axisLine={false} />
          <Tooltip content={<CustomTooltip />} />
          <ReferenceLine y={3} stroke="#e9d5ff" strokeDasharray="4 4" />
          <Line
            type="monotone"
            dataKey="user_mood_score"
            stroke="#a855f7"
            strokeWidth={2.5}
            dot={{ fill: "#a855f7", r: 4, strokeWidth: 0 }}
            activeDot={{ r: 6, fill: "#7c3aed" }}
          />
          <Line
            type="monotone"
            dataKey="friend_mood_score"
            stroke="#f472b6"
            strokeWidth={2}
            strokeDasharray="5 3"
            dot={{ fill: "#f472b6", r: 3, strokeWidth: 0 }}
            activeDot={{ r: 5, fill: "#ec4899" }}
          />
        </LineChart>
      </ResponsiveContainer>

      <div className="grid grid-cols-3 gap-3 text-center pt-1">
        {[
          { label: "Days Logged", value: logs.length },
          { label: "Best Mood", value: MOOD_EMOJIS[Math.max(...data.map((d) => d.user_mood_score))] },
          { label: "Latest", value: MOOD_EMOJIS[data[data.length - 1]?.user_mood_score] + " " + MOOD_LABELS[data[data.length - 1]?.user_mood_score] },
        ].map((stat) => (
          <div key={stat.label} className="bg-purple-50 rounded-xl py-3 px-2">
            <p className="text-base font-bold text-purple-700">{stat.value}</p>
            <p className="text-xs text-gray-500 mt-0.5">{stat.label}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
