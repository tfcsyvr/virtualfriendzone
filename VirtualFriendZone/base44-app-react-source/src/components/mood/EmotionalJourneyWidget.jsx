import React, { useMemo } from "react";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from "recharts";
import { format, parseISO, subDays } from "date-fns";
import { TrendingUp, TrendingDown, Minus, Heart } from "lucide-react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";

const MOOD_LABELS = { 1: "Awful", 2: "Bad", 3: "Okay", 4: "Good", 5: "Great" };
const MOOD_EMOJIS = { 1: "😞", 2: "😕", 3: "😐", 4: "😊", 5: "🤩" };
const MOOD_COLORS = {
  1: "#f43f5e",
  2: "#fb923c",
  3: "#facc15",
  4: "#4ade80",
  5: "#a855f7",
};

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  const d = payload[0]?.payload;
  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg border border-purple-100 dark:border-purple-900 p-3 text-sm">
      <p className="font-semibold text-gray-600 dark:text-gray-300 text-xs mb-1">{label}</p>
      <p className="text-purple-600 dark:text-purple-400 font-medium">
        {MOOD_EMOJIS[Math.round(d.avg)]} {MOOD_LABELS[Math.round(d.avg)]}
      </p>
      {d.count > 1 && (
        <p className="text-gray-400 text-xs mt-0.5">{d.count} logs · avg {d.avg.toFixed(1)}/5</p>
      )}
    </div>
  );
};

