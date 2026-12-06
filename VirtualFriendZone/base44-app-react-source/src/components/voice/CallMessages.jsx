import React, { useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { Loader2 } from "lucide-react";

export default function CallMessages({ messages, friendName, status, liveText }) {
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, status, liveText]);

  return (
    <div className="w-full max-w-sm h-full overflow-y-auto chat-selectable space-y-2 py-2">
      {messages.length === 0 && (
        <p className="text-white/50 text-sm text-center mt-6">
          Your conversation will appear here.
        </p>
      )}

      {messages.map((m, i) => (
        <motion.div
          key={i}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
        >
          <div
            className={`max-w-[82%] rounded-2xl px-3.5 py-2 text-sm ${
              m.role === "user"
                ? "bg-white text-purple-700 rounded-br-sm"
                : "bg-white/20 text-white backdrop-blur-sm rounded-bl-sm"
            }`}
          >
            {m.role !== "user" && (
              <p className="text-[10px] font-semibold text-white/60 mb-0.5">{friendName}</p>
            )}
            <p className="whitespace-pre-wrap">{m.message}</p>
          </div>
        </motion.div>
      ))}

      {liveText && (
        <div className="flex justify-end">
          <div className="max-w-[82%] rounded-2xl rounded-br-sm px-3.5 py-2 text-sm bg-white/70 text-purple-700 italic">
            {liveText}
          </div>
        </div>
      )}

      {status === "thinking" && (
        <div className="flex justify-start">
          <div className="bg-white/20 backdrop-blur-sm rounded-2xl rounded-bl-sm px-3.5 py-2 flex items-center gap-2 text-white text-sm">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span>{friendName} is thinking...</span>
          </div>
        </div>
      )}

      <div ref={endRef} />
    </div>
  );
}
