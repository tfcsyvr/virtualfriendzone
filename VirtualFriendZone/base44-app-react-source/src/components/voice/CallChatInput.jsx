import React, { useState } from "react";
import { Send } from "lucide-react";

export default function CallChatInput({ onSend, disabled }) {
  const [text, setText] = useState("");

  const submit = (e) => {
    e.preventDefault();
    const value = text.trim();
    if (!value || disabled) return;
    onSend(value);
    setText("");
  };

  return (
    <form onSubmit={submit} className="flex items-center gap-2 w-full max-w-sm">
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Type a message..."
        disabled={disabled}
        className="chat-selectable flex-1 rounded-full bg-white/20 text-white placeholder-white/50 px-4 py-2.5 text-sm outline-none focus:bg-white/30 backdrop-blur-sm disabled:opacity-50"
      />
      <button
        type="submit"
        disabled={disabled || !text.trim()}
        className="w-10 h-10 shrink-0 rounded-full bg-white text-purple-600 flex items-center justify-center shadow-md disabled:opacity-40 active:scale-95 transition-all"
        aria-label="Send message"
      >
        <Send className="w-4 h-4" />
      </button>
    </form>
  );
}