export default function EmotionalJourneyWidget({ logs }) {
  const { chartData, overallAvg, trend, streak, totalLogs } = useMemo(() => {
    if (!logs || logs.length === 0) return {};

    // Group logs by date, average scores per day
    const byDate = {};
    logs.forEach((log) => {
      if (!log.log_date || !log.user_mood_score) return;
      if (!byDate[log.log_date]) byDate[log.log_date] = [];
      byDate[log.log_date].push(log.user_mood_score);
    });

    const sorted = Object.entries(byDate)
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-30)
      .map(([date, scores]) => ({
        date: format(parseISO(date), "MMM d"),
        avg: scores.reduce((s, v) => s + v, 0) / scores.length,
        count: scores.length,
        rawDate: date,
      }));

    if (sorted.length === 0) return {};

    const overallAvg = sorted.reduce((s, d) => s + d.avg, 0) / sorted.length;

    // Trend: compare last 7 days avg vs previous 7
    const last7 = sorted.slice(-7);
    const prev7 = sorted.slice(-14, -7);
    const last7Avg = last7.reduce((s, d) => s + d.avg, 0) / (last7.length || 1);
    const prev7Avg = prev7.reduce((s, d) => s + d.avg, 0) / (prev7.length || 1);
    const trend = prev7.length === 0 ? "neutral" : last7Avg > prev7Avg + 0.2 ? "up" : last7Avg < prev7Avg - 0.2 ? "down" : "neutral";

    // Streak: consecutive days logged up to today
    let streak = 0;
    const today = new Date();
    for (let i = 0; i < 60; i++) {
      const day = format(subDays(today, i), "yyyy-MM-dd");
      if (byDate[day]) streak++;
      else if (i > 0) break;
    }

    return { chartData: sorted, overallAvg, trend, streak, totalLogs: logs.length };
  }, [logs]);

  if (!chartData || chartData.length < 2) return null;

  const latestScore = chartData[chartData.length - 1]?.avg;
  const latestColor = MOOD_COLORS[Math.round(latestScore)] || "#a855f7";

  const TrendIcon = trend === "up" ? TrendingUp : trend === "down" ? TrendingDown : Minus;
  const trendColor = trend === "up" ? "text-green-500" : trend === "down" ? "text-rose-500" : "text-gray-400";
  const trendLabel = trend === "up" ? "Improving" : trend === "down" ? "Dipping" : "Stable";

  return (
    <div className="bg-white dark:bg-gray-800/60 rounded-3xl shadow-sm border border-gray-100 dark:border-gray-700 p-6 mb-10">
      {/* Header */}
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-purple-100 dark:bg-purple-900/40 flex items-center justify-center">
            <Heart className="w-4 h-4 text-purple-600 dark:text-purple-400" />
          </div>
          <div>
            <h2 className="font-bold text-gray-900 dark:text-white text-sm leading-tight">Your Emotional Journey</h2>
            <p className="text-xs text-gray-400 dark:text-gray-500">Last 30 days · all companions</p>
          </div>
        </div>
        <Link
          to={createPageUrl("Dashboard")}
          className="text-xs text-purple-600 dark:text-purple-400 font-medium hover:underline"
        >
          Full log →
        </Link>
      </div>

      {/* Stat pills */}
      <div className="flex gap-2 flex-wrap mb-5">
        <div className="flex items-center gap-1.5 bg-purple-50 dark:bg-purple-900/20 rounded-full px-3 py-1.5">
          <span className="text-base">{MOOD_EMOJIS[Math.round(overallAvg)]}</span>
          <span className="text-xs font-semibold text-purple-700 dark:text-purple-300">
            {overallAvg.toFixed(1)}/5 avg
          </span>
        </div>
        <div className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 ${
          trend === "up" ? "bg-green-50 dark:bg-green-900/20" : trend === "down" ? "bg-rose-50 dark:bg-rose-900/20" : "bg-gray-100 dark:bg-gray-700/40"
        }`}>
          <TrendIcon className={`w-3.5 h-3.5 ${trendColor}`} />
          <span className={`text-xs font-semibold ${trendColor}`}>{trendLabel}</span>
        </div>
        {streak > 1 && (
          <div className="flex items-center gap-1.5 bg-amber-50 dark:bg-amber-900/20 rounded-full px-3 py-1.5">
            <span className="text-sm">🔥</span>
            <span className="text-xs font-semibold text-amber-700 dark:text-amber-300">{streak}-day streak</span>
          </div>
        )}
        <div className="flex items-center gap-1.5 bg-gray-100 dark:bg-gray-700/40 rounded-full px-3 py-1.5">
          <span className="text-xs font-semibold text-gray-500 dark:text-gray-400">{totalLogs} logs total</span>
        </div>
      </div>

      {/* Chart */}
      <ResponsiveContainer width="100%" height={140}>
        <AreaChart data={chartData} margin={{ top: 4, right: 4, left: -28, bottom: 0 }}>
          <defs>
            <linearGradient id="emotionGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#a855f7" stopOpacity={0.25} />
              <stop offset="95%" stopColor="#a855f7" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#f3e8ff" vertical={false} />
          <XAxis
            dataKey="date"
            tick={{ fontSize: 9, fill: "#9ca3af" }}
            tickLine={false}
            axisLine={false}
            interval="preserveStartEnd"
          />
          <YAxis
            domain={[1, 5]}
            ticks={[1, 2, 3, 4, 5]}
            tick={{ fontSize: 9, fill: "#9ca3af" }}
            tickLine={false}
            axisLine={false}
            tickFormatter={(v) => MOOD_EMOJIS[v]}
          />
          <Tooltip content={<CustomTooltip />} />
          <Area
            type="monotone"
            dataKey="avg"
            stroke="#a855f7"
            strokeWidth={2.5}
            fill="url(#emotionGradient)"
            dot={{ fill: latestColor, r: 3.5, strokeWidth: 0 }}
            activeDot={{ r: 5, fill: "#7c3aed", strokeWidth: 0 }}
          />
        </AreaChart>
      </ResponsiveContainer>

      {/* Latest feeling footer */}
      <div className="mt-4 pt-4 border-t border-gray-100 dark:border-gray-700 flex items-center justify-between">
        <p className="text-xs text-gray-400 dark:text-gray-500">Most recent feeling</p>
        <span className="text-sm font-semibold text-gray-700 dark:text-gray-200">
          {MOOD_EMOJIS[Math.round(latestScore)]} {MOOD_LABELS[Math.round(latestScore)]}
        </span>
      </div>
    </div>
  );
}
