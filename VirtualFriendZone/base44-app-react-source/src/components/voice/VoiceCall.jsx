import React, { useState, useEffect, useRef } from "react";
import { api } from "@/api/wpClient";
import { motion, AnimatePresence } from "framer-motion";
import { Mic, MicOff, PhoneOff } from "lucide-react";
import AvatarDisplay from "../avatar/AvatarDisplay";
import CallMessages from "./CallMessages";
import CallChatInput from "./CallChatInput";
import { playBase64, stopAudio, unlockAudio } from "@/lib/audioPlayer";

const themeColors = {
  purple: "from-purple-500 to-violet-600",
  blue: "from-blue-500 to-cyan-600",
  pink: "from-pink-500 to-rose-600",
  green: "from-emerald-500 to-teal-600",
  orange: "from-orange-500 to-amber-600",
};

// Play audio from base64 using the shared, gesture-unlocked player.
async function speakElevenLabs(text, onEnd, gender, voicePreset, invoker) {
  try {
    const res = await invoker("textToSpeech", { text, voice_preset: voicePreset, gender });
    const { audio_base64, mime_type } = res.data;
    return await playBase64(audio_base64, mime_type, onEnd);
  } catch (e) {
    console.error("TTS error:", e);
    onEnd && onEnd();
    return null;
  }
}

