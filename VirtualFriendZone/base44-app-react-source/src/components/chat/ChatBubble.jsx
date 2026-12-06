import React, { useState } from "react";
import { motion } from "framer-motion";
import { Globe, Loader2, X, Lock } from "lucide-react";
import { Link } from "react-router-dom";
import { api } from "@/api/wpClient";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

const LANGUAGES = [
  "Spanish",
  "French",
  "German",
  "Italian",
  "Portuguese",
  "Chinese (Simplified)",
  "Japanese",
  "Korean",
  "Arabic",
  "Hindi",
  "Russian",
  "Vietnamese",
  "Tagalog",
];

export default function ChatBubble({ message, isUser, canTranslate }) {
  const [open, setOpen] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [translation, setTranslation] = useState(null); // { language, text }
  const [error, setError] = useState("");

  const translate = async (language) => {
    setOpen(false);
    setError("");
    setTranslating(true);
    try {
      const { data } = await api.functions.invoke("friendTranslateMessage", {
        text: message,
        language,
      });
      setTranslation({ language, text: String(data.translation).trim() });
    } catch {
      setError("Couldn't translate. Tap to try again.");
    } finally {
      setTranslating(false);
    }
  };

  const bubble = (
    <div
      className={`chat-selectable max-w-[80%] px-4 py-3 rounded-2xl text-sm leading-relaxed ${
        isUser
          ? "bg-purple-600 text-white rounded-br-md"
          : "bg-gray-100 text-gray-800 rounded-bl-md cursor-pointer"
      }`}
    >
      {message}

      {!isUser && !translation && !translating && !error && (
        <div className="mt-1.5 flex items-center gap-1 text-[11px] text-gray-400">
          {canTranslate ? (
            <>
              <Globe className="w-3 h-3" /> Tap to translate
            </>
          ) : (
            <>
              <Lock className="w-3 h-3" /> Translate · Pro
            </>
          )}
        </div>
      )}

      {translating && (
        <div className="mt-1.5 flex items-center gap-1 text-[11px] text-gray-400">
          <Loader2 className="w-3 h-3 animate-spin" /> Translating…
        </div>
      )}

      {error && !translating && (
        <p className="mt-1.5 text-[11px] text-red-500">{error}</p>
      )}

      {translation && (
        <div className="mt-2 pt-2 border-t border-gray-200">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] uppercase tracking-wide text-gray-400 font-medium">
              {translation.language}
            </span>
            <button
              onClick={(e) => {
                e.stopPropagation();
                setTranslation(null);
                setError("");
              }}
              className="text-gray-400 hover:text-gray-600 no-min-h p-0.5"
              aria-label="Remove translation"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
          <p className="italic text-gray-600 mt-0.5">{translation.text}</p>
        </div>
      )}
    </div>
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`flex ${isUser ? "justify-end" : "justify-start"} mb-3`}
    >
      {isUser ? (
        bubble
      ) : (
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>{bubble}</PopoverTrigger>
          <PopoverContent
            align="start"
            className={canTranslate ? "w-48 p-1 max-h-64 overflow-y-auto" : "w-56 p-3"}
          >
            {canTranslate ? (
              <>
                <p className="px-2 py-1.5 text-[11px] font-medium text-gray-400 uppercase tracking-wide">
                  Translate to
                </p>
                {LANGUAGES.map((lang) => (
                  <button
                    key={lang}
                    onClick={() => translate(lang)}
                    className="no-min-h w-full text-left px-2 py-2 text-sm rounded-md text-gray-700 hover:bg-purple-50 hover:text-purple-700"
                  >
                    {lang}
                  </button>
                ))}
              </>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-gray-800">
                  <Lock className="w-4 h-4 text-purple-500" /> Pro feature
                </div>
                <p className="text-xs text-gray-500">
                  Translating messages is available on the Pro plan.
                </p>
                <Link to="/pricing" className="block">
                  <button className="no-min-h w-full rounded-md bg-purple-600 text-white text-sm py-2 font-medium hover:bg-purple-700">
                    Upgrade to Pro
                  </button>
                </Link>
              </div>
            )}
          </PopoverContent>
        </Popover>
      )}
    </motion.div>
  );
}
