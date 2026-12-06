import React, { useState, useRef, useEffect } from "react";
import { api } from "@/api/wpClient";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Send, Mic } from "lucide-react";
import ChatHistoryPanel from "./ChatHistoryPanel";
import ChatBubble from "./ChatBubble";
import AvatarDisplay from "../avatar/AvatarDisplay";
import useSpeechToText from "@/hooks/useSpeechToText";
import { playBase64, stopAudio, unlockAudio } from "@/lib/audioPlayer";

export default function ChatWindow({ profile, onUpdateProfile, ttsEnabled, historyOpen, setHistoryOpen, isPro }) {
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [typing, setTyping] = useState(false);
  const messagesEndRef = useRef(null);
  const messages = profile?.chat_history || [];

  // Speak with the same ElevenLabs voice used in the avatar section and voice calls.
  const speakText = async (text, voicePreset, gender) => {
    stopAudio();
    try {
      const res = await api.functions.invoke("textToSpeech", { text, voice_preset: voicePreset, gender });
      const { audio_base64, mime_type } = res.data;
      await playBase64(audio_base64, mime_type);
    } catch {
      /* ignore playback errors */
    }
  };

  const prefixRef = useRef("");
  const { listening, supported: micSupported, toggle: toggleMic, stop: stopMic } = useSpeechToText({
    onResult: ({ final, interim }) => {
      setInput(`${prefixRef.current} ${final}${interim}`.replace(/\s+/g, " ").trimStart());
    },
  });

  const handleMic = () => {
    if (!listening) prefixRef.current = input.trim();
    toggleMic();
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Stop audio when chat closes
  useEffect(() => () => stopAudio(), []);

  const sendMessage = async () => {
    if (!input.trim() || sending) return;
    unlockAudio();
    stopMic();
    setSending(true);

    const userMsg = { role: "user", message: input.trim(), timestamp: new Date().toISOString() };
    const updatedHistory = [...messages, userMsg];
    setInput("");

    await api.entities.AvatarProfile.update(profile.id, { chat_history: updatedHistory });
    onUpdateProfile({ ...profile, chat_history: updatedHistory });

    setTyping(true);

    const { data: aiResponse } = await api.functions.invoke("friendChatReply", {
      profileId: profile.id,
    });

    const typingDelay = Math.min(Math.max(aiResponse.reply.length * 40, 600), 3000);
    await new Promise((res) => setTimeout(res, typingDelay));
    setTyping(false);

    const aiMsg = { role: "assistant", message: aiResponse.reply, timestamp: new Date().toISOString() };
    const finalHistory = [...updatedHistory, aiMsg];

    await api.entities.AvatarProfile.update(profile.id, {
      chat_history: finalHistory,
      mood: aiResponse.mood || profile.mood,
    });
    onUpdateProfile({ ...profile, chat_history: finalHistory, mood: aiResponse.mood || profile.mood });

    if (ttsEnabled) {
      speakText(aiResponse.reply, profile.voice_preference, profile.gender);
    }

    setSending(false);
    setTyping(false);
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  };

  return (
    <div className="flex flex-col h-full">
      {historyOpen && (
        <ChatHistoryPanel
          profile={profile}
          onUpdateProfile={onUpdateProfile}
          onClose={() => setHistoryOpen(false)}
        />
      )}
      {/* Header */}
      <div className="flex items-center gap-3 p-4 border-b bg-white/80 backdrop-blur-sm">
        <AvatarDisplay profile={profile} size="sm" />
        <div className="flex-1">
          <h3 className="font-semibold text-gray-900">{profile.friend_name}</h3>
          <p className="text-xs text-green-500 font-medium">● Online</p>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-1 bg-gradient-to-b from-gray-50/50 to-white">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-center py-12">
            <AvatarDisplay profile={profile} size="lg" />
            <p className="text-gray-500 mt-6 text-sm max-w-xs">
              Say hello to <span className="font-semibold text-gray-700">{profile.friend_name}</span>! Start a conversation with your Virtual friend.
            </p>

          </div>
        )}
        {messages.map((msg, i) => (
          <ChatBubble key={i} message={msg.message} isUser={msg.role === "user"} canTranslate={isPro} />
        ))}
        {typing && (
          <div className="flex justify-start mb-3 items-end gap-2">
            <div className="w-7 h-7 rounded-full bg-gray-200 flex items-center justify-center text-xs shrink-0 overflow-hidden">
              {profile.avatar_url ? <img src={profile.avatar_url} alt="" className="w-full h-full object-cover" /> : "🤖"}
            </div>
            <div className="bg-gray-100 px-4 py-3 rounded-2xl rounded-bl-md flex items-center gap-1">
              <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
              <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
              <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="p-4 border-t bg-white">
        <div className="flex gap-2 items-center">
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={listening ? "Listening…" : `Message ${profile.friend_name}...`}
            className="flex-1 rounded-full bg-gray-50 border-gray-200 px-4 text-gray-900 placeholder:text-gray-400"
            disabled={sending}
          />
          {micSupported && (
            <Button
              type="button"
              onClick={handleMic}
              disabled={sending}
              aria-label={listening ? "Stop dictation" : "Dictate message"}
              className={`rounded-full w-10 h-10 p-0 shrink-0 ${
                listening
                  ? "bg-red-500 hover:bg-red-600 text-white animate-pulse"
                  : "bg-gray-100 hover:bg-gray-200 text-gray-600"
              }`}
            >
              <Mic className="w-4 h-4" />
            </Button>
          )}
          <Button
            onClick={sendMessage}
            disabled={!input.trim() || sending}
            className="rounded-full w-10 h-10 p-0 bg-purple-600 hover:bg-purple-700"
          >
            <Send className="w-4 h-4" />
          </Button>
        </div>
        {listening && (
          <p className="text-xs text-red-500 mt-2 text-center">Listening… tap the mic again to stop</p>
        )}
      </div>
    </div>
  );
}