export default function VoiceCall({ profile, onClose, onUpdateProfile }) {
  const [status, setStatus] = useState("idle"); // idle | listening | thinking | speaking
  const [micError, setMicError] = useState("");
  const [callDuration, setCallDuration] = useState(0);
  const [messages, setMessages] = useState(() => (profile.chat_history || []).slice(-20));
  const [liveText, setLiveText] = useState("");

  const recognitionRef = useRef(null);
  const timerRef = useRef(null);
  const profileRef = useRef(profile);
  const onUpdateRef = useRef(onUpdateProfile);
  const historyRef = useRef([...(profile.chat_history || [])]);
  const finalRef = useRef("");
  const interimRef = useRef("");
  const finalizedRef = useRef(0);

  profileRef.current = profile;
  onUpdateRef.current = onUpdateProfile;

  const gradient = themeColors[profile.color_theme] || themeColors.purple;
  const invoke = (fn, payload) => api.functions.invoke(fn, payload);

  // Call duration timer
  useEffect(() => {
    timerRef.current = setInterval(() => setCallDuration((d) => d + 1), 1000);
    return () => clearInterval(timerRef.current);
  }, []);

  const formatDuration = (s) =>
    `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

  function abortRecognition() {
    const r = recognitionRef.current;
    recognitionRef.current = null;
    if (r) {
      r.onresult = null;
      r.onend = null;
      r.onerror = null;
      r.onstart = null;
      try { r.abort(); } catch { /* ignore */ }
    }
    finalRef.current = "";
    interimRef.current = "";
    finalizedRef.current = 0;
    setLiveText("");
  }

  function startListening() {
    if (recognitionRef.current) return;
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setMicError("Voice input isn't supported in this browser. You can type instead.");
      return;
    }
    setMicError("");
    finalRef.current = "";
    interimRef.current = "";
    finalizedRef.current = 0;
    setLiveText("");

    const recognition = new SpeechRecognition();
    recognition.lang = "en-US";
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => setStatus("listening");

    // Accumulate the transcript while the user talks; nothing is sent until they stop.
    recognition.onresult = (event) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const chunk = result[0]?.transcript || "";
        if (result.isFinal) {
          if (i >= finalizedRef.current) {
            finalRef.current += chunk;
            finalizedRef.current = i + 1;
          }
        } else {
          interim += chunk;
        }
      }
      interimRef.current = interim;
      setLiveText((finalRef.current + interim).trim());
    };

    recognition.onerror = (event) => {
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        setMicError("Microphone is blocked. Allow mic access or type instead.");
      }
    };

    // Fires when the user presses the mic again to stop (or the engine ends).
    recognition.onend = () => {
      recognitionRef.current = null;
      const text = (finalRef.current + interimRef.current).trim();
      finalRef.current = "";
      interimRef.current = "";
      finalizedRef.current = 0;
      setLiveText("");
      setStatus("idle");
      if (text) handleAIReply(text);
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      recognitionRef.current = null;
      setStatus("idle");
    }
  }

  function stopAndSend() {
    const r = recognitionRef.current;
    if (!r) return;
    try { r.stop(); } catch { /* ignore */ }
  }

  async function handleAIReply(userText) {
    abortRecognition();
    const p = profileRef.current;
    setStatus("thinking");
    setMicError("");

    const userMsg = { role: "user", message: userText, timestamp: new Date().toISOString() };
    setMessages((prev) => [...prev, userMsg]);

    let reply = "";
    let newMood = p.mood;
    try {
      const { data } = await api.functions.invoke("friendVoiceReply", {
        profileId: p.id,
        message: userText,
      });
      reply = data.reply;
      newMood = data.mood || p.mood;
    } catch (e) {
      console.error(e);
      setStatus("idle");
      return;
    }

    const aiMsg = { role: "assistant", message: reply, timestamp: new Date().toISOString() };
    setMessages((prev) => [...prev, aiMsg]);
    setStatus("speaking");

    const finalHistory = [...historyRef.current, userMsg, aiMsg];
    historyRef.current = finalHistory;
    await api.entities.AvatarProfile.update(p.id, { chat_history: finalHistory, mood: newMood });
    onUpdateRef.current?.({ ...p, chat_history: finalHistory, mood: newMood });

    await speakElevenLabs(
      reply,
      () => setStatus("idle"),
      p.gender,
      p.voice_preference,
      invoke
    );
  }

  function handleEnd() {
    abortRecognition();
    stopAudio();
    clearInterval(timerRef.current);
    onClose();
  }

  function toggleMic() {
    unlockAudio();
    if (recognitionRef.current) {
      stopAndSend();
    } else if (status === "idle") {
      setMicError("");
      startListening();
    }
  }

  function handleTextSend(text) {
    if (status === "thinking") return;
    stopAudio();
    handleAIReply(text);
  }

  // Greet and start the call
  useEffect(() => {
    let cancelled = false;
    api.functions.invoke("friendVoiceReply", { profileId: profile.id, greeting: true })
      .then(async ({ data }) => {
        const greeting = data.reply;
        if (cancelled) return;
        setMessages((prev) => [
          ...prev,
          { role: "assistant", message: greeting, timestamp: new Date().toISOString() },
        ]);
        setStatus("speaking");
        await speakElevenLabs(
          greeting,
          () => { if (!cancelled) setStatus("idle"); },
          profile.gender,
          profile.voice_preference,
          invoke
        );
      })
      .catch((e) => {
        console.error(e);
        if (!cancelled) setStatus("idle");
      });

    return () => {
      cancelled = true;
      abortRecognition();
      stopAudio();
    };
  }, []);

  const statusLabel = {
    idle: "Tap mic to speak, tap again to send",
    listening: "Listening... tap mic when you're done",
    thinking: "Thinking...",
    speaking: `${profile.friend_name} is speaking...`,
  }[status];

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      onPointerDown={unlockAudio}
      className={`fixed inset-0 z-50 flex flex-col items-center bg-gradient-to-br ${gradient}`}
      style={{
        paddingTop: "calc(var(--safe-top, 0px) + 1.5rem)",
        paddingBottom: "calc(var(--safe-bottom, 0px) + 1.25rem)",
      }}
    >
      {/* Top info */}
      <div className="flex flex-col items-center gap-1 text-white/80 text-sm shrink-0">
        <span className="text-white font-semibold text-lg">Voice Call</span>
        <span>{formatDuration(callDuration)}</span>
      </div>

      {/* Avatar + status */}
      <div className="flex flex-col items-center gap-3 shrink-0 px-6 pt-4">
        <div className="relative">
          <AnimatePresence>
            {(status === "speaking" || status === "listening") && (
              <motion.div
                key="ring"
                className="absolute inset-0 rounded-full border-4 border-white/40"
                initial={{ scale: 1, opacity: 0.7 }}
                animate={{ scale: 1.5, opacity: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 1.2, repeat: Infinity }}
              />
            )}
          </AnimatePresence>
          <AvatarDisplay profile={profile} size="lg" />
        </div>

        <div className="text-center">
          <h2 className="text-white text-xl font-bold">{profile.friend_name}</h2>
          <p className="text-white/70 text-sm mt-0.5">{statusLabel}</p>
        </div>
      </div>

      {/* Conversation history */}
      <div className="flex-1 min-h-0 w-full flex justify-center px-6 pt-2">
        <CallMessages messages={messages} friendName={profile.friend_name} status={status} liveText={liveText} />
      </div>

      {/* Mic error */}
      <AnimatePresence>
        {micError && (
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="text-white text-xs bg-red-500/40 rounded-full px-3 py-1 mb-2 mx-6 text-center shrink-0"
          >
            {micError}
          </motion.p>
        )}
      </AnimatePresence>

      {/* Controls */}
      <div className="shrink-0 w-full flex flex-col items-center gap-3 px-6">
        <CallChatInput onSend={handleTextSend} disabled={status === "thinking"} />

        <div className="flex items-center gap-8">
          <div className="flex flex-col items-center gap-1.5">
            <button
              onClick={toggleMic}
              disabled={status === "thinking" || status === "speaking"}
              className={`w-16 h-16 rounded-full flex items-center justify-center transition-all shadow-lg ${
                status === "listening"
                  ? "bg-white text-purple-600 shadow-white/40 scale-110 ring-4 ring-white/50"
                  : status === "thinking" || status === "speaking"
                  ? "bg-white/10 text-white/30 cursor-not-allowed"
                  : "bg-white/25 text-white hover:bg-white/40 active:scale-95"
              }`}
            >
              {status === "listening" ? <Mic className="w-7 h-7" /> : <MicOff className="w-7 h-7" />}
            </button>
            <span className="text-white/70 text-xs font-medium">
              {status === "listening" ? "Tap to stop" : "Tap to speak"}
            </span>
          </div>

          <div className="flex flex-col items-center gap-1.5">
            <button
              onClick={handleEnd}
              className="w-16 h-16 rounded-full bg-red-500 flex items-center justify-center shadow-lg shadow-red-500/40 hover:bg-red-600 active:scale-95 transition-all"
            >
              <PhoneOff className="w-7 h-7 text-white" />
            </button>
            <span className="text-white/70 text-xs font-medium">End Call</span>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
