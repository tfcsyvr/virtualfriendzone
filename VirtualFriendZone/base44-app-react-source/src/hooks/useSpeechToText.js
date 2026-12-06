import { useEffect, useRef, useState } from "react";

// Lightweight speech-to-text (dictation) wrapper around the Web Speech API.
// Push once to start listening, push again to stop. Emits { final, interim } text.
export default function useSpeechToText({ onResult, lang = "en-US" } = {}) {
  const [listening, setListening] = useState(false);
  const recRef = useRef(null);
  const finalRef = useRef("");
  const onResultRef = useRef(onResult);
  const supported =
    typeof window !== "undefined" &&
    !!(window.SpeechRecognition || window.webkitSpeechRecognition);

  useEffect(() => {
    onResultRef.current = onResult;
  }, [onResult]);

  useEffect(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return;

    const rec = new SR();
    rec.lang = lang;
    rec.continuous = true;
    rec.interimResults = true;

    rec.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const chunk = e.results[i][0].transcript;
        if (e.results[i].isFinal) finalRef.current += chunk;
        else interim += chunk;
      }
      onResultRef.current?.({ final: finalRef.current, interim });
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);

    recRef.current = rec;
    return () => {
      try {
        rec.stop();
      } catch {
        /* already stopped */
      }
      recRef.current = null;
    };
  }, [lang]);

  const start = () => {
    if (!recRef.current) return;
    finalRef.current = "";
    try {
      recRef.current.start();
      setListening(true);
    } catch {
      /* already started */
    }
  };

  const stop = () => {
    try {
      recRef.current?.stop();
    } catch {
      /* ignore */
    }
    setListening(false);
  };

  const toggle = () => (listening ? stop() : start());

  return { listening, supported, toggle, stop };
}
