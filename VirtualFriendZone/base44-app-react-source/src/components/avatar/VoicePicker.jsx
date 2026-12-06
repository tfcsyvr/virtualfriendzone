import React, { useState, useRef, useEffect } from "react";
import { Volume2, Loader2 } from "lucide-react";
import { api } from "@/api/wpClient";

const VOICE_PRESETS = [
  { id: "female_soft",    label: "Soft & Warm",     name: "Sarah",   emoji: "🌸", genders: ["female"],              keywords: ["samantha", "ava", "allison", "susan", "google us english female", "female"] },
  { id: "female_bright",  label: "Bright & Lively", name: "Laura",   emoji: "✨", genders: ["female"],              keywords: ["zira", "aria", "jenny", "google us english female", "female"] },
  { id: "female_warm",    label: "Warm & Friendly", name: "Jessica", emoji: "💛", genders: ["female"],              keywords: ["victoria", "kathy", "google us english female", "female"] },
  { id: "male_deep",      label: "Deep & Calm",     name: "Adam",    emoji: "🌊", genders: ["male"],                keywords: ["alex", "davis", "google us english male", "male"] },
  { id: "male_friendly",  label: "Friendly",        name: "Callum",  emoji: "😊", genders: ["male"],                keywords: ["mark", "guy", "tony", "google us english male", "male"] },
  { id: "male_energetic", label: "Energetic",       name: "Liam",    emoji: "⚡", genders: ["male"],                keywords: ["fred", "aaron", "google us english male", "male"] },
  { id: "neutral",        label: "Neutral",         name: "River",   emoji: "🎙️", genders: ["female", "male", "non-binary"], keywords: ["google us english", "samantha", "english"] },
];

const GENDER_DEFAULT = { female: "female_soft", male: "male_deep", "non-binary": "neutral" };

function getVoiceForPreset(voices, presetId) {
  const preset = VOICE_PRESETS.find((p) => p.id === presetId);
  // Prefer US English voices so previews don't fall back to a British accent
  const usVoices = voices.filter((v) => /en[-_]US/i.test(v.lang));
  const engVoices = usVoices.length ? usVoices : voices.filter((v) => v.lang.toLowerCase().startsWith("en"));
  if (!preset) return engVoices[0] || voices[0];
  for (const kw of preset.keywords) {
    const v = engVoices.find((v) => v.name.toLowerCase().includes(kw));
    if (v) return v;
  }
  return engVoices[0] || voices[0];
}

export { getVoiceForPreset };

export default function VoicePicker({ selected, onChange, gender }) {
  const [previewing, setPreviewing] = useState(null);
  const audioRef = useRef(null);
  const effectiveSelected = selected || (gender ? GENDER_DEFAULT[gender] : null);

  useEffect(() => () => { if (audioRef.current) audioRef.current.pause(); }, []);

  // Preview the real ElevenLabs voice (same one used in voice calls), not the device voice.
  const preview = async (e, presetId) => {
    e.stopPropagation();
    if (previewing === presetId) return;
    if (audioRef.current) { audioRef.current.pause(); audioRef.current = null; }
    setPreviewing(presetId);
    try {
      const res = await api.functions.invoke("textToSpeech", {
        text: "Hi I'm your virtual friend. How are you today?",
        voice_preset: presetId,
        gender,
      });
      const { audio_base64, mime_type } = res.data;
      const binary = atob(audio_base64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      const blob = new Blob([bytes], { type: mime_type });
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audioRef.current = audio;
      audio.onended = () => { URL.revokeObjectURL(url); audioRef.current = null; setPreviewing(null); };
      audio.onerror = () => { URL.revokeObjectURL(url); audioRef.current = null; setPreviewing(null); };
      await audio.play();
    } catch {
      setPreviewing(null);
    }
  };

  const visiblePresets = gender
    ? VOICE_PRESETS.filter((p) => p.genders.includes(gender) || p.id === "neutral")
    : VOICE_PRESETS;

  return (
    <div className="space-y-3">
      <p className="text-sm text-gray-500">Choose how your friend sounds. Tap 🔊 to preview.</p>
      <div className="grid grid-cols-1 gap-2">
        {visiblePresets.map((preset) => {
          const isRecommended = gender && preset.genders.includes(gender) && preset.id !== "neutral";
          return (
          <div
            key={preset.id}
            onClick={() => onChange(preset.id)}
            className={`flex items-center gap-3 px-4 py-3 rounded-xl border-2 transition-all cursor-pointer ${
              effectiveSelected === preset.id
                ? "border-purple-500 bg-purple-50"
                : "border-gray-200 hover:border-purple-200 bg-white"
            }`}
          >
            <span className="text-2xl">{preset.emoji}</span>
            <div className="flex-1">
              <p className="font-medium text-gray-800 text-sm">{preset.label}</p>
              <p className="text-xs text-gray-400">
                {preset.name}{isRecommended ? " · Recommended" : ""}
              </p>
            </div>
            <button
              onClick={(e) => preview(e, preset.id)}
              disabled={previewing === preset.id}
              className="p-1.5 rounded-full hover:bg-purple-100 text-purple-500 transition-colors no-min-h"
            >
              {previewing === preset.id
                ? <Loader2 className="w-4 h-4 animate-spin" />
                : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        );})}
      </div>
      <p className="text-xs text-gray-400 text-center">Tap 🔊 to hear the actual voice used in calls</p>
    </div>
  );
}
