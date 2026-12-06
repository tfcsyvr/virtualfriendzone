

import React, { useState } from "react";  
import { Send } from "lucide-react";

export default function CallChatInput({ onSend, disabled }) {  
  const \[text, setText\] \= useState("");

  const submit \= (e) \=\> {  
    e.preventDefault();  
    const value \= text.trim();  
    if (\!value \|\| disabled) return;  
    onSend(value);  
    setText("");  
  };

  return (  
    \<form onSubmit\={submit} className\="flex items-center gap-2 w-full max-w-sm"\>  
      \<input  
        value\={text}  
        onChange\={(e) \=\> setText(e.target.value)}  
        placeholder\="Type a message..."  
        disabled\={disabled}  
        className\="chat-selectable flex-1 rounded-full bg-white/20 text-white placeholder-white/50 px-4 py-2.5 text-sm outline-none focus:bg-white/30 backdrop-blur-sm disabled:opacity-50"  
      /\>  
      \<button  
        type\="submit"  
        disabled\={disabled \|\| \!text.trim()}  
        className\="w-10 h-10 shrink-0 rounded-full bg-white text-purple-600 flex items-center justify-center shadow-md disabled:opacity-40 active:scale-95 transition-all"  
        aria\-label\="Send message"  
      \>  
        \<Send className\="w-4 h-4" /\>  
      \</button\>  
    \</form\>  
  );  
}

import React, { useEffect, useRef } from "react";  
import { motion } from "framer-motion";  
import { Loader2 } from "lucide-react";

export default function CallMessages({ messages, friendName, status, liveText }) {  
  const endRef \= useRef(null);

  useEffect(() \=\> {  
    endRef.current?.scrollIntoView({ behavior: "smooth" });  
  }, \[messages.length, status, liveText\]);

  return (  
    \<div className\="w-full max-w-sm h-full overflow-y-auto chat-selectable space-y-2 py-2"\>  
      {messages.length \=== 0 && (  
        \<p className\="text-white/50 text-sm text-center mt-6"\>  
          Your conversation will appear here.  
        \</p\>  
      )}

      {messages.map((m, i) \=\> (  
        \<motion.div  
          key\={i}  
          initial\={{ opacity: 0, y: 6 }}  
          animate\={{ opacity: 1, y: 0 }}  
          className\={\`flex \${m.role \=== "user" ? "justify-end" : "justify-start"}\`}  
        \>  
          \<div  
            className\={\`max-w-\[82%\] rounded-2xl px-3.5 py-2 text-sm \${  
              m.role \=== "user"  
                ? "bg-white text-purple-700 rounded-br-sm"  
                : "bg-white/20 text-white backdrop-blur-sm rounded-bl-sm"  
            }\`}  
          \>  
            {m.role \!== "user" && (  
              \<p className\="text-\[10px\] font-semibold text-white/60 mb-0.5"\>{friendName}\</p\>  
            )}  
            \<p className\="whitespace-pre-wrap"\>{m.message}\</p\>  
          \</div\>  
        \</motion.div\>  
      ))}

      {liveText && (  
        \<div className\="flex justify-end"\>  
          \<div className\="max-w-\[82%\] rounded-2xl rounded-br-sm px-3.5 py-2 text-sm bg-white/70 text-purple-700 italic"\>  
            {liveText}  
          \</div\>  
        \</div\>  
      )}

      {status \=== "thinking" && (  
        \<div className\="flex justify-start"\>  
          \<div className\="bg-white/20 backdrop-blur-sm rounded-2xl rounded-bl-sm px-3.5 py-2 flex items-center gap-2 text-white text-sm"\>  
            \<Loader2 className\="w-3.5 h-3.5 animate-spin" /\>  
            \<span\>{friendName} is thinking...\</span\>  
          \</div\>  
        \</div\>  
      )}

      \<div ref\={endRef} /\>  
    \</div\>  
  );  
}

import React, { useState, useEffect, useRef } from "react";  
import { base44 } from "@/api/base44Client";  
import { motion, AnimatePresence } from "framer-motion";  
import { Mic, MicOff, PhoneOff } from "lucide-react";  
import AvatarDisplay from "../avatar/AvatarDisplay";  
import CallMessages from "./CallMessages";  
import CallChatInput from "./CallChatInput";  
import { playBase64, stopAudio, unlockAudio } from "@/lib/audioPlayer";

const themeColors \= {  
  purple: "from-purple-500 to-violet-600",  
  blue: "from-blue-500 to-cyan-600",  
  pink: "from-pink-500 to-rose-600",  
  green: "from-emerald-500 to-teal-600",  
  orange: "from-orange-500 to-amber-600",  
};

// Play audio from base64 using the shared, gesture-unlocked player.  
async function speakElevenLabs(text, onEnd, gender, voicePreset, invoker) {  
  try {  
    const res \= await invoker("textToSpeech", { text, voice\_preset: voicePreset, gender });  
    const { audio\_base64, mime\_type } \= res.data;  
    return await playBase64(audio\_base64, mime\_type, onEnd);  
  } catch (e) {  
    console.error("TTS error:", e);  
    onEnd && onEnd();  
    return null;  
  }  
}

export default function VoiceCall({ profile, onClose, onUpdateProfile }) {  
  const \[status, setStatus\] \= useState("idle"); // idle \| listening \| thinking \| speaking  
  const \[micError, setMicError\] \= useState("");  
  const \[callDuration, setCallDuration\] \= useState(0);  
  const \[messages, setMessages\] \= useState(() \=\> (profile.chat\_history \|\| \[\]).slice(-20));  
  const \[liveText, setLiveText\] \= useState("");

  const recognitionRef \= useRef(null);  
  const timerRef \= useRef(null);  
  const profileRef \= useRef(profile);  
  const onUpdateRef \= useRef(onUpdateProfile);  
  const historyRef \= useRef(\[...(profile.chat\_history \|\| \[\])\]);  
  const finalRef \= useRef("");  
  const interimRef \= useRef("");  
  const finalizedRef \= useRef(0);

  profileRef.current \= profile;  
  onUpdateRef.current \= onUpdateProfile;

  const gradient \= themeColors\[profile.color\_theme\] \|\| themeColors.purple;  
  const invoke \= (fn, payload) \=\> base44.functions.invoke(fn, payload);

  // Call duration timer  
  useEffect(() \=\> {  
    timerRef.current \= setInterval(() \=\> setCallDuration((d) \=\> d \+ 1), 1000);  
    return () \=\> clearInterval(timerRef.current);  
  }, \[\]);

  const formatDuration \= (s) \=\>  
    \`\${String(Math.floor(s / 60)).padStart(2, "0")}:\${String(s % 60).padStart(2, "0")}\`;

  function abortRecognition() {  
    const r \= recognitionRef.current;  
    recognitionRef.current \= null;  
    if (r) {  
      r.onresult \= null;  
      r.onend \= null;  
      r.onerror \= null;  
      r.onstart \= null;  
      try { r.abort(); } catch { /\* ignore \*/ }  
    }  
    finalRef.current \= "";  
    interimRef.current \= "";  
    finalizedRef.current \= 0;  
    setLiveText("");  
  }

  function startListening() {  
    if (recognitionRef.current) return;  
    const SpeechRecognition \= window.SpeechRecognition \|\| window.webkitSpeechRecognition;  
    if (\!SpeechRecognition) {  
      setMicError("Voice input isn't supported in this browser. You can type instead.");  
      return;  
    }  
    setMicError("");  
    finalRef.current \= "";  
    interimRef.current \= "";  
    finalizedRef.current \= 0;  
    setLiveText("");

    const recognition \= new SpeechRecognition();  
    recognition.lang \= "en-US";  
    recognition.continuous \= true;  
    recognition.interimResults \= true;  
    recognition.maxAlternatives \= 1;

    recognition.onstart \= () \=\> setStatus("listening");

    // Accumulate the transcript while the user talks; nothing is sent until they stop.  
    recognition.onresult \= (event) \=\> {  
      let interim \= "";  
      for (let i \= event.resultIndex; i \< event.results.length; i\++) {  
        const result \= event.results\[i\];  
        const chunk \= result\[0\]?.transcript \|\| "";  
        if (result.isFinal) {  
          if (i \>= finalizedRef.current) {  
            finalRef.current \+= chunk;  
            finalizedRef.current \= i \+ 1;  
          }  
        } else {  
          interim \+= chunk;  
        }  
      }  
      interimRef.current \= interim;  
      setLiveText((finalRef.current \+ interim).trim());  
    };

    recognition.onerror \= (event) \=\> {  
      if (event.error \=== "not-allowed" \|\| event.error \=== "service-not-allowed") {  
        setMicError("Microphone is blocked. Allow mic access or type instead.");  
      }  
    };

    // Fires when the user presses the mic again to stop (or the engine ends).  
    recognition.onend \= () \=\> {  
      recognitionRef.current \= null;  
      const text \= (finalRef.current \+ interimRef.current).trim();  
      finalRef.current \= "";  
      interimRef.current \= "";  
      finalizedRef.current \= 0;  
      setLiveText("");  
      setStatus("idle");  
      if (text) handleAIReply(text);  
    };

    recognitionRef.current \= recognition;  
    try {  
      recognition.start();  
    } catch {  
      recognitionRef.current \= null;  
      setStatus("idle");  
    }  
  }

  function stopAndSend() {  
    const r \= recognitionRef.current;  
    if (\!r) return;  
    try { r.stop(); } catch { /\* ignore \*/ }  
  }

  async function handleAIReply(userText) {  
    abortRecognition();  
    const p \= profileRef.current;  
    setStatus("thinking");  
    setMicError("");

    const userMsg \= { role: "user", message: userText, timestamp: new Date().toISOString() };  
    setMessages((prev) \=\> \[...prev, userMsg\]);

    let reply \= "";  
    let newMood \= p.mood;  
    try {  
      const { data } \= await base44.functions.invoke("friendVoiceReply", {  
        profileId: p.id,  
        message: userText,  
      });  
      reply \= data.reply;  
      newMood \= data.mood \|\| p.mood;  
    } catch (e) {  
      console.error(e);  
      setStatus("idle");  
      return;  
    }

    const aiMsg \= { role: "assistant", message: reply, timestamp: new Date().toISOString() };  
    setMessages((prev) \=\> \[...prev, aiMsg\]);  
    setStatus("speaking");

    const finalHistory \= \[...historyRef.current, userMsg, aiMsg\];  
    historyRef.current \= finalHistory;  
    await base44.entities.AvatarProfile.update(p.id, { chat\_history: finalHistory, mood: newMood });  
    onUpdateRef.current?.({ ...p, chat\_history: finalHistory, mood: newMood });

    await speakElevenLabs(  
      reply,  
      () \=\> setStatus("idle"),  
      p.gender,  
      p.voice\_preference,  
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
    } else if (status \=== "idle") {  
      setMicError("");  
      startListening();  
    }  
  }

  function handleTextSend(text) {  
    if (status \=== "thinking") return;  
    stopAudio();  
    handleAIReply(text);  
  }

  // Greet and start the call  
  useEffect(() \=\> {  
    let cancelled \= false;  
    base44.functions.invoke("friendVoiceReply", { profileId: profile.id, greeting: true })  
      .then(async ({ data }) \=\> {  
        const greeting \= data.reply;  
        if (cancelled) return;  
        setMessages((prev) \=\> \[  
          ...prev,  
          { role: "assistant", message: greeting, timestamp: new Date().toISOString() },  
        \]);  
        setStatus("speaking");  
        await speakElevenLabs(  
          greeting,  
          () \=\> { if (\!cancelled) setStatus("idle"); },  
          profile.gender,  
          profile.voice\_preference,  
          invoke  
        );  
      })  
      .catch((e) \=\> {  
        console.error(e);  
        if (\!cancelled) setStatus("idle");  
      });

    return () \=\> {  
      cancelled \= true;  
      abortRecognition();  
      stopAudio();  
    };  
  }, \[\]);

  const statusLabel \= {  
    idle: "Tap mic to speak, tap again to send",  
    listening: "Listening... tap mic when you're done",  
    thinking: "Thinking...",  
    speaking: \`\${profile.friend\_name} is speaking...\`,  
  }\[status\];

  return (  
    \<motion.div  
      initial\={{ opacity: 0, scale: 0.95 }}  
      animate\={{ opacity: 1, scale: 1 }}  
      exit\={{ opacity: 0, scale: 0.95 }}  
      onPointerDown\={unlockAudio}  
      className\={\`fixed inset-0 z-50 flex flex-col items-center bg-gradient-to-br \${gradient}\`}  
      style\={{  
        paddingTop: "calc(var(--safe-top, 0px) \+ 1.5rem)",  
        paddingBottom: "calc(var(--safe-bottom, 0px) \+ 1.25rem)",  
      }}  
    \>  
      {/\* Top info \*/}  
      \<div className\="flex flex-col items-center gap-1 text-white/80 text-sm shrink-0"\>  
        \<span className\="text-white font-semibold text-lg"\>Voice Call\</span\>  
        \<span\>{formatDuration(callDuration)}\</span\>  
      \</div\>

      {/\* Avatar \+ status \*/}  
      \<div className\="flex flex-col items-center gap-3 shrink-0 px-6 pt-4"\>  
        \<div className\="relative"\>  
          \<AnimatePresence\>  
            {(status \=== "speaking" \|\| status \=== "listening") && (  
              \<motion.div  
                key\="ring"  
                className\="absolute inset-0 rounded-full border-4 border-white/40"  
                initial\={{ scale: 1, opacity: 0.7 }}  
                animate\={{ scale: 1.5, opacity: 0 }}  
                exit\={{ opacity: 0 }}  
                transition\={{ duration: 1.2, repeat: Infinity }}  
              /\>  
            )}  
          \</AnimatePresence\>  
          \<AvatarDisplay profile\={profile} size\="lg" /\>  
        \</div\>

        \<div className\="text-center"\>  
          \<h2 className\="text-white text-xl font-bold"\>{profile.friend\_name}\</h2\>  
          \<p className\="text-white/70 text-sm mt-0.5"\>{statusLabel}\</p\>  
        \</div\>  
      \</div\>

      {/\* Conversation history \*/}  
      \<div className\="flex-1 min-h-0 w-full flex justify-center px-6 pt-2"\>  
        \<CallMessages messages\={messages} friendName\={profile.friend\_name} status\={status} liveText\={liveText} /\>  
      \</div\>

      {/\* Mic error \*/}  
      \<AnimatePresence\>  
        {micError && (  
          \<motion.p  
            initial\={{ opacity: 0 }}  
            animate\={{ opacity: 1 }}  
            exit\={{ opacity: 0 }}  
            className\="text-white text-xs bg-red-500/40 rounded-full px-3 py-1 mb-2 mx-6 text-center shrink-0"  
          \>  
            {micError}  
          \</motion.p\>  
        )}  
      \</AnimatePresence\>

      {/\* Controls \*/}  
      \<div className\="shrink-0 w-full flex flex-col items-center gap-3 px-6"\>  
        \<CallChatInput onSend\={handleTextSend} disabled\={status \=== "thinking"} /\>

        \<div className\="flex items-center gap-8"\>  
          \<div className\="flex flex-col items-center gap-1.5"\>  
            \<button  
              onClick\={toggleMic}  
              disabled\={status \=== "thinking" \|\| status \=== "speaking"}  
              className\={\`w-16 h-16 rounded-full flex items-center justify-center transition-all shadow-lg \${  
                status \=== "listening"  
                  ? "bg-white text-purple-600 shadow-white/40 scale-110 ring-4 ring-white/50"  
                  : status \=== "thinking" \|\| status \=== "speaking"  
                  ? "bg-white/10 text-white/30 cursor-not-allowed"  
                  : "bg-white/25 text-white hover:bg-white/40 active:scale-95"  
              }\`}  
            \>  
              {status \=== "listening" ? \<Mic className\="w-7 h-7" /\> : \<MicOff className\="w-7 h-7" /\>}  
            \</button\>  
            \<span className\="text-white/70 text-xs font-medium"\>  
              {status \=== "listening" ? "Tap to stop" : "Tap to speak"}  
            \</span\>  
          \</div\>

          \<div className\="flex flex-col items-center gap-1.5"\>  
            \<button  
              onClick\={handleEnd}  
              className\="w-16 h-16 rounded-full bg-red-500 flex items-center justify-center shadow-lg shadow-red-500/40 hover:bg-red-600 active:scale-95 transition-all"  
            \>  
              \<PhoneOff className\="w-7 h-7 text-white" /\>  
            \</button\>  
            \<span className\="text-white/70 text-xs font-medium"\>End Call\</span\>  
          \</div\>  
        \</div\>  
      \</div\>  
    \</motion.div\>  
  );  
}

import React from "react";

export default function AuthLayout({ icon: Icon, title, subtitle, footer, children }) {  
  return (  
    \<div className\="min-h-screen flex items-center justify-center bg-background px-4"\>  
      \<div className\="w-full max-w-md"\>  
        \<div className\="text-center mb-10"\>  
          \<div className\="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-primary mb-4"\>  
            \<Icon className\="w-7 h-7 text-primary-foreground" aria\-hidden\="true" /\>  
          \</div\>  
          \<h1 className\="text-3xl font-bold tracking-tight text-foreground"\>{title}\</h1\>  
          {subtitle && \<p className\="text-muted-foreground mt-2"\>{subtitle}\</p\>}  
        \</div\>  
        \<div className\="bg-card rounded-2xl shadow-sm border border-border p-8"\>  
          {children}  
        \</div\>  
        {footer && (  
          \<p className\="text-center text-sm text-muted-foreground mt-6"\>{footer}\</p\>  
        )}  
      \</div\>  
    \</div\>  
  );  
}

import React from "react";

export default function GoogleIcon({ className \= "w-5 h-5" }) {  
  return (  
    \<svg className\={className} viewBox\="0 0 24 24" aria\-hidden\="true"\>  
      \<path d\="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill\="\#4285F4" /\>  
      \<path d\="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill\="\#34A853" /\>  
      \<path d\="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill\="\#FBBC05" /\>  
      \<path d\="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill\="\#EA4335" /\>  
    \</svg\>  
  );  
}

import { Outlet } from 'react-router-dom';  
import { useAuth } from '@/lib/AuthContext';  
import UserNotRegisteredError from '@/components/UserNotRegisteredError';

const DefaultFallback \= () \=\> (  
  \<div className\="fixed inset-0 flex items-center justify-center"\>  
    \<div className\="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin"\>\</div\>  
  \</div\>  
);

export default function ProtectedRoute({ fallback \= \<DefaultFallback /\>, unauthenticatedElement }) {  
  const { isAuthenticated, isLoadingAuth, authError } \= useAuth();

  if (isLoadingAuth) {  
    return fallback;  
  }

  if (authError) {  
    if (authError.type \=== 'user\_not\_registered') {  
      return \<UserNotRegisteredError /\>;  
    }  
    return unauthenticatedElement;  
  }

  if (\!isAuthenticated) {  
    return unauthenticatedElement;  
  }

  return \<Outlet /\>;  
}

import React from 'react';

const UserNotRegisteredError \= () \=\> {  
  return (  
    \<div className\="flex flex-col items-center justify-center min-h-screen bg-gradient-to-b from-white to-slate-50"\>  
      \<div className\="max-w-md w-full p-8 bg-white rounded-lg shadow-lg border border-slate-100"\>  
        \<div className\="text-center"\>  
          \<div className\="inline-flex items-center justify-center w-16 h-16 mb-6 rounded-full bg-orange-100"\>  
            \<svg className\="w-8 h-8 text-orange-600" fill\="none" stroke\="currentColor" viewBox\="0 0 24 24"\>  
              \<path strokeLinecap\="round" strokeLinejoin\="round" strokeWidth\="2" d\="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /\>  
            \</svg\>  
          \</div\>  
          \<h1 className\="text-3xl font-bold text-slate-900 mb-4"\>Access Restricted\</h1\>  
          \<p className\="text-slate-600 mb-8"\>  
            You are not registered to use this application. Please contact the app administrator to request access.  
          \</p\>  
          \<div className\="p-4 bg-slate-50 rounded-md text-sm text-slate-600"\>  
            \<p\>If you believe this is an error, you can:\</p\>  
            \<ul className\="list-disc list-inside mt-2 space-y-1"\>  
              \<li\>Verify you are logged in with the correct account\</li\>  
              \<li\>Contact the app administrator for access\</li\>  
              \<li\>Try logging out and back in again\</li\>  
            \</ul\>  
          \</div\>  
        \</div\>  
      \</div\>  
    \</div\>  
  );  
};

export default UserNotRegisteredError;

import \* as React from "react"

const MOBILE\_BREAKPOINT \= 768

export function useIsMobile() {  
  const \[isMobile, setIsMobile\] \= React.useState(undefined)

  React.useEffect(() \=\> {  
    const mql \= window.matchMedia(\`(max-width: \${MOBILE\_BREAKPOINT \- 1}px)\`)  
    const onChange \= () \=\> {  
      setIsMobile(window.innerWidth \< MOBILE\_BREAKPOINT)  
    }  
    mql.addEventListener("change", onChange)  
    setIsMobile(window.innerWidth \< MOBILE\_BREAKPOINT)  
    return () \=\> mql.removeEventListener("change", onChange);  
  }, \[\])

  return \!\!isMobile  
}

import { useEffect, useRef, useState } from "react";

// Lightweight speech-to-text (dictation) wrapper around the Web Speech API.  
// Push once to start listening, push again to stop. Emits { final, interim } text.  
export default function useSpeechToText({ onResult, lang \= "en-US" } \= {}) {  
  const \[listening, setListening\] \= useState(false);  
  const recRef \= useRef(null);  
  const finalRef \= useRef("");  
  const onResultRef \= useRef(onResult);  
  const supported \=  
    typeof window \!== "undefined" &&  
    \!\!(window.SpeechRecognition \|\| window.webkitSpeechRecognition);

  useEffect(() \=\> {  
    onResultRef.current \= onResult;  
  }, \[onResult\]);

  useEffect(() \=\> {  
    const SR \= window.SpeechRecognition \|\| window.webkitSpeechRecognition;  
    if (\!SR) return;

    const rec \= new SR();  
    rec.lang \= lang;  
    rec.continuous \= true;  
    rec.interimResults \= true;

    rec.onresult \= (e) \=\> {  
      let interim \= "";  
      for (let i \= e.resultIndex; i \< e.results.length; i\++) {  
        const chunk \= e.results\[i\]\[0\].transcript;  
        if (e.results\[i\].isFinal) finalRef.current \+= chunk;  
        else interim \+= chunk;  
      }  
      onResultRef.current?.({ final: finalRef.current, interim });  
    };  
    rec.onerror \= () \=\> setListening(false);  
    rec.onend \= () \=\> setListening(false);

    recRef.current \= rec;  
    return () \=\> {  
      try {  
        rec.stop();  
      } catch {  
        /\* already stopped \*/  
      }  
      recRef.current \= null;  
    };  
  }, \[lang\]);

  const start \= () \=\> {  
    if (\!recRef.current) return;  
    finalRef.current \= "";  
    try {  
      recRef.current.start();  
      setListening(true);  
    } catch {  
      /\* already started \*/  
    }  
  };

  const stop \= () \=\> {  
    try {  
      recRef.current?.stop();  
    } catch {  
      /\* ignore \*/  
    }  
    setListening(false);  
  };

  const toggle \= () \=\> (listening ? stop() : start());

  return { listening, supported, toggle, stop };  
}

import { useState, useEffect } from "react";  
import { base44 } from "@/api/base44Client";

/\*\*  
 \* Returns { plan, isPlus, isPro, isPaid, loading }  
 \* plan: "free" \| "plus" \| "pro"  
 \*/  
const PRO\_BYPASS\_EMAILS \= \["tfcsyvr@gmail.com"\];

export function useSubscription() {  
  const \[plan, setPlan\] \= useState("free");  
  const \[loading, setLoading\] \= useState(true);

  useEffect(() \=\> {  
    base44.auth.me().then((user) \=\> {  
      if (user && PRO\_BYPASS\_EMAILS.includes(user.email?.toLowerCase())) {  
        setPlan("pro");  
        setLoading(false);  
        return;  
      }

      base44.functions.invoke("createPortalSession", {  
        returnUrl: window.location.origin \+ "/settings",  
      })  
        .then((res) \=\> {  
          const nickname \= res.data?.plan \|\| "";  
          const n \= nickname.toLowerCase();  
          if (n.includes("pro")) setPlan("pro");  
          else if (n.includes("plus")) setPlan("plus");  
          else setPlan("free");  
        })  
        .catch(() \=\> setPlan("free"))  
        .finally(() \=\> setLoading(false));  
    }).catch(() \=\> setLoading(false));  
  }, \[\]);

  return {  
    plan,  
    isPlus: plan \=== "plus" \|\| plan \=== "pro",  
    isPro: plan \=== "pro",  
    isPaid: plan \!== "free",  
    loading,  
  };  
}

const isNode \= typeof window \=== 'undefined';  
const windowObj \= isNode ? { localStorage: new Map() } : window;  
const storage \= windowObj.localStorage;

const toSnakeCase \= (str) \=\> {  
    return str.replace(/(\[A-Z\])/g, '\_\$1').toLowerCase();  
}

const getAppParamValue \= (paramName, { defaultValue \= undefined, removeFromUrl \= false } \= {}) \=\> {  
    if (isNode) {  
        return defaultValue;  
    }  
    const storageKey \= \`base44\_\${toSnakeCase(paramName)}\`;  
    const urlParams \= new URLSearchParams(window.location.search);  
    const searchParam \= urlParams.get(paramName);  
    if (removeFromUrl) {  
        urlParams.delete(paramName);  
        const newUrl \= \`\${window.location.pathname}\${urlParams.toString() ? \`?\${urlParams.toString()}\` : ""  
            }\${window.location.hash}\`;  
        window.history.replaceState({}, document.title, newUrl);  
    }  
    if (searchParam) {  
        storage.setItem(storageKey, searchParam);  
        return searchParam;  
    }  
    if (defaultValue) {  
        storage.setItem(storageKey, defaultValue);  
        return defaultValue;  
    }  
    const storedValue \= storage.getItem(storageKey);  
    if (storedValue) {  
        return storedValue;  
    }  
    return null;  
}

const getAppParams \= () \=\> {  
    if (getAppParamValue("clear\_access\_token") \=== 'true') {  
        storage.removeItem('base44\_access\_token');  
        storage.removeItem('token');  
    }  
    return {  
        appId: getAppParamValue("app\_id", { defaultValue: import.meta.env.VITE\_BASE44\_APP\_ID }),  
        token: getAppParamValue("access\_token", { removeFromUrl: true }),  
        fromUrl: getAppParamValue("from\_url", { defaultValue: window.location.href }),  
        functionsVersion: getAppParamValue("functions\_version", { defaultValue: import.meta.env.VITE\_BASE44\_FUNCTIONS\_VERSION }),  
        appBaseUrl: getAppParamValue("app\_base\_url", { defaultValue: import.meta.env.VITE\_BASE44\_APP\_BASE\_URL }),  
    }  
}

export const appParams \= {  
    ...getAppParams()  
}

// Shared audio playback for friend voices.  
// A single reusable \<audio\> element is "unlocked" during a user gesture so  
// replies and call greetings still play on iOS/Safari, where a fresh Audio  
// element created after an await is blocked by autoplay rules.

let el \= null;  
let objectUrl \= null;  
let endCallback \= null;

function silentWavUrl() {  
  const sampleRate \= 8000;  
  const samples \= 800; // \~0.1s of silence  
  const buffer \= new ArrayBuffer(44 \+ samples);  
  const view \= new DataView(buffer);  
  const write \= (offset, str) \=\> {  
    for (let i \= 0; i \< str.length; i\++) view.setUint8(offset \+ i, str.charCodeAt(i));  
  };  
  write(0, "RIFF");  
  view.setUint32(4, 36 \+ samples, true);  
  write(8, "WAVE");  
  write(12, "fmt ");  
  view.setUint32(16, 16, true);  
  view.setUint16(20, 1, true);  
  view.setUint16(22, 1, true);  
  view.setUint32(24, sampleRate, true);  
  view.setUint32(28, sampleRate, true);  
  view.setUint16(32, 1, true);  
  view.setUint16(34, 8, true);  
  write(36, "data");  
  view.setUint32(40, samples, true);  
  for (let i \= 0; i \< samples; i\++) view.setUint8(44 \+ i, 128); // 8-bit silence  
  return URL.createObjectURL(new Blob(\[buffer\], { type: "audio/wav" }));  
}

function releaseUrl() {  
  if (objectUrl) {  
    URL.revokeObjectURL(objectUrl);  
    objectUrl \= null;  
  }  
}

function getEl() {  
  if (el) return el;  
  el \= new Audio();  
  el.preload \= "auto";  
  el.volume \= 1;  
  el.muted \= false;  
  el.style.display \= "none";  
  if (typeof document \!== "undefined") document.body.appendChild(el);  
  el.addEventListener("ended", () \=\> {  
    const cb \= endCallback;  
    endCallback \= null;  
    releaseUrl();  
    if (cb) cb();  
  });  
  el.addEventListener("error", () \=\> {  
    const cb \= endCallback;  
    endCallback \= null;  
    releaseUrl();  
    if (cb) cb();  
  });  
  return el;  
}

// Call synchronously inside a click/tap handler so later playback is allowed.  
export function unlockAudio() {  
  const a \= getEl();  
  if (a.dataset.unlocked \=== "1") return;  
  try {  
    const url \= silentWavUrl();  
    a.src \= url;  
    const p \= a.play();  
    const mark \= () \=\> {  
      a.dataset.unlocked \= "1";  
      URL.revokeObjectURL(url);  
    };  
    if (p && p.then) p.then(mark).catch(() \=\> URL.revokeObjectURL(url));  
    else mark();  
  } catch {  
    /\* ignore \*/  
  }  
}

// Play base64 audio on the shared element. onEnd fires once when it stops.  
export async function playBase64(base64, mimeType, onEnd) {  
  const a \= getEl();  
  endCallback \= null;  
  const binary \= atob(base64);  
  const bytes \= new Uint8Array(binary.length);  
  for (let i \= 0; i \< binary.length; i\++) bytes\[i\] \= binary.charCodeAt(i);  
  try { a.pause(); } catch { /\* ignore \*/ }  
  a.removeAttribute("src");  
  releaseUrl();  
  objectUrl \= URL.createObjectURL(new Blob(\[bytes\], { type: mimeType }));  
  a.src \= objectUrl;  
  endCallback \= onEnd \|\| null;  
  a.volume \= 1;  
  a.muted \= false;  
  try {  
    await a.play();  
  } catch {  
    // Playback was blocked before the browser allowed sound. Start it on the  
    // next tap so the voice is heard instead of silently dropped.  
    await new Promise((resolve) \=\> {  
      const resume \= () \=\> {  
        a.play().catch(() \=\> {});  
        resolve();  
      };  
      window.addEventListener("pointerdown", resume, { once: true });  
      setTimeout(() \=\> {  
        window.removeEventListener("pointerdown", resume);  
        resolve();  
      }, 10000);  
    });  
  }  
  return a;  
}

export function stopAudio() {  
  endCallback \= null;  
  if (\!el) return;  
  try {  
    el.pause();  
  } catch {  
    /\* ignore \*/  
  }  
  releaseUrl();  
}

import React, { createContext, useState, useContext, useEffect } from 'react';  
import { base44 } from '@/api/base44Client';  
import { appParams } from '@/lib/app-params';  
import { createAxiosClient } from '@base44/sdk/dist/utils/axios-client';

const AuthContext \= createContext();

export const AuthProvider \= ({ children }) \=\> {  
  const \[user, setUser\] \= useState(null);  
  const \[isAuthenticated, setIsAuthenticated\] \= useState(false);  
  const \[isLoadingAuth, setIsLoadingAuth\] \= useState(true);  
  const \[isLoadingPublicSettings, setIsLoadingPublicSettings\] \= useState(true);  
  const \[authError, setAuthError\] \= useState(null);  
  const \[appPublicSettings, setAppPublicSettings\] \= useState(null); // Contains only { id, public\_settings }

  useEffect(() \=\> {  
    checkAppState();  
  }, \[\]);

  const checkAppState \= async () \=\> {  
    try {  
      setIsLoadingPublicSettings(true);  
      setAuthError(null);  
       
      // First, check app public settings (with token if available)  
      // This will tell us if auth is required, user not registered, etc.  
      const appClient \= createAxiosClient({  
        baseURL: \`/api/apps/public\`,  
        headers: {  
          'X-App-Id': appParams.appId  
        },  
        token: appParams.token, // Include token if available  
        interceptResponses: true  
      });  
       
      try {  
        const publicSettings \= await appClient.get(\`/prod/public-settings/by-id/\${appParams.appId}\`);  
        setAppPublicSettings(publicSettings);  
         
        // If we got the app public settings successfully, check if user is authenticated  
        if (appParams.token) {  
          await checkUserAuth();  
        } else {  
          setIsLoadingAuth(false);  
          setIsAuthenticated(false);  
        }  
        setIsLoadingPublicSettings(false);  
      } catch (appError) {  
        console.error('App state check failed:', appError);  
         
        // Handle app-level errors  
        if (appError.status \=== 403 && appError.data?.extra\_data?.reason) {  
          const reason \= appError.data.extra\_data.reason;  
          if (reason \=== 'auth\_required') {  
            setAuthError({  
              type: 'auth\_required',  
              message: 'Authentication required'  
            });  
          } else if (reason \=== 'user\_not\_registered') {  
            setAuthError({  
              type: 'user\_not\_registered',  
              message: 'User not registered for this app'  
            });  
          } else {  
            setAuthError({  
              type: reason,  
              message: appError.message  
            });  
          }  
        } else {  
          setAuthError({  
            type: 'unknown',  
            message: appError.message \|\| 'Failed to load app'  
          });  
        }  
        setIsLoadingPublicSettings(false);  
        setIsLoadingAuth(false);  
      }  
    } catch (error) {  
      console.error('Unexpected error:', error);  
      setAuthError({  
        type: 'unknown',  
        message: error.message \|\| 'An unexpected error occurred'  
      });  
      setIsLoadingPublicSettings(false);  
      setIsLoadingAuth(false);  
    }  
  };

  const checkUserAuth \= async () \=\> {  
    try {  
      // Now check if the user is authenticated  
      setIsLoadingAuth(true);  
      const currentUser \= await base44.auth.me();  
      setUser(currentUser);  
      setIsAuthenticated(true);  
      setIsLoadingAuth(false);  
    } catch (error) {  
      console.error('User auth check failed:', error);  
      setIsLoadingAuth(false);  
      setIsAuthenticated(false);  
       
      // If user auth fails, it might be an expired token  
      if (error.status \=== 401 \|\| error.status \=== 403) {  
        setAuthError({  
          type: 'auth\_required',  
          message: 'Authentication required'  
        });  
      }  
    }  
  };

  const logout \= (shouldRedirect \= true) \=\> {  
    setUser(null);  
    setIsAuthenticated(false);  
     
    if (shouldRedirect) {  
      // Use the SDK's logout method which handles token cleanup and redirect  
      base44.auth.logout(window.location.href);  
    } else {  
      // Just remove the token without redirect  
      base44.auth.logout();  
    }  
  };

  const navigateToLogin \= () \=\> {  
    // Use the SDK's redirectToLogin method  
    base44.auth.redirectToLogin(window.location.href);  
  };

  return (  
    \<AuthContext.Provider value\={{  
      user,  
      isAuthenticated,  
      isLoadingAuth,  
      isLoadingPublicSettings,  
      authError,  
      appPublicSettings,  
      logout,  
      navigateToLogin,  
      checkAppState  
    }}\>  
      {children}  
    \</AuthContext.Provider\>  
  );  
};

export const useAuth \= () \=\> {  
  const context \= useContext(AuthContext);  
  if (\!context) {  
    throw new Error('useAuth must be used within an AuthProvider');  
  }  
  return context;  
};

import React, { createContext, useContext, useState } from "react";

const HeaderContext \= createContext({ headerRight: null, setHeaderRight: () \=\> {}, headerTitle: null, setHeaderTitle: () \=\> {} });

export function HeaderProvider({ children }) {  
  const \[headerRight, setHeaderRight\] \= useState(null);  
  const \[headerTitle, setHeaderTitle\] \= useState(null);  
  return (  
    \<HeaderContext.Provider value\={{ headerRight, setHeaderRight, headerTitle, setHeaderTitle }}\>  
      {children}  
    \</HeaderContext.Provider\>  
  );  
}

export function useHeader() {  
  return useContext(HeaderContext);  
}

// Extract a representative frame from a video file as a JPEG File.  
// Used so uploaded videos can drive character analysis and avatar generation.  
export function extractVideoFrame(file) {  
  return new Promise((resolve, reject) \=\> {  
    const video \= document.createElement("video");  
    video.preload \= "auto";  
    video.muted \= true;  
    video.playsInline \= true;  
    const url \= URL.createObjectURL(file);  
    video.src \= url;

    let done \= false;  
    const finish \= (fn, arg) \=\> {  
      if (done) return;  
      done \= true;  
      URL.revokeObjectURL(url);  
      fn(arg);  
    };

    const draw \= () \=\> {  
      try {  
        const canvas \= document.createElement("canvas");  
        canvas.width \= video.videoWidth \|\| 512;  
        canvas.height \= video.videoHeight \|\| 512;  
        canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);  
        canvas.toBlob((blob) \=\> {  
          if (blob) finish(resolve, new File(\[blob\], "frame.jpg", { type: "image/jpeg" }));  
          else finish(reject, new Error("Could not extract video frame"));  
        }, "image/jpeg", 0.9);  
      } catch (e) {  
        finish(reject, e);  
      }  
    };

    video.onloadedmetadata \= () \=\> {  
      const t \= video.duration && isFinite(video.duration) ? Math.min(1, video.duration / 2) : 0;  
      if (t \> 0) video.currentTime \= t;  
      else draw();  
    };  
    video.onseeked \= draw;  
    video.onerror \= () \=\> finish(reject, new Error("Could not load video"));  
    setTimeout(() \=\> { if (\!done) draw(); }, 4000);  
  });  
}

import { useLocation } from 'react-router-dom';  
import { base44 } from '@/api/base44Client';  
import { useQuery } from '@tanstack/react-query';

export default function PageNotFound({}) {  
    const location \= useLocation();  
    const pageName \= location.pathname.substring(1);

    const { data: authData, isFetched } \= useQuery({  
        queryKey: \['user'\],  
        queryFn: async () \=\> {  
            try {  
                const user \= await base44.auth.me();  
                return { user, isAuthenticated: true };  
            } catch (error) {  
                return { user: null, isAuthenticated: false };  
            }  
        }  
    });  
     
    return (  
        \<div className\="min-h-screen flex items-center justify-center p-6 bg-slate-50"\>  
            \<div className\="max-w-md w-full"\>  
                \<div className\="text-center space-y-6"\>  
                    {/\* 404 Error Code \*/}  
                    \<div className\="space-y-2"\>  
                        \<h1 className\="text-7xl font-light text-slate-300"\>404\</h1\>  
                        \<div className\="h-0.5 w-16 bg-slate-200 mx-auto"\>\</div\>  
                    \</div\>  
                     
                    {/\* Main Message \*/}  
                    \<div className\="space-y-3"\>  
                        \<h2 className\="text-2xl font-medium text-slate-800"\>  
                            Page Not Found  
                        \</h2\>  
                        \<p className\="text-slate-600 leading-relaxed"\>  
                            The page \<span className\="font-medium text-slate-700"\>"{pageName}"\</span\> could not be found in this application.  
                        \</p\>  
                    \</div\>  
                     
                    {/\* Admin Note \*/}  
                    {isFetched && authData.isAuthenticated && authData.user?.role \=== 'admin' && (  
                        \<div className\="mt-8 p-4 bg-slate-100 rounded-lg border border-slate-200"\>  
                            \<div className\="flex items-start space-x-3"\>  
                                \<div className\="flex-shrink-0 w-5 h-5 rounded-full bg-orange-100 flex items-center justify-center mt-0.5"\>  
                                    \<div className\="w-2 h-2 rounded-full bg-orange-400"\>\</div\>  
                                \</div\>  
                                \<div className\="text-left space-y-1"\>  
                                    \<p className\="text-sm font-medium text-slate-700"\>Admin Note\</p\>  
                                    \<p className\="text-sm text-slate-600 leading-relaxed"\>  
                                        This could mean that the AI hasn't implemented this page yet. Ask it to implement it in the chat.  
                                    \</p\>  
                                \</div\>  
                            \</div\>  
                        \</div\>  
                    )}  
                     
                    {/\* Action Button \*/}  
                    \<div className\="pt-6"\>  
                        \<button  
                            onClick\={() \=\> window.location.href \= '/'}  
                            className\="inline-flex items-center px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 hover:border-slate-300 transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-slate-500"  
                        \>  
                            \<svg className\="w-4 h-4 mr-2" fill\="none" stroke\="currentColor" viewBox\="0 0 24 24"\>  
                                \<path strokeLinecap\="round" strokeLinejoin\="round" strokeWidth\={2} d\="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" /\>  
                            \</svg\>  
                            Go Home  
                        \</button\>  
                    \</div\>  
                \</div\>  
            \</div\>  
        \</div\>  
    )  
}

// Personality helpers — profiles can have one or many personalities.  
// \`personalities\` (array) is the source of truth; \`personality\` (string) is kept  
// for backward compatibility and holds the first selected value.

export function personalityList(profile) {  
  if (Array.isArray(profile?.personalities) && profile.personalities.length) {  
    return profile.personalities;  
  }  
  return profile?.personality ? \[profile.personality\] : \[\];  
}

export function personalityText(profile) {  
  const list \= personalityList(profile);  
  return list.length ? list.join(" & ") : "friendly";  
}

import { QueryClient } from '@tanstack/react-query';

export const queryClientInstance \= new QueryClient({  
    defaultOptions: {  
        queries: {  
            refetchOnWindowFocus: false,  
            retry: 1,  
        },  
    },  
});

import { clsx } from "clsx"  
import { twMerge } from "tailwind-merge"

export function cn(...inputs) {  
  return twMerge(clsx(inputs))  
}

export const isIframe \= window.self \!== window.top;

import React from "react";

export default function Cookies() {  
  return (  
    \<div className\="max-w-2xl mx-auto px-4 py-12 text-gray-700 dark:text-gray-300"\>  
      \<h1 className\="text-3xl font-bold mb-6 text-gray-900 dark:text-white"\>Cookie Policy\</h1\>  
      \<p className\="text-sm text-gray-400 mb-8"\>Last updated: May 2026\</p\>

      \<section className\="space-y-6 text-sm leading-relaxed"\>  
        \<div\>  
          \<h2 className\="font-semibold text-base text-gray-900 dark:text-white mb-2"\>1. What Are Cookies\</h2\>  
          \<p\>Cookies are small text files stored on your device when you visit a website or use an app. They help us recognize you and remember your preferences.\</p\>  
        \</div\>  
        \<div\>  
          \<h2 className\="font-semibold text-base text-gray-900 dark:text-white mb-2"\>2. How We Use Cookies\</h2\>  
          \<p\>We use cookies and similar technologies to keep you logged in, remember your settings, and understand how you use AuraFriend so we can improve it.\</p\>  
        \</div\>  
        \<div\>  
          \<h2 className\="font-semibold text-base text-gray-900 dark:text-white mb-2"\>3. Third\-Party Cookies\</h2\>  
          \<p\>Some features (such as payment processing via Stripe) may set their own cookies. We do not control these third\-party cookies.\</p\>  
        \</div\>  
        \<div\>  
          \<h2 className\="font-semibold text-base text-gray-900 dark:text-white mb-2"\>4. Managing Cookies\</h2\>  
          \<p\>You can control cookies through your browser settings. Disabling cookies may affect the functionality of the app.\</p\>  
        \</div\>  
        \<div\>  
          \<h2 className\="font-semibold text-base text-gray-900 dark:text-white mb-2"\>5. Changes to This Policy\</h2\>  
          \<p\>We may update this Cookie Policy from time to time. Please review it periodically for any changes.\</p\>  
        \</div\>  
      \</section\>  
    \</div\>  
  );  
}

import React, { useState } from "react";  
import { base44 } from "@/api/base44Client";  
import { useNavigate } from "react-router-dom";  
import { createPageUrl } from "@/utils";  
import { Button } from "@/components/ui/button";  
import { Input } from "@/components/ui/input";  
import { Label } from "@/components/ui/label";  
import { ArrowRight, ArrowLeft, Sparkles, Loader2, PenLine, Dices } from "lucide-react";  
import { motion, AnimatePresence } from "framer-motion";  
import PersonalityPicker from "../components/avatar/PersonalityPicker";  
import StylePicker from "../components/avatar/StylePicker";  
import InterestTags from "../components/avatar/InterestTags";  
import AppearancePicker from "../components/avatar/AppearancePicker";  
import TraitsPicker from "../components/avatar/TraitsPicker";  
import MediaUploader from "../components/avatar/MediaUploader";  
import VoicePicker from "../components/avatar/VoicePicker";  
import { useSubscription } from "@/hooks/useSubscription";

const steps \= \["Media", "Name", "Gender", "Personality", "Traits", "Interests", "Style", "Appearance", "Voice"\];

const genderOptions \= \[  
  { value: "female", emoji: "👩", label: "Female" },  
  { value: "male", emoji: "👨", label: "Male" },  
  { value: "non-binary", emoji: "🧑", label: "Non-binary" },  
\];

const colorOptions \= \[  
  { value: "purple", bg: "bg-purple-500" },  
  { value: "blue", bg: "bg-blue-500" },  
  { value: "pink", bg: "bg-pink-500" },  
  { value: "green", bg: "bg-emerald-500" },  
  { value: "orange", bg: "bg-orange-500" },  
\];

// Pools used to build a fully random character  
const namePool \= \["Luna", "Max", "Sage", "Nova", "Kai", "Aria", "Leo", "Ivy", "Finn", "Zoe", "Milo", "Cleo", "River", "Skye", "Jade", "Theo"\];  
const genderPool \= \["female", "male", "non-binary"\];  
const personalityPool \= \["cheerful", "calm", "witty", "adventurous", "wise", "playful"\];  
const stylePool \= \["anime", "realistic", "cartoon", "pixel\_art", "watercolor", "cyberpunk"\];  
const interestPool \= \["Music", "Gaming", "Movies", "Books", "Cooking", "Travel", "Science", "Art", "Sports", "Technology", "Nature", "Fashion", "Photography", "Fitness", "Comedy", "Space"\];  
const humorPool \= \["witty", "dry", "slapstick", "sarcastic", "wholesome", "dark"\];  
const quirkPool \= \["Always quotes movies", "Obsessed with coffee", "Uses lots of emojis", "Collects fun facts", "Loves conspiracy theories", "Randomly bursts into song"\];  
const skinTonePool \= \["very\_light", "light", "light\_medium", "medium", "medium\_tan", "tan", "dark", "very\_dark"\];  
const hairColorPool \= \["black", "dark\_brown", "brown", "auburn", "blonde", "platinum", "red", "gray", "white", "blue", "pink", "purple"\];  
const hairStylePool \= \["short", "medium", "long", "curly", "wavy", "bun", "braids", "buzz\_cut"\];  
const eyeColorPool \= \["brown", "dark\_brown", "hazel", "green", "blue", "gray", "amber", "violet"\];

const pickOne \= (arr) \=\> arr\[Math.floor(Math.random() \* arr.length)\];  
const pickMany \= (arr, n) \=\> \[...arr\].sort(() \=\> Math.random() \- 0.5).slice(0, n);

const buildRandomForm \= () \=\> {  
  const personalities \= pickMany(personalityPool, 1 \+ Math.floor(Math.random() \* 2));  
  const gender \= pickOne(genderPool);  
  const voicePool \= gender \=== "female"  
    ? \["female\_soft", "female\_bright", "female\_warm"\]  
    : gender \=== "male"  
    ? \["male\_deep", "male\_friendly", "male\_energetic"\]  
    : \["neutral"\];  
  return {  
    friend\_name: pickOne(namePool),  
    gender,  
    personality: personalities\[0\],  
    personalities,  
    voice\_preference: pickOne(voicePool),  
    traits: {  
      humor\_styles: pickMany(humorPool, 1 \+ Math.floor(Math.random() \* 2)),  
      directness: Math.floor(Math.random() \* 101),  
      expressiveness: Math.floor(Math.random() \* 101),  
      quirks: pickMany(quirkPool, 1 \+ Math.floor(Math.random() \* 2)),  
    },  
    interests: pickMany(interestPool, 4),  
    avatar\_style: pickOne(stylePool),  
    color\_theme: pickOne(colorOptions.map((c) \=\> c.value)),  
    appearance: {  
      skin\_tone: pickOne(skinTonePool),  
      hair\_color: pickOne(hairColorPool),  
      hair\_style: pickOne(hairStylePool),  
      eye\_color: pickOne(eyeColorPool),  
    },  
    bio: "",  
  };  
};

export default function CreateFriend() {  
  const navigate \= useNavigate();  
  const { isPro, loading: subLoading } \= useSubscription();  
  const \[step, setStep\] \= useState(0);  
  const \[creating, setCreating\] \= useState(false);  
  const \[analyzing, setAnalyzing\] \= useState(false);  
  const \[media, setMedia\] \= useState(\[\]);  
  const \[form, setForm\] \= useState({  
    friend\_name: "",  
    gender: "",  
    personality: "",  
    personalities: \[\],  
    traits: { humor\_styles: \[\], directness: 50, expressiveness: 50, quirks: \[\] },  
    interests: \[\],  
    avatar\_style: "",  
    color\_theme: "purple",  
    appearance: {},  
    voice\_preference: "",  
    bio: "",  
  });

  const togglePersonality \= (value) \=\> {  
    setForm((prev) \=\> {  
      const current \= prev.personalities \|\| \[\];  
      const next \= current.includes(value)  
        ? current.filter((p) \=\> p \!== value)  
        : \[...current, value\];  
      return { ...prev, personalities: next, personality: next\[0\] \|\| "" };  
    });  
  };

  const canProceed \= () \=\> {  
    switch (step) {  
      case 0: return true; // media optional  
      case 1: return form.friend\_name.trim().length \> 0;  
      case 2: return form.gender \!== "";  
      case 3: return (form.personalities \|\| \[\]).length \> 0;  
      case 4: return true; // traits are optional  
      case 5: return form.interests.length \> 0;  
      case 6: return form.avatar\_style \!== "";  
      case 7: return true; // appearance is optional  
      case 8: return true; // voice is optional (defaults by gender)  
      default: return false;  
    }  
  };

  // Analyze uploaded media and pre-fill the character profile from it  
  const analyzeMedia \= async () \=\> {  
    if (media.length \=== 0) return;  
    setAnalyzing(true);  
    try {  
      const { data: result } \= await base44.functions.invoke("friendAnalyzeMedia", {  
        fileUris: media.map((m) \=\> m.file\_uri),  
      });

      setForm((prev) \=\> {  
        const personalities \= result.personalities?.length ? result.personalities : prev.personalities;  
        return {  
          ...prev,  
          friend\_name: result.friend\_name \|\| prev.friend\_name,  
          gender: result.gender \|\| prev.gender,  
          personalities,  
          personality: personalities\[0\] \|\| prev.personality,  
          interests: result.interests?.length ? result.interests : prev.interests,  
          avatar\_style: result.avatar\_style \|\| prev.avatar\_style,  
          appearance: { ...prev.appearance, ...(result.appearance \|\| {}) },  
          bio: result.bio \|\| prev.bio,  
        };  
      });  
    } catch (e) {  
      // Analysis is best-effort — the user can still fill everything in manually  
    } finally {  
      setAnalyzing(false);  
    }  
  };

  const handleNext \= async () \=\> {  
    if (step \=== 0 && media.length \> 0) {  
      await analyzeMedia();  
    }  
    setStep(step \+ 1);  
  };

  const handleCreate \= async (data \= form) \=\> {  
    setCreating(true);

    const { data: avatar } \= await base44.functions.invoke("friendCreateAvatar", {  
      draft: {  
        ...data,  
        personality: data.personality \|\| data.personalities?.\[0\] \|\| "cheerful",  
        personalities: data.personalities?.length ? data.personalities : \[data.personality \|\| "cheerful"\],  
      },  
      referenceFileUris: media.map((m) \=\> m.file\_uri),  
    });

    const profile \= await base44.entities.AvatarProfile.create({  
      ...data,  
      personality: data.personality \|\| data.personalities?.\[0\] \|\| "cheerful",  
      personalities: data.personalities?.length ? data.personalities : \[data.personality \|\| "cheerful"\],  
      voice\_preference: data.voice\_preference \|\| (data.gender \=== "female" ? "female\_soft" : data.gender \=== "male" ? "male\_deep" : "neutral"),  
      bio: avatar.bio,  
      avatar\_url: avatar.avatarUrl,  
      mood: "happy",  
      chat\_history: \[\],  
    });

    navigate(createPageUrl("FriendProfile") \+ \`?id=\${profile.id}\`);  
  };

  const handleSkip \= () \=\> setStep(1);

  const handleRandomize \= () \=\> {  
    const random \= buildRandomForm();  
    setForm(random);  
    handleCreate(random);  
  };

  return (  
    \<div className\="min-h-screen bg-gradient-to-br from-violet-50 via-white to-purple-50"\>  
      \<div className\="max-w-2xl mx-auto px-4 py-12"\>  
        {/\* Progress \*/}  
        \<div className\="flex items-center justify-center gap-1.5 mb-12 flex-wrap"\>  
          {steps.map((s, i) \=\> (  
            \<React.Fragment key\={s}\>  
              \<div className\="flex items-center gap-1.5"\>  
                \<div  
                  className\={\`w-7 h-7 rounded-full flex items-center justify-center text-xs font-medium transition-all \${  
                    i \<= step  
                      ? "bg-purple-600 text-white"  
                      : "bg-gray-200 text-gray-400"  
                  }\`}  
                \>  
                  {i \+ 1}  
                \</div\>  
                \<span className\={\`hidden sm:block text-xs \${i \<= step ? "text-gray-900 font-medium" : "text-gray-400"}\`}\>  
                  {s}  
                \</span\>  
              \</div\>  
              {i \< steps.length \- 1 && (  
                \<div className\={\`w-4 h-0.5 \${i \< step ? "bg-purple-600" : "bg-gray-200"}\`} /\>  
              )}  
            \</React.Fragment\>  
          ))}  
        \</div\>

        {/\* Step Content \*/}  
        \<AnimatePresence mode\="wait"\>  
          \<motion.div  
            key\={step}  
            initial\={{ opacity: 0, x: 20 }}  
            animate\={{ opacity: 1, x: 0 }}  
            exit\={{ opacity: 0, x: \-20 }}  
            transition\={{ duration: 0.2 }}  
            className\="bg-white rounded-3xl shadow-xl shadow-purple-100/50 p-8 md:p-10"  
          \>  
            {step \=== 0 && (  
              \<div className\="space-y-6"\>  
                \<div className\="text-center"\>  
                  \<span className\="text-5xl mb-4 block"\>📸\</span\>  
                  \<h2 className\="text-2xl font-bold text-gray-900"\>Create From Your Media\</h2\>  
                  \<p className\="text-gray-500 mt-2"\>  
                    {isPro  
                      ? "Upload photos and videos of yourself and we'll build your character from them. Or skip to design manually."  
                      : "Design a friend from your own photos and videos. Available on the Pro plan."}  
                  \</p\>  
                \</div\>  
                {subLoading ? (  
                  \<div className\="flex justify-center py-6"\>  
                    \<Loader2 className\="w-6 h-6 animate-spin text-purple-500" /\>  
                  \</div\>  
                ) : isPro ? (  
                  \<\>  
                    \<MediaUploader items\={media} onChange\={setMedia} /\>  
                    {media.length \> 0 && (  
                      \<p className\="text-xs text-center text-purple-600 font-medium"\>  
                        ✨ We'll analyze your {media.length} item{media.length \> 1 ? "s" : ""} to suggest a name, personality, look and bio.  
                      \</p\>  
                    )}  
                  \</\>  
                ) : (  
                  \<div className\="rounded-2xl border border-purple-200 bg-purple-50 p-5 text-center space-y-3"\>  
                    \<span className\="text-3xl block"\>🔒\</span\>  
                    \<p className\="text-sm font-semibold text-purple-900"\>  
                      Creating an avatar from photos and videos is a Pro feature.  
                    \</p\>  
                    \<p className\="text-xs text-purple-600"\>  
                      Upgrade to Pro to build your friend from your media, or continue and design one manually.  
                    \</p\>  
                    \<Button  
                      onClick\={() \=\> navigate(createPageUrl("Pricing"))}  
                      className\="rounded-full bg-purple-600 hover:bg-purple-700"  
                    \>  
                      Upgrade to Pro  
                    \</Button\>  
                  \</div\>  
                )}

                \<div className\="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2"\>  
                  \<Button  
                    variant\="outline"  
                    onClick\={handleSkip}  
                    disabled\={creating}  
                    className\="gap-2 rounded-full border-gray-300 text-gray-600 hover:bg-gray-50"  
                  \>  
                    \<PenLine className\="w-4 h-4" /\> Skip & create manually  
                  \</Button\>  
                  \<Button  
                    variant\="outline"  
                    onClick\={handleRandomize}  
                    disabled\={creating}  
                    className\="gap-2 rounded-full border-purple-300 text-purple-700 hover:bg-purple-50"  
                  \>  
                    {creating ? \<Loader2 className\="w-4 h-4 animate-spin" /\> : \<Dices className\="w-4 h-4" /\>}  
                    {creating ? "Creating..." : "Randomize"}  
                  \</Button\>  
                \</div\>  
              \</div\>  
            )}

            {step \=== 1 && (  
              \<div className\="space-y-6"\>  
                \<div className\="text-center"\>  
                  \<span className\="text-5xl mb-4 block"\>👋\</span\>  
                  \<h2 className\="text-2xl font-bold text-gray-900"\>Name Your Virtual Friend\</h2\>  
                  \<p className\="text-gray-500 mt-2"\>Give your virtual companion a name that feels right.\</p\>  
                \</div\>  
                \<div className\="max-w-sm mx-auto space-y-4"\>  
                  \<Input  
                    value\={form.friend\_name}  
                    onChange\={(e) \=\> setForm({ ...form, friend\_name: e.target.value })}  
                    placeholder\="e.g. Luna, Max, Sage..."  
                    className\="text-center text-lg py-6 rounded-xl border-gray-200 text-gray-900"  
                    maxLength\={20}  
                  /\>  
                  \<div\>  
                    \<Label className\="text-sm text-gray-500 mb-2 block"\>Choose a color theme\</Label\>  
                    \<div className\="flex justify-center gap-3"\>  
                      {colorOptions.map((c) \=\> (  
                        \<button  
                          key\={c.value}  
                          onClick\={() \=\> setForm({ ...form, color\_theme: c.value })}  
                          className\={\`w-10 h-10 rounded-full \${c.bg} transition-all \${  
                            form.color\_theme \=== c.value ? "ring-4 ring-offset-2 ring-purple-300 scale-110" : "hover:scale-105"  
                          }\`}  
                        /\>  
                      ))}  
                    \</div\>  
                  \</div\>  
                \</div\>  
              \</div\>  
            )}

            {step \=== 2 && (  
              \<div className\="space-y-6"\>  
                \<div className\="text-center"\>  
                  \<span className\="text-5xl mb-4 block"\>⚧\</span\>  
                  \<h2 className\="text-2xl font-bold text-gray-900"\>Choose a Gender\</h2\>  
                  \<p className\="text-gray-500 mt-2"\>How should {form.friend\_name} identify?\</p\>  
                \</div\>  
                \<div className\="flex justify-center gap-4"\>  
                  {genderOptions.map((g) \=\> (  
                    \<button  
                      key\={g.value}  
                      onClick\={() \=\> setForm({ ...form, gender: g.value, voice\_preference: "" })}  
                      className\={\`flex flex-col items-center gap-2 px-6 py-5 rounded-2xl border-2 transition-all \${  
                        form.gender \=== g.value  
                          ? "border-purple-500 bg-purple-50"  
                          : "border-gray-200 hover:border-purple-200"  
                      }\`}  
                    \>  
                      \<span className\="text-4xl"\>{g.emoji}\</span\>  
                      \<span className\="text-sm font-medium text-gray-700"\>{g.label}\</span\>  
                    \</button\>  
                  ))}  
                \</div\>  
              \</div\>  
            )}

            {step \=== 3 && (  
              \<div className\="space-y-6"\>  
                \<div className\="text-center"\>  
                  \<span className\="text-5xl mb-4 block"\>✨\</span\>  
                  \<h2 className\="text-2xl font-bold text-gray-900"\>Choose Personalities\</h2\>  
                  \<p className\="text-gray-500 mt-2"\>What kind of friend do you want {form.friend\_name} to be? Combine as many as you like.\</p\>  
                \</div\>  
                \<PersonalityPicker  
                  selected\={form.personalities \|\| \[\]}  
                  onToggle\={togglePersonality}  
                /\>  
              \</div\>  
            )}

            {step \=== 4 && (  
              \<div className\="space-y-6"\>  
                \<div className\="text-center"\>  
                  \<span className\="text-5xl mb-4 block"\>🧠\</span\>  
                  \<h2 className\="text-2xl font-bold text-gray-900"\>Fine\-Tune Personality\</h2\>  
                  \<p className\="text-gray-500 mt-2"\>Give {form.friend\_name} more depth. All optional\!\</p\>  
                \</div\>  
                \<TraitsPicker  
                  traits\={form.traits}  
                  onChange\={(v) \=\> setForm({ ...form, traits: v })}  
                /\>  
              \</div\>  
            )}

            {step \=== 5 && (  
              \<div className\="space-y-6"\>  
                \<div className\="text-center"\>  
                  \<span className\="text-5xl mb-4 block"\>🎯\</span\>  
                  \<h2 className\="text-2xl font-bold text-gray-900"\>Pick Some Interests\</h2\>  
                  \<p className\="text-gray-500 mt-2"\>What should {form.friend\_name} be into? Pick or type your own.\</p\>  
                \</div\>  
                \<InterestTags  
                  interests\={form.interests}  
                  onChange\={(v) \=\> setForm({ ...form, interests: v })}  
                /\>  
              \</div\>  
            )}

            {step \=== 6 && (  
              \<div className\="space-y-6"\>  
                \<div className\="text-center"\>  
                  \<span className\="text-5xl mb-4 block"\>🎨\</span\>  
                  \<h2 className\="text-2xl font-bold text-gray-900"\>Choose an Art Style\</h2\>  
                  \<p className\="text-gray-500 mt-2"\>How should {form.friend\_name} look?\</p\>  
                \</div\>  
                \<StylePicker  
                  selected\={form.avatar\_style}  
                  onSelect\={(v) \=\> setForm({ ...form, avatar\_style: v })}  
                /\>  
              \</div\>  
            )}

            {step \=== 7 && (  
              \<div className\="space-y-6"\>  
                \<div className\="text-center"\>  
                  \<span className\="text-5xl mb-4 block"\>🪞\</span\>  
                  \<h2 className\="text-2xl font-bold text-gray-900"\>Customize Appearance\</h2\>  
                  \<p className\="text-gray-500 mt-2"\>Fine\-tune how {form.friend\_name} looks. All optional\!\</p\>  
                \</div\>  
                \<AppearancePicker  
                  appearance\={form.appearance}  
                  onChange\={(v) \=\> setForm({ ...form, appearance: v })}  
                /\>  
              \</div\>  
            )}

            {step \=== 8 && (  
              \<div className\="space-y-6"\>  
                \<div className\="text-center"\>  
                  \<span className\="text-5xl mb-4 block"\>🎙️\</span\>  
                  \<h2 className\="text-2xl font-bold text-gray-900"\>Choose a Voice\</h2\>  
                  \<p className\="text-gray-500 mt-2"\>Pick how {form.friend\_name} sounds on calls and in chat.\</p\>  
                \</div\>  
                \<VoicePicker  
                  selected\={form.voice\_preference}  
                  onChange\={(v) \=\> setForm({ ...form, voice\_preference: v })}  
                  gender\={form.gender}  
                /\>  
              \</div\>  
            )}  
          \</motion.div\>  
        \</AnimatePresence\>

        {/\* Navigation \*/}  
        \<div className\="flex justify-between mt-8"\>  
          \<Button  
            variant\="ghost"  
            onClick\={() \=\> setStep(step \- 1)}  
            disabled\={step \=== 0 \|\| analyzing}  
            className\="gap-2 text-gray-500"  
          \>  
            \<ArrowLeft className\="w-4 h-4" /\> Back  
          \</Button\>

          {step \< steps.length \- 1 ? (  
            \<Button  
              onClick\={handleNext}  
              disabled\={\!canProceed() \|\| analyzing}  
              className\="gap-2 bg-purple-600 hover:bg-purple-700 rounded-full px-6"  
            \>  
              {analyzing ? (  
                \<\>  
                  \<Loader2 className\="w-4 h-4 animate-spin" /\> Analyzing media...  
                \</\>  
              ) : (  
                \<\>  
                  Continue \<ArrowRight className\="w-4 h-4" /\>  
                \</\>  
              )}  
            \</Button\>  
          ) : (  
            \<Button  
              onClick\={() \=\> handleCreate()}  
              disabled\={\!canProceed() \|\| creating}  
              className\="gap-2 bg-gradient-to-r from-purple-600 to-violet-600 hover:from-purple-700 hover:to-violet-700 rounded-full px-6"  
            \>  
              {creating ? (  
                \<\>  
                  \<Loader2 className\="w-4 h-4 animate-spin" /\> Creating {form.friend\_name}...  
                \</\>  
              ) : (  
                \<\>  
                  \<Sparkles className\="w-4 h-4" /\> Create My Friend  
                \</\>  
              )}  
            \</Button\>  
          )}  
        \</div\>  
      \</div\>  
    \</div\>  
  );  
}

import React, { useState, useEffect } from "react";  
import { base44 } from "@/api/base44Client";  
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";  
import { format, parseISO } from "date-fns";  
import { Smile, TrendingUp, CalendarDays } from "lucide-react";  
import DailyReminders from "../components/mood/DailyReminders";  
import MoodLogger from "../components/mood/MoodLogger";  
import EmotionalJourneyWidget from "../components/mood/EmotionalJourneyWidget";

const MOOD\_LABELS \= { awful: 1, bad: 2, okay: 3, good: 4, great: 5 };  
const MOOD\_EMOJI \= { 1: "😞", 2: "😕", 3: "😐", 4: "🙂", 5: "😄" };

const CustomTooltip \= ({ active, payload, label }) \=\> {  
  if (\!active \|\| \!payload?.length) return null;  
  const score \= payload\[0\]?.value;  
  return (  
    \<div className\="bg-white border border-gray-200 rounded-xl shadow-lg px-4 py-3 text-sm"\>  
      \<p className\="font-semibold text-gray-700 mb-1"\>{label}\</p\>  
      \<p className\="text-purple-600 font-medium"\>{MOOD\_EMOJI\[score\]} {Object.keys(MOOD\_LABELS).find(k \=\> MOOD\_LABELS\[k\] \=== score)}\</p\>  
      {payload\[0\]?.payload?.note && (  
        \<p className\="text-gray-400 mt-1 text-xs max-w-\[180px\] truncate"\>"{payload\[0\].payload.note}"\</p\>  
      )}  
    \</div\>  
  );  
};

export default function Dashboard() {  
  const \[logs, setLogs\] \= useState(\[\]);  
  const \[moodLogs, setMoodLogs\] \= useState(\[\]);  
  const \[loading, setLoading\] \= useState(true);  
  const \[profile, setProfile\] \= useState(null);  
  const \[todayLog, setTodayLog\] \= useState(null);

  const loadData \= async () \=\> {  
    const user \= await base44.auth.me();  
    const \[data, profiles, allLogs\] \= await Promise.all(\[  
      base44.entities.MoodLog.filter({ created\_by: user.email }, "log\_date", 60),  
      base44.entities.AvatarProfile.filter({ created\_by: user.email }, "-created\_date", 1),  
      base44.entities.MoodLog.filter({ created\_by: user.email }),  
    \]);  
    setLogs(data);  
    setMoodLogs(allLogs);  
    if (profiles.length \> 0) {  
      setProfile(profiles\[0\]);  
      const today \= format(new Date(), "yyyy-MM-dd");  
      const existing \= data.find(l \=\> l.log\_date \=== today && l.profile\_id \=== profiles\[0\].id);  
      setTodayLog(existing \|\| null);  
    }  
    setLoading(false);  
  };

  useEffect(() \=\> { loadData(); }, \[\]);

  const chartData \= logs  
    .filter(l \=\> l.log\_date && l.user\_mood\_score)  
    .sort((a, b) \=\> a.log\_date.localeCompare(b.log\_date))  
    .map(l \=\> ({  
      date: format(parseISO(l.log\_date), "MMM d"),  
      score: l.user\_mood\_score,  
      note: l.note,  
    }));

  const avg \= chartData.length  
    ? (chartData.reduce((s, d) \=\> s \+ d.score, 0) / chartData.length).toFixed(1)  
    : null;

  const best \= chartData.length ? Math.max(...chartData.map(d \=\> d.score)) : null;

  return (  
    \<div className\="min-h-screen bg-gradient-to-br from-violet-50 via-white to-purple-50 px-4 py-8"\>  
      \<div className\="max-w-3xl mx-auto space-y-6"\>

        {/\* Header \*/}  
        \<div\>  
          \<h1 className\="text-3xl font-bold text-gray-900"\>Daily Log\</h1\>  
          \<p className\="text-gray-500 mt-1"\>Track your mood and daily tasks.\</p\>  
        \</div\>

        {/\* Emotional Journey \*/}  
        \<EmotionalJourneyWidget logs\={moodLogs} /\>

        {/\* Today's Mood Logger \*/}  
        {\!loading && profile && (  
          \<div className\="bg-white rounded-3xl shadow-sm border border-gray-100 p-6"\>  
            \<h2 className\="font-semibold text-gray-800 mb-4"\>Today's Mood\</h2\>  
            \<MoodLogger  
              profileId\={profile.id}  
              friendMood\={profile.mood}  
              existingLog\={todayLog}  
              onSaved\={loadData}  
            /\>  
          \</div\>  
        )}

        {/\* Daily Tasks \*/}  
        \<div className\="bg-white rounded-3xl shadow-sm border border-gray-100 p-6"\>  
          \<DailyReminders /\>  
        \</div\>

        {/\* Stats \*/}  
        {\!loading && chartData.length \> 0 && (  
          \<div className\="grid grid-cols-3 gap-4"\>  
            {\[  
              { icon: CalendarDays, label: "Entries", value: chartData.length, color: "text-purple-600" },  
              { icon: TrendingUp, label: "Avg Mood", value: avg ? \`\${MOOD\_EMOJI\[Math.round(avg)\]} \${avg}\` : "—", color: "text-violet-600" },  
              { icon: Smile, label: "Best", value: best ? MOOD\_EMOJI\[best\] : "—", color: "text-pink-500" },  
            \].map(({ icon: Icon, label, value, color }) \=\> (  
              \<div key\={label} className\="bg-white rounded-2xl p-5 shadow-sm border border-gray-100 text-center"\>  
                \<Icon className\={\`w-5 h-5 mx-auto mb-2 \${color}\`} /\>  
                \<p className\="text-2xl font-bold text-gray-900"\>{value}\</p\>  
                \<p className\="text-xs text-gray-400 mt-1"\>{label}\</p\>  
              \</div\>  
            ))}  
          \</div\>  
        )}

        {/\* Chart \*/}  
        \<div className\="bg-white rounded-3xl shadow-sm border border-gray-100 p-6"\>  
          \<h2 className\="font-semibold text-gray-800 mb-6"\>Mood Over Time\</h2\>  
          {loading ? (  
            \<div className\="h-64 flex items-center justify-center"\>  
              \<div className\="w-8 h-8 border-4 border-purple-200 border-t-purple-600 rounded-full animate-spin" /\>  
            \</div\>  
          ) : chartData.length \=== 0 ? (  
            \<div className\="h-64 flex flex-col items-center justify-center text-center text-gray-400"\>  
              \<Smile className\="w-12 h-12 mb-3 text-gray-200" /\>  
              \<p className\="font-medium"\>No mood logs yet\</p\>  
              \<p className\="text-sm mt-1"\>Log your mood above to start tracking trends.\</p\>  
            \</div\>  
          ) : (  
            \<ResponsiveContainer width\="100%" height\={280}\>  
              \<LineChart data\={chartData} margin\={{ top: 5, right: 10, left: \-20, bottom: 5 }}\>  
                \<CartesianGrid strokeDasharray\="3 3" stroke\="\#f0f0f0" /\>  
                \<XAxis dataKey\="date" tick\={{ fontSize: 12, fill: "\#9ca3af" }} /\>  
                \<YAxis domain\={\[1, 5\]} ticks\={\[1, 2, 3, 4, 5\]} tickFormatter\={v \=\> MOOD\_EMOJI\[v\]} tick\={{ fontSize: 14 }} /\>  
                \<Tooltip content\={\<CustomTooltip /\>} /\>  
                \<Line  
                  type\="monotone"  
                  dataKey\="score"  
                  stroke\="\#7c3aed"  
                  strokeWidth\={2.5}  
                  dot\={{ r: 5, fill: "\#7c3aed", strokeWidth: 2, stroke: "\#fff" }}  
                  activeDot\={{ r: 7 }}  
                /\>  
              \</LineChart\>  
            \</ResponsiveContainer\>  
          )}  
        \</div\>  
      \</div\>  
    \</div\>  
  );  
}

import React, { useState } from "react";  
import { Link } from "react-router-dom";  
import { base44 } from "@/api/base44Client";  
import { Button } from "@/components/ui/button";  
import { Input } from "@/components/ui/input";  
import { Label } from "@/components/ui/label";  
import { Mail, ArrowLeft, Loader2 } from "lucide-react";  
import AuthLayout from "@/components/AuthLayout";

export default function ForgotPassword() {  
  const \[email, setEmail\] \= useState("");  
  const \[loading, setLoading\] \= useState(false);  
  const \[sent, setSent\] \= useState(false);

  const handleSubmit \= async (e) \=\> {  
    e.preventDefault();  
    setLoading(true);  
    try {  
      await base44.auth.resetPasswordRequest(email);  
    } catch {  
      // Always show success regardless  
    } finally {  
      setLoading(false);  
      setSent(true);  
    }  
  };

  return (  
    \<AuthLayout  
      icon\={Mail}  
      title\="Reset password"  
      subtitle\="We'll send you a link to reset it"  
      footer\={  
        \<Link to\="/login" className\="text-primary font-medium hover:underline"\>  
          \<ArrowLeft className\="w-3 h-3 inline mr-1" /\>Back to log in  
        \</Link\>  
      }  
    \>  
      {sent ? (  
        \<p className\="text-sm text-foreground text-center"\>  
          If an account exists with that email, you'll receive a password reset link shortly.  
        \</p\>  
      ) : (  
        \<form onSubmit\={handleSubmit} className\="space-y-4"\>  
          \<div className\="space-y-2"\>  
            \<Label htmlFor\="email"\>Email address\</Label\>  
            \<div className\="relative"\>  
              \<Mail className\="absolute left-3 top-1/2 \-translate-y-1/2 w-4 h-4 text-muted-foreground" aria\-hidden\="true" /\>  
              \<Input  
                id\="email"  
                type\="email"  
                autoComplete\="email"  
                autoFocus  
                placeholder\="you@example.com"  
                value\={email}  
                onChange\={(e) \=\> setEmail(e.target.value)}  
                className\="pl-10 h-12"  
                required  
              /\>  
            \</div\>  
          \</div\>  
          \<Button type\="submit" className\="w-full h-12 font-medium" disabled\={loading}\>  
            {loading ? (  
              \<\>  
                \<Loader2 className\="w-4 h-4 mr-2 animate-spin" /\>  
                Sending...  
              \</\>  
            ) : (  
              "Send reset link"  
            )}  
          \</Button\>  
        \</form\>  
      )}  
    \</AuthLayout\>  
  );  
}

import React, { useState, useEffect } from "react";  
import { base44 } from "@/api/base44Client";  
import { useNavigate, Link } from "react-router-dom";  
import { createPageUrl } from "@/utils";  
import { Button } from "@/components/ui/button";  
import { Badge } from "@/components/ui/badge";  
import { MessageCircle, ArrowLeft, Trash2, Phone, Palette, Loader2, Lock, Sparkles, Clock, Volume2, VolumeX } from "lucide-react";  
import { useHeader } from "@/lib/HeaderContext";  
import { useSubscription } from "@/hooks/useSubscription";  
import { motion, AnimatePresence } from "framer-motion";  
import AvatarDisplay from "../components/avatar/AvatarDisplay";  
import ChatWindow from "../components/chat/ChatWindow";  
import VoiceCall from "../components/voice/VoiceCall";  
import AppearancePicker from "../components/avatar/AppearancePicker";  
import TraitsPicker from "../components/avatar/TraitsPicker";  
import VoicePicker from "../components/avatar/VoicePicker";  
import FriendLifeFeed, { AVATAR\_POSES, getPoseForProfile } from "../components/friend/FriendLifeFeed";  
import { personalityText, personalityList } from "@/lib/personality";  
import { unlockAudio, stopAudio } from "@/lib/audioPlayer";

const themeColors \= {  
  purple: { gradient: "from-purple-500 to-violet-600", bg: "bg-purple-50", text: "text-purple-700", badge: "bg-purple-100 text-purple-700" },  
  blue: { gradient: "from-blue-500 to-cyan-600", bg: "bg-blue-50", text: "text-blue-700", badge: "bg-blue-100 text-blue-700" },  
  pink: { gradient: "from-pink-500 to-rose-600", bg: "bg-pink-50", text: "text-pink-700", badge: "bg-pink-100 text-pink-700" },  
  green: { gradient: "from-emerald-500 to-teal-600", bg: "bg-emerald-50", text: "text-emerald-700", badge: "bg-emerald-100 text-emerald-700" },  
  orange: { gradient: "from-orange-500 to-amber-600", bg: "bg-orange-50", text: "text-orange-700", badge: "bg-orange-100 text-orange-700" },  
};

export default function FriendProfile() {  
  const navigate \= useNavigate();  
  const \[profile, setProfile\] \= useState(null);  
  const \[loading, setLoading\] \= useState(true);  
  const \[chatOpen, setChatOpen\] \= useState(false);  
  const \[voiceOpen, setVoiceOpen\] \= useState(false);  
  const \[customizeOpen, setCustomizeOpen\] \= useState(false);  
  const \[customizeTab, setCustomizeTab\] \= useState("appearance");  
  const \[savingAppearance, setSavingAppearance\] \= useState(false);  
  const \[pendingAppearance, setPendingAppearance\] \= useState(null);  
  const \[pendingTraits, setPendingTraits\] \= useState(null);  
  const \[pendingVoice, setPendingVoice\] \= useState(null);  
  const \[historyOpen, setHistoryOpen\] \= useState(false);  
  const \[ttsEnabled, setTtsEnabled\] \= useState(false);  
  const \[currentPoseIndex, setCurrentPoseIndex\] \= useState(0);

  const { isPlus, isPro, loading: subLoading } \= useSubscription();  
  const { setHeaderRight, setHeaderTitle } \= useHeader();  
  const urlParams \= new URLSearchParams(window.location.search);  
  const profileId \= urlParams.get("id");

  // Sync ttsEnabled from profile once loaded  
  useEffect(() \=\> {  
    if (profile) setTtsEnabled(profile.tts\_enabled ?? false);  
  }, \[profile?.id\]);

  // Load pose from localStorage on profile load (changes at most once per hour)  
  useEffect(() \=\> {  
    if (\!profile) return;  
    const { index } \= getPoseForProfile(profile.id);  
    setCurrentPoseIndex(index);  
  }, \[profile?.id\]);

  // Inject header buttons  
  useEffect(() \=\> {  
    if (\!profile) return;

    if (chatOpen) {  
      setHeaderTitle(profile.friend\_name);  
    } else {  
      setHeaderTitle(null);  
    }

    const toggleTts \= async () \=\> {  
      const next \= \!ttsEnabled;  
      setTtsEnabled(next);  
      if (\!next) stopAudio();  
      await base44.entities.AvatarProfile.update(profile.id, { tts\_enabled: next });  
    };

    setHeaderRight(  
      \<div className\="flex items-center gap-1"\>  
        {chatOpen && (  
          \<button  
            onClick\={() \=\> setHistoryOpen(true)}  
            className\="p-2 rounded-full text-gray-400 hover:text-gray-600 transition-all no-min-h"  
            title\="Chat history"  
          \>  
            \<Clock className\="w-5 h-5" /\>  
          \</button\>  
        )}  
        {chatOpen && (  
          \<button  
            onClick\={toggleTts}  
            className\={\`p-2 rounded-full transition-all no-min-h \${ttsEnabled ? "bg-purple-100 text-purple-600" : "text-gray-400 hover:text-gray-600"}\`}  
            title\={ttsEnabled ? "Voice on — tap to mute" : "Voice off — tap to enable"}  
          \>  
            {ttsEnabled ? \<Volume2 className\="w-5 h-5" /\> : \<VolumeX className\="w-5 h-5" /\>}  
          \</button\>  
        )}  
      \</div\>  
    );

    return () \=\> { setHeaderRight(null); setHeaderTitle(null); };  
  }, \[profile?.id, chatOpen, ttsEnabled\]);

  useEffect(() \=\> {  
    const load \= async () \=\> {  
      if (\!profileId) {  
        navigate(createPageUrl("Home"));  
        return;  
      }  
      const profiles \= await base44.entities.AvatarProfile.list();  
      const found \= profiles.find((p) \=\> p.id \=== profileId);  
      if (found) {  
        setProfile(found);  
      } else {  
        navigate(createPageUrl("Home"));  
      }  
      setLoading(false);  
    };  
    load();  
  }, \[profileId\]);

  const handleDelete \= async () \=\> {  
    await base44.entities.AvatarProfile.delete(profile.id);  
    navigate(createPageUrl("Home"));  
  };

  const handleSaveCustomize \= async () \=\> {  
    setSavingAppearance(true);  
    let updates \= { traits: pendingTraits, voice\_preference: pendingVoice };

    if (customizeTab \!== "voice") {  
      // Regenerate avatar for appearance/traits changes  
      const { data: avatar } \= await base44.functions.invoke("friendCreateAvatar", {  
        draft: { ...profile, appearance: pendingAppearance \|\| profile.appearance },  
      });  
      updates \= { ...updates, appearance: pendingAppearance, avatar\_url: avatar.avatarUrl };  
    }

    await base44.entities.AvatarProfile.update(profile.id, updates);  
    setProfile({ ...profile, ...updates });  
    setSavingAppearance(false);  
    setCustomizeOpen(false);  
  };

  if (loading) {  
    return (  
      \<div className\="min-h-screen flex items-center justify-center bg-gray-50"\>  
        \<div className\="animate-pulse text-gray-400"\>Loading...\</div\>  
      \</div\>  
    );  
  }

  if (\!profile) return null;

  const theme \= themeColors\[profile.color\_theme\] \|\| themeColors.purple;

  if (chatOpen) {  
    return (  
      \<div className\="flex flex-col bg-white" style\={{ height: "calc(100vh \- 112px)" }}\>  
        \<ChatWindow  
          profile\={profile}  
          onUpdateProfile\={(updated) \=\> setProfile(updated)}  
          ttsEnabled\={ttsEnabled}  
          historyOpen\={historyOpen}  
          setHistoryOpen\={setHistoryOpen}  
          isPro\={isPro}  
        /\>  
        \<div className\="p-3 border-t bg-gray-50"\>  
          \<Button  
            variant\="ghost"  
            onClick\={() \=\> setChatOpen(false)}  
            className\="gap-2 text-gray-500 w-full"  
          \>  
            \<ArrowLeft className\="w-4 h-4" /\> Back to Profile  
          \</Button\>  
        \</div\>  
      \</div\>  
    );  
  }

  return (  
    \<div className\="min-h-screen bg-gradient-to-b from-gray-50 to-white"\>  
      \<AnimatePresence\>  
        {voiceOpen && (  
          \<VoiceCall  
            profile\={profile}  
            onClose\={() \=\> setVoiceOpen(false)}  
            onUpdateProfile\={(updated) \=\> setProfile(updated)}  
          /\>  
        )}  
      \</AnimatePresence\>  
      {/\* Hero Section \*/}  
      \<div className\={\`bg-gradient-to-br \${theme.gradient} pt-8 pb-24 px-4 relative overflow-hidden\`}\>  
        \<div className\="absolute inset-0 opacity-20"\>  
          \<div className\="absolute top-10 left-10 w-40 h-40 bg-white rounded-full blur-3xl" /\>  
          \<div className\="absolute bottom-10 right-10 w-60 h-60 bg-white rounded-full blur-3xl" /\>  
        \</div\>  
        \<div className\="relative max-w-2xl mx-auto"\>  
          \<Button  
            variant\="ghost"  
            onClick\={() \=\> navigate(createPageUrl("Home"))}  
            className\="text-white/80 hover:text-white hover:bg-white/10 gap-2 mb-4"  
          \>  
            \<ArrowLeft className\="w-4 h-4" /\> My Friends  
          \</Button\>  
        \</div\>  
      \</div\>

      {/\* Profile Card \*/}  
      \<div className\="max-w-2xl mx-auto px-4 \-mt-20 relative z-10"\>  
        \<motion.div  
          initial\={{ opacity: 0, y: 20 }}  
          animate\={{ opacity: 1, y: 0 }}  
          className\="bg-white rounded-3xl shadow-xl shadow-gray-200/50 overflow-hidden"  
        \>  
          \<div className\="flex flex-col items-center pt-8 pb-6 px-6"\>  
            {/\* Avatar with pose badge \+ Live indicator \*/}  
            \<div className\="relative"\>  
              \<AvatarDisplay profile\={profile} size\="xl" /\>  
              {/\* Pose badge \*/}  
              \<AnimatePresence mode\="wait"\>  
                \<motion.div  
                  key\={currentPoseIndex}  
                  initial\={{ opacity: 0, scale: 0.7, y: 4 }}  
                  animate\={{ opacity: 1, scale: 1, y: 0 }}  
                  exit\={{ opacity: 0, scale: 0.7 }}  
                  transition\={{ duration: 0.3 }}  
                  className\="absolute \-top-2 \-right-2 bg-white rounded-full px-2 py-0.5 text-xs shadow-md border border-gray-100 font-medium text-gray-600 whitespace-nowrap z-10"  
                \>  
                  {AVATAR\_POSES\[currentPoseIndex\]?.emoji} {AVATAR\_POSES\[currentPoseIndex\]?.label}  
                \</motion.div\>  
              \</AnimatePresence\>  
            \</div\>  
            {/\* Live indicator \*/}  
            \<div className\="flex items-center gap-1.5 mt-5"\>  
              \<span className\="relative flex h-2 w-2"\>  
                \<span className\="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"\>\</span\>  
                \<span className\="relative inline-flex rounded-full h-2 w-2 bg-green-500"\>\</span\>  
              \</span\>  
              \<span className\="text-xs text-gray-400 font-medium"\>Live\</span\>  
            \</div\>  
            \<h1 className\="text-2xl font-bold text-gray-900 mt-2"\>{profile.friend\_name}\</h1\>  
            \<div className\="flex flex-wrap justify-center gap-1.5 mt-2"\>  
              {personalityList(profile).map((p) \=\> (  
                \<Badge key\={p} className\={\`\${theme.badge} border-0 capitalize\`}\>  
                  {p}  
                \</Badge\>  
              ))}  
            \</div\>  
            {profile.bio && (  
              \<p className\="text-gray-500 text-center mt-3 max-w-md text-sm leading-relaxed"\>  
                {profile.bio}  
              \</p\>  
            )}  
          \</div\>

          {/\* Interests \*/}  
          {profile.interests && profile.interests.length \> 0 && (  
            \<div className\="px-6 pb-6"\>  
              \<div className\="flex flex-wrap justify-center gap-2"\>  
                {profile.interests.map((interest) \=\> (  
                  \<span  
                    key\={interest}  
                    className\={\`px-3 py-1 rounded-full text-xs font-medium \${theme.bg} \${theme.text}\`}  
                  \>  
                    {interest}  
                  \</span\>  
                ))}  
              \</div\>  
            \</div\>  
          )}

          {/\* Stats \*/}  
          \<div className\="border-t px-6 py-5"\>  
            \<div className\="grid grid-cols-3 gap-4 text-center"\>  
              \<div\>  
                \<p className\="text-xl font-bold text-gray-900"\>  
                  {(profile.chat\_history \|\| \[\]).filter((m) \=\> m.role \=== "user").length}  
                \</p\>  
                \<p className\="text-xs text-gray-500 mt-1"\>Messages Sent\</p\>  
              \</div\>  
              \<div\>  
                \<p className\="text-xl font-bold text-gray-900 capitalize"\>  
                  {profile.mood \|\| "Happy"}  
                \</p\>  
                \<p className\="text-xs text-gray-500 mt-1"\>Current Mood\</p\>  
              \</div\>  
              \<div\>  
                \<p className\="text-xl font-bold text-gray-900 capitalize"\>  
                  {profile.avatar\_style?.replace("\_", " ")}  
                \</p\>  
                \<p className\="text-xs text-gray-500 mt-1"\>Art Style\</p\>  
              \</div\>  
            \</div\>  
          \</div\>

          {/\* Friend Life Feed \*/}  
          \<FriendLifeFeed profile\={profile} /\>

          {/\* Actions \*/}  
          \<div className\="border-t p-6 space-y-3"\>  
            \<Button  
              onClick\={() \=\> { unlockAudio(); setChatOpen(true); }}  
              className\={\`w-full gap-2 bg-gradient-to-r \${theme.gradient} hover:opacity-90 rounded-xl py-6 text-base\`}  
            \>  
              \<MessageCircle className\="w-5 h-5" /\> Chat with {profile.friend\_name}  
            \</Button\>  
            {isPlus ? (  
              \<Button  
                onClick\={() \=\> { unlockAudio(); setVoiceOpen(true); }}  
                variant\="outline"  
                className\="w-full gap-2 rounded-xl py-6 text-base border-2"  
              \>  
                \<Phone className\="w-5 h-5 text-green-500" /\> Voice Call  
              \</Button\>  
            ) : (  
              \<Link to\="/pricing" className\="block"\>  
                \<Button variant\="outline" className\="w-full gap-2 rounded-xl py-6 text-base border-2 border-amber-200 text-amber-600 hover:bg-amber-50"\>  
                  \<Lock className\="w-4 h-4" /\> Voice Call \<span className\="ml-auto text-xs bg-amber-100 px-2 py-0.5 rounded-full"\>Plus\</span\>  
                \</Button\>  
              \</Link\>  
            )}  
            {isPlus ? (  
              \<Button  
                onClick\={() \=\> { setPendingAppearance(profile.appearance \|\| {}); setPendingTraits(profile.traits \|\| { humor\_styles: \[\], directness: 50, expressiveness: 50, quirks: \[\] }); setPendingVoice(profile.voice\_preference \|\| null); setCustomizeOpen(true); }}  
                variant\="outline"  
                className\="w-full gap-2 rounded-xl py-6 text-base border-2"  
              \>  
                \<Palette className\="w-5 h-5 text-purple-500" /\> Customize Avatar  
              \</Button\>  
            ) : (  
              \<Link to\="/pricing" className\="block"\>  
                \<Button variant\="outline" className\="w-full gap-2 rounded-xl py-6 text-base border-2 border-amber-200 text-amber-600 hover:bg-amber-50"\>  
                  \<Lock className\="w-4 h-4" /\> Customize Avatar \<span className\="ml-auto text-xs bg-amber-100 px-2 py-0.5 rounded-full"\>Plus\</span\>  
                \</Button\>  
              \</Link\>  
            )}  
            \<Button  
              variant\="ghost"  
              onClick\={handleDelete}  
              className\="w-full gap-2 text-red-400 hover:text-red-600 hover:bg-red-50"  
            \>  
              \<Trash2 className\="w-4 h-4" /\> Remove Friend  
            \</Button\>  
          \</div\>

          {/\* Customize Avatar Panel \*/}  
          \<AnimatePresence\>  
            {customizeOpen && (  
              \<motion.div  
                initial\={{ opacity: 0, height: 0 }}  
                animate\={{ opacity: 1, height: "auto" }}  
                exit\={{ opacity: 0, height: 0 }}  
                className\="border-t overflow-hidden"  
              \>  
                \<div className\="p-6 space-y-4"\>  
                  \<h3 className\="font-semibold text-gray-800 text-lg"\>🎨 Customize Avatar\</h3\>  
                  {/\* Tabs \*/}  
                  \<div className\="flex gap-1 bg-gray-100 p-1 rounded-xl"\>  
                    {\["appearance", "traits", "voice"\].map((tab) \=\> (  
                      \<button  
                        key\={tab}  
                        onClick\={() \=\> setCustomizeTab(tab)}  
                        className\={\`flex-1 py-2 rounded-lg text-xs font-medium transition-all capitalize \${customizeTab \=== tab ? "bg-white shadow text-gray-900" : "text-gray-500"}\`}  
                      \>  
                        {tab \=== "voice" ? "🎙 Voice" : tab \=== "traits" ? "🧠 Traits" : "🪞 Look"}  
                      \</button\>  
                    ))}  
                  \</div\>

                  {customizeTab \=== "appearance" && (  
                    \<AppearancePicker appearance\={pendingAppearance} onChange\={setPendingAppearance} /\>  
                  )}  
                  {customizeTab \=== "traits" && (  
                    \<TraitsPicker traits\={pendingTraits} onChange\={setPendingTraits} /\>  
                  )}  
                  {customizeTab \=== "voice" && (  
                    \<VoicePicker selected\={pendingVoice} onChange\={setPendingVoice} gender\={profile.gender} /\>  
                  )}

                  \<div className\="flex gap-3 pt-2"\>  
                    \<Button variant\="ghost" onClick\={() \=\> setCustomizeOpen(false)} className\="flex-1"\>  
                      Cancel  
                    \</Button\>  
                    \<Button  
                      onClick\={handleSaveCustomize}  
                      disabled\={savingAppearance}  
                      className\={\`flex-1 gap-2 bg-gradient-to-r \${theme.gradient} hover:opacity-90\`}  
                    \>  
                      {savingAppearance ? (  
                        \<\>\<Loader2 className\="w-4 h-4 animate-spin" /\> Saving...\</\>  
                      ) : customizeTab \=== "voice" ? (  
                        "Save Voice"  
                      ) : (  
                        "Save & Regenerate Avatar"  
                      )}  
                    \</Button\>  
                  \</div\>  
                \</div\>  
              \</motion.div\>  
            )}  
          \</AnimatePresence\>  
        \</motion.div\>  
      \</div\>

      \<div className\="h-16" /\>  
    \</div\>  
  );  
}

import React, { useState, useEffect, useRef, useCallback } from "react";  
import { base44 } from "@/api/base44Client";  
import { Link } from "react-router-dom";  
import { createPageUrl } from "@/utils";  
import { Button } from "@/components/ui/button";  
import { Plus, Users, RefreshCw, Lock } from "lucide-react";  
import { motion, AnimatePresence } from "framer-motion";  
import AvatarDisplay from "../components/avatar/AvatarDisplay";  
import CheckInNudge, { getInactiveProfiles } from "../components/nudge/CheckInNudge";  
import UpgradeModal from "../components/subscription/UpgradeModal";  
import { useSubscription } from "@/hooks/useSubscription";  
import { personalityText } from "@/lib/personality";

const PULL\_THRESHOLD \= 70;

export default function Home() {  
  const \[profiles, setProfiles\] \= useState(\[\]);  
  const \[moodLogs, setMoodLogs\] \= useState(\[\]);  
  const \[loading, setLoading\] \= useState(true);  
  const \[refreshing, setRefreshing\] \= useState(false);  
  const \[pullY, setPullY\] \= useState(0);  
  const \[pulling, setPulling\] \= useState(false);  
  const touchStartY \= useRef(null);  
  const containerRef \= useRef(null);  
  const \[nudgeProfile, setNudgeProfile\] \= useState(null);  
  const \[nudgeDismissed, setNudgeDismissed\] \= useState(false);  
  const \[showUpgrade, setShowUpgrade\] \= useState(false);  
  const { plan, isPro, isPlus } \= useSubscription();  
  const friendLimit \= isPro ? Infinity : isPlus ? 3 : 1;

  const loadProfiles \= useCallback(async () \=\> {  
    const user \= await base44.auth.me();  
    const \[data, logs\] \= await Promise.all(\[  
      base44.entities.AvatarProfile.filter({ created\_by\_id: user.id }, "-created\_date"),  
      base44.entities.MoodLog.filter({ created\_by\_id: user.id }),  
    \]);  
    setProfiles(data);  
    setMoodLogs(logs);  
    if (\!nudgeDismissed) {  
      const inactive \= getInactiveProfiles(data, logs);  
      setNudgeProfile(inactive\[0\] \|\| null);  
    }  
  }, \[nudgeDismissed\]);

  useEffect(() \=\> {  
    loadProfiles().then(() \=\> setLoading(false));

  }, \[\]);

  // Pull-to-refresh handlers  
  const handleTouchStart \= (e) \=\> {  
    if (containerRef.current?.scrollTop \=== 0) {  
      touchStartY.current \= e.touches\[0\].clientY;  
    }  
  };

  const handleTouchMove \= (e) \=\> {  
    if (touchStartY.current \=== null) return;  
    const dy \= e.touches\[0\].clientY \- touchStartY.current;  
    if (dy \> 0 && containerRef.current?.scrollTop \=== 0) {  
      setPulling(true);  
      setPullY(Math.min(dy, PULL\_THRESHOLD \* 1.5));  
    }  
  };

  const handleTouchEnd \= async () \=\> {  
    if (pullY \>= PULL\_THRESHOLD && \!refreshing) {  
      setRefreshing(true);  
      setPullY(0);  
      setPulling(false);  
      touchStartY.current \= null;  
      await loadProfiles();  
      setRefreshing(false);  
    } else {  
      setPullY(0);  
      setPulling(false);  
      touchStartY.current \= null;  
    }  
  };

  return (  
    \<div  
      ref\={containerRef}  
      className\="min-h-screen bg-gradient-to-br from-violet-50 via-white to-purple-50 overflow-auto"  
      onTouchStart\={handleTouchStart}  
      onTouchMove\={handleTouchMove}  
      onTouchEnd\={handleTouchEnd}  
    \>  
      {/\* Pull-to-refresh indicator \*/}  
      \<AnimatePresence\>  
        {(pulling \|\| refreshing) && (  
          \<motion.div  
            initial\={{ opacity: 0, height: 0 }}  
            animate\={{ opacity: 1, height: pullY \> 0 ? pullY : 48 }}  
            exit\={{ opacity: 0, height: 0 }}  
            className\="flex items-center justify-center overflow-hidden"  
          \>  
            \<RefreshCw className\={\`w-5 h-5 text-purple-500 \${refreshing ? "animate-spin" : ""}\`} /\>  
          \</motion.div\>  
        )}  
      \</AnimatePresence\>  
      {/\* Check-in nudge \*/}  
      {nudgeProfile && \!nudgeDismissed && (  
        \<CheckInNudge  
          profile\={nudgeProfile}  
          onDismiss\={() \=\> { setNudgeDismissed(true); setNudgeProfile(null); }}  
        /\>  
      )}

      \<div className\="max-w-4xl mx-auto px-4 py-8"\>  
        {/\* Hero \*/}  
        \<motion.div  
          initial\={{ opacity: 0, y: 20 }}  
          animate\={{ opacity: 1, y: 0 }}  
          className\="text-center mb-12"  
        \>  
          \<h1 className\="text-4xl md:text-5xl font-bold text-gray-900 tracking-tight leading-tight"\>  
            Meet Your{" "}  
            \<span className\="bg-gradient-to-r from-violet-600 via-purple-500 to-fuchsia-500 bg-clip-text text-transparent"\>  
              Friends  
            \</span\>  
          \</h1\>  
          \<p className\="text-gray-400 mt-3 text-base max-w-sm mx-auto"\>  
            Unique companions with real personalities — always here for you.  
          \</p\>

        \</motion.div\>

        {loading ? (  
          \<div className\="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6"\>  
            {\[1, 2, 3\].map((i) \=\> (  
              \<div key\={i} className\="bg-white rounded-3xl p-8 animate-pulse"\>  
                \<div className\="w-24 h-24 rounded-full bg-gray-200 mx-auto" /\>  
                \<div className\="h-5 bg-gray-200 rounded w-24 mx-auto mt-4" /\>  
                \<div className\="h-4 bg-gray-100 rounded w-32 mx-auto mt-3" /\>  
              \</div\>  
            ))}  
          \</div\>  
        ) : profiles.length \=== 0 ? (  
          \<motion.div  
            initial\={{ opacity: 0, y: 20 }}  
            animate\={{ opacity: 1, y: 0 }}  
            transition\={{ delay: 0.2 }}  
            className\="text-center py-20"  
          \>  
            \<div className\="w-24 h-24 bg-purple-100 rounded-full flex items-center justify-center mx-auto mb-6"\>  
              \<Users className\="w-10 h-10 text-purple-500" /\>  
            \</div\>  
            \<h2 className\="text-xl font-semibold text-gray-900 mb-2"\>No friends yet\</h2\>  
            \<p className\="text-gray-500 mb-8"\>Create your first companion to get started\!\</p\>  
            \<Link to\={createPageUrl("CreateFriend")}\>  
              \<Button className\="gap-2 bg-purple-600 hover:bg-purple-700 rounded-full px-8 py-6 text-base"\>  
                \<Plus className\="w-5 h-5" /\> Create Your First Friend  
              \</Button\>  
            \</Link\>  
          \</motion.div\>  
        ) : (  
          \<\>  
            \<div className\="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6"\>  
              {profiles.map((profile, i) \=\> (  
                \<motion.div  
                  key\={profile.id}  
                  initial\={{ opacity: 0, y: 20 }}  
                  animate\={{ opacity: 1, y: 0 }}  
                  transition\={{ delay: i \* 0.1 }}  
                \>  
                  \<Link to\={createPageUrl("FriendProfile") \+ \`?id=\${profile.id}\`}\>  
                    \<div className\="bg-white rounded-3xl p-8 shadow-sm hover:shadow-xl hover:shadow-purple-100/50 transition-all duration-300 cursor-pointer group border border-gray-100"\>  
                      \<div className\="flex justify-center"\>  
                        \<AvatarDisplay profile\={profile} size\="lg" /\>  
                      \</div\>  
                      \<div className\="text-center mt-5"\>  
                        \<h3 className\="font-bold text-gray-900 text-lg group-hover:text-purple-600 transition-colors"\>  
                          {profile.friend\_name}  
                        \</h3\>  
                        \<p className\="text-sm text-gray-400 mt-1 capitalize"\>  
                          {personalityText(profile)} · {profile.avatar\_style?.replace("\_", " ")}  
                        \</p\>  
                        {profile.bio && (  
                          \<p className\="text-xs text-gray-400 mt-3 line-clamp-2"\>  
                            {profile.bio}  
                          \</p\>  
                        )}  
                        \<div className\="mt-4 flex flex-wrap justify-center gap-1.5"\>  
                          {(profile.interests \|\| \[\]).slice(0, 3).map((interest) \=\> (  
                            \<span  
                              key\={interest}  
                              className\="px-2 py-0.5 bg-gray-100 text-gray-500 rounded-full text-xs"  
                            \>  
                              {interest}  
                            \</span\>  
                          ))}  
                        \</div\>  
                      \</div\>  
                    \</div\>  
                  \</Link\>  
                \</motion.div\>  
              ))}

              {/\* Create New Card \*/}  
              \<motion.div  
                initial\={{ opacity: 0, y: 20 }}  
                animate\={{ opacity: 1, y: 0 }}  
                transition\={{ delay: profiles.length \* 0.1 }}  
              \>  
                {profiles.length \< friendLimit ? (  
                  \<Link to\={createPageUrl("CreateFriend")}\>  
                    \<div className\="bg-white/50 rounded-3xl p-8 border-2 border-dashed border-gray-200 hover:border-purple-300 hover:bg-purple-50/50 transition-all duration-300 cursor-pointer flex flex-col items-center justify-center min-h-\[300px\] group"\>  
                      \<div className\="w-16 h-16 rounded-full bg-gray-100 group-hover:bg-purple-100 flex items-center justify-center transition-colors"\>  
                        \<Plus className\="w-6 h-6 text-gray-400 group-hover:text-purple-500 transition-colors" /\>  
                      \</div\>  
                      \<p className\="mt-4 font-medium text-gray-400 group-hover:text-purple-600 transition-colors"\>  
                        Create New Friend  
                      \</p\>  
                      {friendLimit \< Infinity && (  
                        \<p className\="mt-1 text-xs text-gray-400"\>{profiles.length}/{friendLimit} used\</p\>  
                      )}  
                    \</div\>  
                  \</Link\>  
                ) : (  
                  \<div  
                    onClick\={() \=\> setShowUpgrade(true)}  
                    className\="bg-white/50 rounded-3xl p-8 border-2 border-dashed border-amber-200 hover:border-amber-300 hover:bg-amber-50/30 transition-all duration-300 cursor-pointer flex flex-col items-center justify-center min-h-\[300px\] group"  
                  \>  
                    \<div className\="w-16 h-16 rounded-full bg-amber-100 group-hover:bg-amber-200 flex items-center justify-center transition-colors"\>  
                      \<Lock className\="w-6 h-6 text-amber-500" /\>  
                    \</div\>  
                    \<p className\="mt-4 font-medium text-amber-600"\>Create More Friends\</p\>  
                    \<p className\="mt-1 text-xs text-amber-400 text-center"\>  
                      {plan \=== "plus" ? "Upgrade to Pro for unlimited" : "Upgrade to Plus or Pro"}  
                    \</p\>  
                  \</div\>  
                )}  
              \</motion.div\>  
            \</div\>  
          \</\>  
        )}  
      \</div\>  
      \<UpgradeModal open\={showUpgrade} onClose\={() \=\> setShowUpgrade(false)} /\>  
    \</div\>  
  );  
}

import React, { useState } from "react";  
import { Link } from "react-router-dom";  
import { base44 } from "@/api/base44Client";  
import { Button } from "@/components/ui/button";  
import { Input } from "@/components/ui/input";  
import { Label } from "@/components/ui/label";  
import { LogIn, Mail, Lock, Loader2 } from "lucide-react";  
import AuthLayout from "@/components/AuthLayout";  
import GoogleIcon from "@/components/GoogleIcon";

export default function Login() {  
  const \[email, setEmail\] \= useState("");  
  const \[password, setPassword\] \= useState("");  
  const \[error, setError\] \= useState("");  
  const \[loading, setLoading\] \= useState(false);

  const handleSubmit \= async (e) \=\> {  
    e.preventDefault();  
    setError("");  
    setLoading(true);  
    try {  
      await base44.auth.loginViaEmailPassword(email, password);  
      window.location.href \= "/";  
    } catch (err) {  
      setError(err.message \|\| "Invalid email or password");  
    } finally {  
      setLoading(false);  
    }  
  };

  const handleGoogle \= () \=\> {  
    base44.auth.loginWithProvider("google", "/");  
  };

  const handleMicrosoft \= () \=\> {  
    base44.auth.loginWithProvider("microsoft", "/");  
  };

  return (  
    \<AuthLayout  
      icon\={LogIn}  
      title\="Welcome back"  
      subtitle\="Log in to your account"  
      footer\={  
        \<\>  
          Don't have an account?{" "}  
          \<Link to\="/register" className\="text-primary font-medium hover:underline"\>  
            Create one  
          \</Link\>  
        \</\>  
      }  
    \>  
      \<Button  
        variant\="outline"  
        className\="w-full h-12 text-sm font-medium mb-3"  
        onClick\={handleGoogle}  
      \>  
        \<GoogleIcon className\="w-5 h-5 mr-2" /\>  
        Continue with Google  
      \</Button\>  
      \<Button  
        variant\="outline"  
        className\="w-full h-12 text-sm font-medium mb-6"  
        onClick\={handleMicrosoft}  
      \>  
        \<svg className\="w-5 h-5 mr-2" viewBox\="0 0 21 21" xmlns\="http\://www\.w3.org/2000/svg"\>  
          \<rect x\="1" y\="1" width\="9" height\="9" fill\="\#f25022"/\>  
          \<rect x\="11" y\="1" width\="9" height\="9" fill\="\#7fba00"/\>  
          \<rect x\="1" y\="11" width\="9" height\="9" fill\="\#00a4ef"/\>  
          \<rect x\="11" y\="11" width\="9" height\="9" fill\="\#ffb900"/\>  
        \</svg\>  
        Continue with Microsoft  
      \</Button\>

      \<div className\="relative mb-6"\>  
        \<div className\="absolute inset-0 flex items-center"\>  
          \<div className\="w-full border-t border-border" /\>  
        \</div\>  
        \<div className\="relative flex justify-center text-xs uppercase"\>  
          \<span className\="bg-card px-3 text-muted-foreground"\>or\</span\>  
        \</div\>  
      \</div\>

      {error && (  
        \<div className\="mb-4 p-3 rounded-lg bg-destructive/10 text-destructive text-sm"\>  
          {error}  
        \</div\>  
      )}

      \<form onSubmit\={handleSubmit} className\="space-y-4"\>  
        \<div className\="space-y-2"\>  
          \<Label htmlFor\="email"\>Email\</Label\>  
          \<div className\="relative"\>  
            \<Mail className\="absolute left-3 top-1/2 \-translate-y-1/2 w-4 h-4 text-muted-foreground" aria\-hidden\="true" /\>  
            \<Input  
              id\="email"  
              type\="email"  
              autoComplete\="email"  
              autoFocus  
              placeholder\="you@example.com"  
              value\={email}  
              onChange\={(e) \=\> setEmail(e.target.value)}  
              className\="pl-10 h-12"  
              required  
            /\>  
          \</div\>  
        \</div\>  
        \<div className\="space-y-2"\>  
          \<div className\="flex items-center justify-between"\>  
            \<Label htmlFor\="password"\>Password\</Label\>  
            \<Link to\="/forgot-password" className\="text-xs text-primary hover:underline"\>  
              Forgot password?  
            \</Link\>  
          \</div\>  
          \<div className\="relative"\>  
            \<Lock className\="absolute left-3 top-1/2 \-translate-y-1/2 w-4 h-4 text-muted-foreground" aria\-hidden\="true" /\>  
            \<Input  
              id\="password"  
              type\="password"  
              autoComplete\="current-password"  
              placeholder\="••••••••"  
              value\={password}  
              onChange\={(e) \=\> setPassword(e.target.value)}  
              className\="pl-10 h-12"  
              required  
            /\>  
          \</div\>  
        \</div\>  
        \<Button type\="submit" className\="w-full h-12 font-medium" disabled\={loading}\>  
          {loading ? (  
            \<\>  
              \<Loader2 className\="w-4 h-4 mr-2 animate-spin" /\>  
              Logging in...  
            \</\>  
          ) : (  
            "Log in"  
          )}  
        \</Button\>  
      \</form\>  
    \</AuthLayout\>  
  );  
}

import React, { useEffect, useState } from "react";  
import { appParams } from "@/lib/app-params";  
import { Button } from "@/components/ui/button";  
import { ShieldCheck, Loader2 } from "lucide-react";  
import AuthLayout from "@/components/AuthLayout";

// App-side OAuth consent page for the app's MCP server. The platform redirects  
// AI clients here (see base44/mcp/config.json \`consent\_path\`) with an opaque  
// \`ctx\` handle — the authorization request itself lives on the server. This page  
// gates on the app-user session, fetches the display info for that handle, shows  
// the categories of access being granted, and posts the approve/deny decision.  
// Do not change the fetch calls, headers, or the \`ctx\` handle handling — styling  
// and copy are safe to edit.  
export default function OAuthConsent() {  
  const ctx \= new URLSearchParams(window.location.search).get("ctx");  
  const \[info, setInfo\] \= useState(null);  
  const \[checking, setChecking\] \= useState(true);  
  const \[submitting, setSubmitting\] \= useState(false);  
  const \[decided, setDecided\] \= useState("");  
  const \[error, setError\] \= useState("");  
  const \[reconnect, setReconnect\] \= useState("");

  useEffect(() \=\> {  
    (async () \=\> {  
      let redirecting \= false;  
      try {  
        if (\!ctx) {  
          setError("This authorization link is invalid or has expired.");  
          return;  
        }  
        // Resolve the handle first: a dead handle must never render  
        // approve/deny, and the response carries the app's configured login  
        // route for the signed-out redirect below. Send the session (cookie \+  
        // bearer token) so the server can list the granted tools for a  
        // signed-in user — the same auth the approve/deny call sends; without  
        // it the display request is anonymous and shows no tools.  
        const infoHeaders \= {};  
        if (appParams.token) infoHeaders.Authorization \= "Bearer " \+ appParams.token;  
        const res \= await fetch(  
          \`/api/apps/\${appParams.appId}/mcp/consent-info?handle=\${encodeURIComponent(ctx)}\`,  
          { credentials: "include", headers: infoHeaders },  
        );  
        if (\!res.ok) {  
          setError("This authorization link is invalid or has expired.");  
          return;  
        }  
        const data \= await res.json();  
        // Gate on the server's auth result, NOT base44.auth.isAuthenticated():  
        // the SDK check runs the bearer path, so a cookie-only session (platform  
        // login/SSO, or a private app with a stale localStorage token) would read  
        // as signed-out and redirect — even though /consent-info just  
        // authenticated this same request via its cookie fallback. data.authenticated  
        // keeps the redirect decision in agreement with what the server returned.  
        if (\!data.authenticated) {  
          // The short handle rides back in returnTo; login\_path is  
          // owner-configured and validated server-side as a same-origin path.  
          // Send from\_url too: a custom-auth app coerced to platform auth (e.g.  
          // public\_without\_login under workspace SSO) serves the platform login,  
          // which honors from\_url rather than returnTo. Rebuild the query from  
          // \`ctx\` alone — never forward window.location.search raw: the platform  
          // resume returns from\_url verbatim, so crafted extras on the consent  
          // link (app\_base\_url, access\_token, …) would ride through the login  
          // round-trip and app-params.js would persist them into the freshly  
          // authenticated session.  
          const returnTo \=  
            window.location.pathname \+ "?ctx=" \+ encodeURIComponent(ctx);  
          const encoded \= encodeURIComponent(returnTo);  
          redirecting \= true; // keep the spinner while the browser navigates  
          window.location.href \=  
            (data.login\_path \|\| "/login") \+ "?returnTo=" \+ encoded \+ "\&from\_url=" \+ encoded;  
          return;  
        }  
        setInfo(data);  
      } catch (e) {  
        setError("Could not load this authorization request. Please try again.");  
      } finally {  
        if (\!redirecting) setChecking(false);  
      }  
    })();  
  }, \[ctx\]);

  const respond \= async (action) \=\> {  
    setSubmitting(true);  
    setError("");  
    try {  
      const headers \= { "Content-Type": "application/json" };  
      // Cookie-backed sessions carry no token; sending "Bearer null" would  
      // shadow the valid cookie, so add the header only when a token exists.  
      if (appParams.token) headers.Authorization \= "Bearer " \+ appParams.token;  
      const res \= await fetch(\`/api/apps/\${appParams.appId}/mcp/authorize-grant\`, {  
        method: "POST",  
        credentials: "include",  
        headers,  
        body: JSON.stringify({ ctx, action }),  
      });  
      if (\!res.ok) {  
        // 401 \= the session expired before the (single-use, still-unconsumed)  
        // handle was spent; retrying the same controls re-sends the dead session  
        // forever. Send the user back through login preserving \`ctx\` — the same  
        // redirect the initial signed-out path uses — so they can return and  
        // approve the still-valid handle.  
        if (res.status \=== 401) {  
          const returnTo \= window.location.pathname \+ "?ctx=" \+ encodeURIComponent(ctx);  
          const encoded \= encodeURIComponent(returnTo);  
          window.location.href \=  
            ((info && info.login\_path) \|\| "/login") \+ "?returnTo=" \+ encoded \+ "\&from\_url=" \+ encoded;  
          return;  
        }  
        // These all come AFTER the single-use handle is atomically consumed  
        // (409 tool set changed; 403 host/resource/app mismatch; 404 access  
        // gone; 400 malformed/handle already used), so retrying can only 404\.  
        // Show a terminal reconnect state, not an impossible "try again".  
        if (\[400, 403, 404, 409\].includes(res.status)) {  
          let detail \= "";  
          try { detail \= (await res.json()).detail; } catch (\_) { /\* keep default \*/ }  
          setReconnect(detail \|\| "This authorization can no longer be completed. Reconnect from your AI client to try again.");  
          setSubmitting(false);  
          return;  
        }  
        throw new Error("Could not complete authorization. Please try again.");  
      }  
      const data \= await res.json();  
      window.location.href \= data.redirect\_url;  
      if (\!/^https?:/i.test(data.redirect\_url)) {  
        // Custom-scheme redirect (native AI clients, e.g. cursor://): browsers  
        // may block or not visibly navigate, so show a terminal state instead  
        // of an eternal spinner.  
        setDecided(action);  
        setSubmitting(false);  
      }  
    } catch (e) {  
      setError(e.message);  
      setSubmitting(false);  
    }  
  };

  if (checking) {  
    return (  
      \<AuthLayout icon\={ShieldCheck} title\="Authorize access"\>  
        \<div className\="flex items-center justify-center py-6 text-muted-foreground"\>  
          \<Loader2 className\="w-5 h-5 mr-2 animate-spin" aria\-hidden\="true" /\>  
          Loading…  
        \</div\>  
      \</AuthLayout\>  
    );  
  }

  const client \= (info && info.client\_name) \|\| "An AI client";  
  const appName \= (info && info.app\_name) \|\| "this app";

  if (decided) {  
    return (  
      \<AuthLayout  
        icon\={ShieldCheck}  
        title\={decided \=== "approve" ? "Access granted" : "Access denied"}  
        subtitle\={\`You can return to \${client} and close this window.\`}  
      /\>  
    );  
  }

  // Terminal: the authorization request is no longer valid (tool set changed \+  
  // handle consumed). Retrying can't succeed, so show reconnect guidance with  
  // no approve/deny controls.  
  if (reconnect) {  
    return (  
      \<AuthLayout icon\={ShieldCheck} title\="Reconnect required"\>  
        \<div className\="p-3 rounded-lg bg-destructive/10 text-destructive text-sm"\>  
          {reconnect}  
        \</div\>  
      \</AuthLayout\>  
    );  
  }

  // No consent details means nothing trustworthy to approve: a failed  
  // consent-info load (expired handle, rate limit, transient error) renders  
  // the error alone, never the approve/deny controls.  
  if (error && \!info) {  
    return (  
      \<AuthLayout icon\={ShieldCheck} title\="Authorize access"\>  
        \<div className\="p-3 rounded-lg bg-destructive/10 text-destructive text-sm"\>  
          {error}  
        \</div\>  
      \</AuthLayout\>  
    );  
  }

  const tools \= Array.isArray(info.tools) ? info.tools : \[\];

  return (  
    \<AuthLayout  
      icon\={ShieldCheck}  
      title\="Authorize access"  
      subtitle\={\`\${client} wants to access \${appName} on your behalf\`}  
    \>  
      {error && (  
        \<div className\="mb-4 p-3 rounded-lg bg-destructive/10 text-destructive text-sm"\>  
          {error}  
        \</div\>  
      )}

      \<p className\="text-sm font-medium text-foreground mb-2"\>  
        {tools.length ? \`It will be able to use these tools in \${appName}:\` : "No tools requested"}  
      \</p\>  
      {tools.length \> 0 && (  
        \<ul className\="space-y-2 text-sm mb-6"\>  
          {tools.map((tool) \=\> (  
            \<li key\={tool.name} className\="flex flex-col"\>  
              \<span className\="text-foreground font-medium"\>  
                {tool.title \|\| tool.name}  
              \</span\>  
              {tool.description && (  
                \<span className\="text-muted-foreground"\>{tool.description}\</span\>  
              )}  
            \</li\>  
          ))}  
        \</ul\>  
      )}

      \<div className\="flex gap-3"\>  
        \<Button  
          variant\="outline"  
          className\="flex-1 h-12 font-medium"  
          disabled\={submitting}  
          onClick\={() \=\> respond("deny")}  
        \>  
          Deny  
        \</Button\>  
        \<Button  
          className\="flex-1 h-12 font-medium"  
          disabled\={submitting}  
          onClick\={() \=\> respond("approve")}  
        \>  
          {submitting ? \<Loader2 className\="w-4 h-4 mr-2 animate-spin" /\> : null}  
          Approve  
        \</Button\>  
      \</div\>  
    \</AuthLayout\>  
  );  
}

import React, { useState } from "react";  
import { useNavigate } from "react-router-dom";  
import { base44 } from "@/api/base44Client";  
import { Button } from "@/components/ui/button";  
import { Check, AlertCircle } from "lucide-react";

const plans \= \[  
  {  
    name: "Basic",  
    planKey: null,  
    monthly: 0,  
    yearly: 0,  
    features: \["1 Virtual friend", "Basic chat", "Basic mood logging"\],  
    cta: "Free forever",  
    free: true,  
  },  
  {  
    name: "Plus",  
    planKey: "plus",  
    monthly: 5,  
    yearly: 54,  
    features: \[  
      "Up to 3 Virtual friends",  
      "Voice calls",  
      "Mood trend graphs",  
      "Avatar appearance customization",  
      "Personality & trait tuning",  
    \],  
    cta: "Get Plus",  
  },  
  {  
    name: "Pro",  
    planKey: "pro",  
    monthly: 10,  
    yearly: 108,  
    features: \[  
      "Unlimited Virtual friends",  
      "All Plus features",  
      "Custom voice preferences",  
      "Priority Virtual responses",  
      "Early access to new features",  
    \],  
    cta: "Get Pro",  
    highlight: true,  
  },  
\];

export default function Pricing() {  
  const \[interval, setInterval\] \= useState("monthly");  
  const \[loading, setLoading\] \= useState(null);  
  const \[error, setError\] \= useState(null);  
  const navigate \= useNavigate();

  const isYearly \= interval \=== "yearly";

  const handleCheckout \= async (plan) \=\> {  
    if (plan.free \|\| loading) return;  
    setError(null);  
    setLoading(plan.name);

    // Stripe Checkout must run as a top-level page: open a tab on the click when  
    // the app is framed, otherwise navigate the current page.  
    const isFramed \= window.self \!== window.top;  
    const checkoutTab \= isFramed ? window.open("", "\_blank") : null;  
    if (isFramed && \!checkoutTab) {  
      setLoading(null);  
      setError("Allow popups to continue to checkout.");  
      return;  
    }  
    if (checkoutTab) checkoutTab.opener \= null;

    try {  
      const res \= await base44.functions.invoke("createCheckoutSession", {  
        plan: plan.planKey,  
        interval,  
      });  
      const url \= res.data?.url;  
      if (\!url) throw new Error(res.data?.error \|\| "Could not start checkout.");

      if (checkoutTab) {  
        checkoutTab.location.replace(url);  
        setLoading(null);  
      } else {  
        window.location.assign(url);  
      }  
    } catch (err) {  
      checkoutTab?.close();  
      setLoading(null);  
      if (err?.response?.status \=== 401) {  
        navigate("/login");  
        return;  
      }  
      setError(err?.response?.data?.error \|\| err?.message \|\| "Could not start checkout. Please try again.");  
    }  
  };

  return (  
    \<div className\="min-h-screen bg-gradient-to-b from-purple-50 to-white dark:from-gray-900 dark:to-gray-800 py-16 px-4"\>  
      \<div className\="max-w-5xl mx-auto"\>  
        \<div className\="text-center mb-8"\>  
          \<h1 className\="text-4xl font-bold text-gray-900 dark:text-white mb-3"\>Choose Your Plan\</h1\>  
          \<p className\="text-gray-500 dark:text-gray-400"\>Unlock deeper connections with your Virtual friends\</p\>  
        \</div\>

        {/\* Billing period toggle \*/}  
        \<div className\="flex justify-center mb-10"\>  
          \<div className\="inline-flex items-center gap-1 p-1 rounded-full bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-sm"\>  
            \<button  
              onClick\={() \=\> setInterval("monthly")}  
              className\={\`px-5 py-2 rounded-full text-sm font-semibold transition-colors no-min-h \${  
                \!isYearly  
                  ? "bg-purple-600 text-white"  
                  : "text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white"  
              }\`}  
            \>  
              Monthly  
            \</button\>  
            \<button  
              onClick\={() \=\> setInterval("yearly")}  
              className\={\`px-5 py-2 rounded-full text-sm font-semibold transition-colors no-min-h flex items-center gap-2 \${  
                isYearly  
                  ? "bg-purple-600 text-white"  
                  : "text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white"  
              }\`}  
            \>  
              Yearly  
              \<span  
                className\={\`text-\[11px\] font-bold px-2 py-0.5 rounded-full \${  
                  isYearly ? "bg-white/20 text-white" : "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300"  
                }\`}  
              \>  
                Save 10%  
              \</span\>  
            \</button\>  
          \</div\>  
        \</div\>

        {error && (  
          \<div className\="flex items-start gap-2 max-w-md mx-auto mb-6 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 px-4 py-3 text-sm text-red-600 dark:text-red-300"\>  
            \<AlertCircle className\="w-4 h-4 mt-0.5 shrink-0" /\>  
            \<p\>{error}\</p\>  
          \</div\>  
        )}

        \<div className\="grid grid-cols-1 md:grid-cols-3 gap-6"\>  
          {plans.map((plan) \=\> {  
            const price \= isYearly ? plan.yearly : plan.monthly;  
            const fullYearly \= plan.monthly \* 12;  
            return (  
              \<div  
                key\={plan.name}  
                className\={\`rounded-2xl p-6 border flex flex-col \${  
                  plan.highlight  
                    ? "border-purple-500 bg-purple-600 text-white shadow-xl md:scale-105"  
                    : "border-gray-200 bg-white dark:bg-gray-800 dark:border-gray-700"  
                }\`}  
              \>  
                \<div className\="mb-6"\>  
                  \<h2 className\={\`text-xl font-bold mb-1 \${plan.highlight ? "text-white" : "text-gray-900 dark:text-white"}\`}\>  
                    {plan.name}  
                  \</h2\>  
                  \<div className\="flex items-baseline gap-1"\>  
                    \<span className\={\`text-3xl font-extrabold \${plan.highlight ? "text-white" : "text-gray-900 dark:text-white"}\`}\>  
                      \${price}  
                    \</span\>  
                    \<span className\={\`text-sm \${plan.highlight ? "text-purple-200" : "text-gray-400"}\`}\>  
                      /{plan.free ? "forever" : isYearly ? "year" : "month"}  
                    \</span\>  
                    {\!plan.free && isYearly && (  
                      \<span className\={\`text-sm line-through ml-1 \${plan.highlight ? "text-purple-300" : "text-gray-400"}\`}\>  
                        \${fullYearly}  
                      \</span\>  
                    )}  
                  \</div\>  
                  \<p className\={\`text-xs mt-1 \${plan.highlight ? "text-purple-200" : "text-gray-400"}\`}\>  
                    {plan.free  
                      ? "No credit card required"  
                      : isYearly  
                      ? \`Billed yearly — 10% off (\$\${fullYearly \- price} saved)\`  
                      : "Billed monthly"}  
                  \</p\>  
                \</div\>

                \<ul className\="space-y-2 mb-8 flex-1"\>  
                  {plan.features.map((f) \=\> (  
                    \<li key\={f} className\="flex items-center gap-2 text-sm"\>  
                      \<Check className\={\`w-4 h-4 \${plan.highlight ? "text-purple-200" : "text-purple-500"}\`} /\>  
                      \<span className\={plan.highlight ? "text-purple-100" : "text-gray-600 dark:text-gray-300"}\>{f}\</span\>  
                    \</li\>  
                  ))}  
                \</ul\>

                \<Button  
                  disabled\={plan.free \|\| loading \=== plan.name}  
                  onClick\={() \=\> handleCheckout(plan)}  
                  className\={\`w-full \${  
                    plan.highlight  
                      ? "bg-white text-purple-600 hover:bg-purple-50"  
                      : plan.free  
                      ? "bg-gray-100 text-gray-400 cursor-not-allowed"  
                      : "bg-purple-600 text-white hover:bg-purple-700"  
                  }\`}  
                \>  
                  {loading \=== plan.name ? "Opening checkout..." : plan.cta}  
                \</Button\>  
              \</div\>  
            );  
          })}  
        \</div\>

        \<p className\="text-center text-sm text-gray-400 mt-8"\>  
          Secure checkout with Stripe. Cancel anytime. No hidden fees.  
        \</p\>  
      \</div\>  
    \</div\>  
  );  
}

import React from "react";

const Section \= ({ num, title, children }) \=\> (  
  \<div\>  
    \<h2 className\="font-semibold text-base text-gray-900 dark:text-white mb-2"\>{num}. {title}\</h2\>  
    \<div className\="space-y-2"\>{children}\</div\>  
  \</div\>  
);

export default function Privacy() {  
  return (  
    \<div className\="max-w-2xl mx-auto px-4 py-12 text-gray-700 dark:text-gray-300"\>  
      \<h1 className\="text-3xl font-bold mb-2 text-gray-900 dark:text-white"\>Privacy Policy\</h1\>  
      \<p className\="text-sm text-gray-400 mb-8"\>Last updated: May 8, 2026\</p\>

      \<section className\="space-y-8 text-sm leading-relaxed"\>

        \<div\>  
          \<p\>Virtual Friend Zone ("we," "us," or "our") is committed to protecting your privacy. This Privacy Policy explains how we collect, use, disclose, and safeguard your personal information when you use our Service. It is designed to comply with applicable privacy laws including Canada's \<em\>Personal Information Protection and Electronic Documents Act (PIPEDA)\</em\> and provincial privacy legislation, the United States' applicable state and federal privacy laws (including the California Consumer Privacy Act / CPRA), the European Union's General Data Protection Regulation (GDPR), the UK GDPR, and Australia's Privacy Act 1988.\</p\>  
          \<p\>By using Virtual Friend Zone, you consent to the practices described in this Policy. If you do not agree, please discontinue use of the Service.\</p\>  
        \</div\>

        \<Section num\="1" title\="Information We Collect"\>  
          \<p\>\<strong\>Information you provide directly:\</strong\>\</p\>  
          \<ul className\="list-disc list-inside space-y-1 pl-2"\>  
            \<li\>Account registration data: name, email address, and password.\</li\>  
            \<li\>Profile information: display name, bio, location, website, social media links, and avatar preferences.\</li\>  
            \<li\>Content you create: chat messages, mood logs, notes, and AI companion configurations.\</li\>  
            \<li\>Payment information: billing address and payment card details (processed and stored securely by our payment processor, Stripe; we do not store full card numbers).\</li\>  
            \<li\>Communications with us: support requests and feedback.\</li\>  
          \</ul\>  
          \<p\>\<strong\>Information collected automatically:\</strong\>\</p\>  
          \<ul className\="list-disc list-inside space-y-1 pl-2"\>  
            \<li\>Usage data: pages viewed, features used, session duration, and interaction logs.\</li\>  
            \<li\>Device data: IP address, browser type, operating system, and device identifiers.\</li\>  
            \<li\>Cookies and similar technologies: see our Cookie Policy for details.\</li\>  
          \</ul\>  
          \<p\>\<strong\>Information from third parties:\</strong\> We may receive information from authentication providers or payment processors to verify your identity or process transactions.\</p\>  
        \</Section\>

        \<Section num\="2" title\="Legal Basis for Processing (Canada, EU/UK, and Other Jurisdictions)"\>  
          \<p\>We process your personal information on the following legal bases:\</p\>  
          \<ul className\="list-disc list-inside space-y-1 pl-2"\>  
            \<li\>\<strong\>Contract performance:\</strong\> To create and manage your account and deliver the Service you have subscribed to.\</li\>  
            \<li\>\<strong\>Consent:\</strong\> Where you have given us explicit consent (e.g. for marketing communications or optional features). You may withdraw consent at any time.\</li\>  
            \<li\>\<strong\>Legitimate interests:\</strong\> To improve and secure our Service, prevent fraud, and communicate service\-related updates — where these interests are not overridden by your rights.\</li\>  
            \<li\>\<strong\>Legal obligation:\</strong\> To comply with applicable laws, regulations, and lawful government requests.\</li\>  
          \</ul\>  
          \<p\>Under PIPEDA (Canada), we collect, use, and disclose personal information only for purposes that a reasonable person would consider appropriate in the circumstances, and only with your knowledge and consent, except where otherwise permitted by law.\</p\>  
        \</Section\>

        \<Section num\="3" title\="How We Use Your Information"\>  
          \<p\>We use your personal information to:\</p\>  
          \<ul className\="list-disc list-inside space-y-1 pl-2"\>  
            \<li\>Create and manage your account and authenticate your identity.\</li\>  
            \<li\>Provide, operate, and improve the Service and its features.\</li\>  
            \<li\>Personalize your AI companion and user experience.\</li\>  
            \<li\>Process payments and manage your subscription.\</li\>  
            \<li\>Send transactional communications (e.g. receipts, security alerts, service updates).\</li\>  
            \<li\>Send marketing communications, where you have opted in (you may opt out at any time).\</li\>  
            \<li\>Detect, prevent, and respond to fraud, security incidents, and abuse.\</li\>  
            \<li\>Comply with legal obligations and enforce our Terms of Service.\</li\>  
            \<li\>Conduct analytics to understand how users engage with the Service (using aggregated or anonymized data where possible).\</li\>  
          \</ul\>  
          \<p\>We do not use your personal data to make automated decisions that produce significant legal or similarly significant effects without human review, except as described above or as required by law.\</p\>  
        \</Section\>

        \<Section num\="4" title\="Sharing of Your Information"\>  
          \<p\>We do not sell, rent, or trade your personal information to third parties. We may share your information in the following limited circumstances:\</p\>  
          \<ul className\="list-disc list-inside space-y-1 pl-2"\>  
            \<li\>\<strong\>Service providers:\</strong\> Trusted third\-party vendors who assist us in operating the Service (e.g. cloud hosting, payment processing via Stripe, AI model providers, email delivery). These providers are contractually bound to use your data only for the purpose of providing services to us and to maintain appropriate security safeguards.\</li\>  
            \<li\>\<strong\>Business transfers:\</strong\> In connection with a merger, acquisition, or sale of assets, your information may be transferred as part of that transaction. We will notify you via email or prominent notice on the Service before your data is transferred and becomes subject to a different privacy policy.\</li\>  
            \<li\>\<strong\>Legal requirements:\</strong\> When required by law, court order, or governmental authority, or to protect the rights, property, or safety of Virtual Friend Zone, our users, or the public.\</li\>  
            \<li\>\<strong\>With your consent:\</strong\> For any other purpose with your explicit consent.\</li\>  
          \</ul\>  
          \<p\>Where data is shared with service providers located outside of your country (e.g. the United States or other jurisdictions), we implement appropriate safeguards such as Standard Contractual Clauses (SCCs) for EU/UK transfers, or comparable protections as required by applicable law.\</p\>  
        \</Section\>

        \<Section num\="5" title\="Data Retention"\>  
          \<p\>We retain your personal information for as long as your account is active or as necessary to provide the Service, comply with our legal obligations, resolve disputes, and enforce our agreements.\</p\>  
          \<p\>If you delete your account, we will delete or anonymize your personal information within 30 days, except where we are required or permitted by law to retain it for a longer period (e.g. for tax, legal, or fraud prevention purposes, typically up to 7 years for financial records).\</p\>  
          \<p\>AI chat history and mood logs are retained as long as your account is active and are deleted upon account deletion unless you request earlier deletion.\</p\>  
        \</Section\>

        \<Section num\="6" title\="Your Privacy Rights"\>  
          \<p\>Depending on your jurisdiction, you may have the following rights regarding your personal information:\</p\>  
          \<ul className\="list-disc list-inside space-y-1 pl-2"\>  
            \<li\>\<strong\>Access:\</strong\> The right to request a copy of the personal information we hold about you.\</li\>  
            \<li\>\<strong\>Rectification / Correction:\</strong\> The right to request that we correct inaccurate or incomplete information.\</li\>  
            \<li\>\<strong\>Erasure / Deletion:\</strong\> The right to request deletion of your personal information, subject to certain exceptions.\</li\>  
            \<li\>\<strong\>Restriction:\</strong\> The right to request that we restrict processing of your data in certain circumstances.\</li\>  
            \<li\>\<strong\>Data Portability:\</strong\> The right to receive your personal information in a structured, commonly used, machine\-readable format (EU/UK GDPR and applicable US state laws).\</li\>  
            \<li\>\<strong\>Objection:\</strong\> The right to object to processing based on legitimate interests or for direct marketing purposes.\</li\>  
            \<li\>\<strong\>Withdraw Consent:\</strong\> Where processing is based on consent, the right to withdraw consent at any time without affecting the lawfulness of prior processing.\</li\>  
            \<li\>\<strong\>Lodge a Complaint:\</strong\> The right to lodge a complaint with the relevant supervisory authority (e.g. the Office of the Privacy Commissioner of Canada, the Information Commissioner's Office (UK), EU Data Protection Authorities, or your state Attorney General's office in the US).\</li\>  
          \</ul\>  
          \<p\>\<strong\>California Residents (CCPA/CPRA):\</strong\> You have the right to know what personal information we collect, the right to delete, the right to opt out of the "sale" or "sharing" of personal information (we do not sell or share personal information for cross\-context behavioral advertising), and the right to non\-discrimination for exercising your rights. To submit a request, contact us through the app.\</p\>  
          \<p\>\<strong\>Canadian Residents:\</strong\> Under PIPEDA and applicable provincial laws, you have the right to access your personal information and to challenge its accuracy. You may direct inquiries to our Privacy Officer as described in Section 12.\</p\>  
          \<p\>To exercise any of the above rights, please contact us as described in Section 12. We will respond within 30 days (or as required by applicable law).\</p\>  
        \</Section\>

        \<Section num\="7" title\="Children's Privacy"\>  
          \<p\>The Service is not directed to children under the age of 13. We do not knowingly collect personal information from children under 13. If we learn that we have collected personal information from a child under 13 without verifiable parental consent, we will delete that information promptly.\</p\>  
          \<p\>If you are a parent or guardian and believe your child has provided us with personal information, please contact us immediately at the address in Section 12.\</p\>  
          \<p\>For users between ages 13 and 18 (or the age of majority in their jurisdiction), parental or guardian consent is required as described in our Terms of Service.\</p\>  
        \</Section\>

        \<Section num\="8" title\="Cookies & Tracking Technologies"\>  
          \<p\>We use cookies and similar tracking technologies to operate and improve the Service. For full details on what cookies we use and how to manage them, please see our Cookie Policy.\</p\>  
        \</Section\>

        \<Section num\="9" title\="Security"\>  
          \<p\>We implement industry\-standard technical, administrative, and physical safeguards to protect your personal information against unauthorized access, disclosure, alteration, or destruction. These include encryption of data in transit (TLS/SSL) and at rest, access controls, and regular security reviews.\</p\>  
          \<p\>Despite our efforts, no transmission over the internet or method of electronic storage is 100% secure. We cannot guarantee absolute security, and you transmit information to us at your own risk.\</p\>  
          \<p\>In the event of a data breach that is likely to result in a risk to your rights and freedoms (or a "real risk of significant harm" under PIPEDA), we will notify you and the relevant authorities as required by applicable law.\</p\>  
        \</Section\>

        \<Section num\="10" title\="International Data Transfers"\>  
          \<p\>Virtual Friend Zone is operated from Canada. If you are located outside of Canada, your personal information may be transferred to and processed in Canada, the United States, or other countries where our service providers operate. These countries may have data protection laws that differ from those in your jurisdiction.\</p\>  
          \<p\>For transfers from the EU/EEA or UK, we rely on appropriate safeguards such as the European Commission's Standard Contractual Clauses (SCCs) or the UK's International Data Transfer Agreement (IDTA) to ensure your data is protected.\</p\>  
        \</Section\>

        \<Section num\="11" title\="Third-Party Links & Services"\>  
          \<p\>The Service may contain links to third\-party websites or integrations with third\-party services. This Privacy Policy does not apply to those third parties. We encourage you to review the privacy policies of any third\-party services you access through our Service.\</p\>  
        \</Section\>

        \<Section num\="12" title\="Contact Us & Privacy Officer"\>  
          \<p\>For any privacy\-related questions, requests to exercise your rights, or concerns, please contact our Privacy Officer:\</p\>  
          \<p className\="pl-2 border-l-2 border-purple-200 dark:border-purple-800 mt-2"\>  
            \<strong\>Virtual Friend Zone Privacy Officer\</strong\>\<br /\>  
            Contact via the in\-app support channel\<br /\>  
            Response time: within 30 days of receipt  
          \</p\>  
          \<p\>Canadian users may also contact the Office of the Privacy Commissioner of Canada at \<em\>www.priv.gc.ca\</em\>.\</p\>  
          \<p\>EU/UK users may lodge a complaint with their local Data Protection Authority.\</p\>  
          \<p\>California users may contact the California Privacy Protection Agency at \<em\>cppa.ca.gov\</em\>.\</p\>  
        \</Section\>

        \<Section num\="13" title\="Changes to This Policy"\>  
          \<p\>We may update this Privacy Policy from time to time. Material changes will be communicated to you via email or a prominent notice within the Service at least 30 days before the changes take effect (or as required by applicable law). We encourage you to review this Policy periodically.\</p\>  
          \<p\>Your continued use of the Service after any changes constitutes acceptance of the updated Policy. If you do not agree with the updated Policy, you must stop using the Service.\</p\>  
        \</Section\>

      \</section\>  
    \</div\>  
  );  
}

import React, { useState } from "react";  
import { Link } from "react-router-dom";  
import { base44 } from "@/api/base44Client";  
import { Button } from "@/components/ui/button";  
import { Input } from "@/components/ui/input";  
import { Label } from "@/components/ui/label";  
import { UserPlus, Mail, Lock, Loader2 } from "lucide-react";  
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";  
import AuthLayout from "@/components/AuthLayout";  
import GoogleIcon from "@/components/GoogleIcon";  
import { toast } from "@/components/ui/use-toast";

export default function Register() {  
  const \[email, setEmail\] \= useState("");  
  const \[password, setPassword\] \= useState("");  
  const \[confirmPassword, setConfirmPassword\] \= useState("");  
  const \[error, setError\] \= useState("");  
  const \[loading, setLoading\] \= useState(false);  
  const \[showOtp, setShowOtp\] \= useState(false);  
  const \[otpCode, setOtpCode\] \= useState("");

  const handleSubmit \= async (e) \=\> {  
    e.preventDefault();  
    setError("");  
    if (password \!== confirmPassword) {  
      setError("Passwords do not match");  
      return;  
    }  
    setLoading(true);  
    try {  
      await base44.auth.register({ email, password });  
      setShowOtp(true);  
    } catch (err) {  
      setError(err.message \|\| "Registration failed");  
    } finally {  
      setLoading(false);  
    }  
  };

  const handleVerify \= async () \=\> {  
    setError("");  
    setLoading(true);  
    try {  
      const result \= await base44.auth.verifyOtp({ email, otpCode });  
      if (result?.access\_token) {  
        base44.auth.setToken(result.access\_token);  
      }  
      window.location.href \= "/";  
    } catch (err) {  
      setError(err.message \|\| "Invalid verification code");  
    } finally {  
      setLoading(false);  
    }  
  };

  const handleResend \= async () \=\> {  
    setError("");  
    try {  
      await base44.auth.resendOtp(email);  
      toast({  
        title: "Code sent",  
        description: "Check your email for the new code.",  
      });  
    } catch (err) {  
      setError(err.message \|\| "Failed to resend code");  
    }  
  };

  const handleGoogle \= () \=\> {  
    base44.auth.loginWithProvider("google", "/");  
  };

  const handleMicrosoft \= () \=\> {  
    base44.auth.loginWithProvider("microsoft", "/");  
  };

  if (showOtp) {  
    return (  
      \<AuthLayout  
        icon\={Mail}  
        title\="Verify your email"  
        subtitle\={\`We sent a code to \${email}\`}  
      \>  
        {error && (  
          \<div className\="mb-4 p-3 rounded-lg bg-destructive/10 text-destructive text-sm"\>  
            {error}  
          \</div\>  
        )}  
        \<div className\="flex justify-center mb-6"\>  
          \<InputOTP  
            maxLength\={6}  
            value\={otpCode}  
            onChange\={setOtpCode}  
            autoFocus  
            autoComplete\="one-time-code"  
          \>  
            \<InputOTPGroup\>  
              \<InputOTPSlot index\={0} /\>  
              \<InputOTPSlot index\={1} /\>  
              \<InputOTPSlot index\={2} /\>  
              \<InputOTPSlot index\={3} /\>  
              \<InputOTPSlot index\={4} /\>  
              \<InputOTPSlot index\={5} /\>  
            \</InputOTPGroup\>  
          \</InputOTP\>  
        \</div\>  
        \<Button  
          className\="w-full h-12 font-medium"  
          onClick\={handleVerify}  
          disabled\={loading \|\| otpCode.length \< 6}  
        \>  
          {loading ? (  
            \<\>  
              \<Loader2 className\="w-4 h-4 mr-2 animate-spin" /\>  
              Verifying...  
            \</\>  
          ) : (  
            "Verify"  
          )}  
        \</Button\>  
        \<p className\="text-center text-sm text-muted-foreground mt-4"\>  
          Didn't receive the code?{" "}  
          \<button onClick\={handleResend} className\="text-primary font-medium hover:underline"\>  
            Resend  
          \</button\>  
        \</p\>  
      \</AuthLayout\>  
    );  
  }

  return (  
    \<AuthLayout  
      icon\={UserPlus}  
      title\="Create your account"  
      subtitle\="Sign up to get started"  
      footer\={  
        \<\>  
          Already have an account?{" "}  
          \<Link to\="/login" className\="text-primary font-medium hover:underline"\>  
            Log in  
          \</Link\>  
        \</\>  
      }  
    \>  
      \<Button  
        variant\="outline"  
        className\="w-full h-12 text-sm font-medium mb-3"  
        onClick\={handleGoogle}  
      \>  
        \<GoogleIcon className\="w-5 h-5 mr-2" /\>  
        Continue with Google  
      \</Button\>  
      \<Button  
        variant\="outline"  
        className\="w-full h-12 text-sm font-medium mb-6"  
        onClick\={handleMicrosoft}  
      \>  
        \<svg className\="w-5 h-5 mr-2" viewBox\="0 0 21 21" xmlns\="http\://www\.w3.org/2000/svg"\>  
          \<rect x\="1" y\="1" width\="9" height\="9" fill\="\#f25022"/\>  
          \<rect x\="11" y\="1" width\="9" height\="9" fill\="\#7fba00"/\>  
          \<rect x\="1" y\="11" width\="9" height\="9" fill\="\#00a4ef"/\>  
          \<rect x\="11" y\="11" width\="9" height\="9" fill\="\#ffb900"/\>  
        \</svg\>  
        Continue with Microsoft  
      \</Button\>

      \<div className\="relative mb-6"\>  
        \<div className\="absolute inset-0 flex items-center"\>  
          \<div className\="w-full border-t border-border" /\>  
        \</div\>  
        \<div className\="relative flex justify-center text-xs uppercase"\>  
          \<span className\="bg-card px-3 text-muted-foreground"\>or\</span\>  
        \</div\>  
      \</div\>

      {error && (  
        \<div className\="mb-4 p-3 rounded-lg bg-destructive/10 text-destructive text-sm"\>  
          {error}  
        \</div\>  
      )}

      \<form onSubmit\={handleSubmit} className\="space-y-4"\>  
        \<div className\="space-y-2"\>  
          \<Label htmlFor\="email"\>Email\</Label\>  
          \<div className\="relative"\>  
            \<Mail className\="absolute left-3 top-1/2 \-translate-y-1/2 w-4 h-4 text-muted-foreground" aria\-hidden\="true" /\>  
            \<Input  
              id\="email"  
              type\="email"  
              autoComplete\="email"  
              autoFocus  
              placeholder\="you@example.com"  
              value\={email}  
              onChange\={(e) \=\> setEmail(e.target.value)}  
              className\="pl-10 h-12"  
              required  
            /\>  
          \</div\>  
        \</div\>  
        \<div className\="space-y-2"\>  
          \<Label htmlFor\="password"\>Password\</Label\>  
          \<div className\="relative"\>  
            \<Lock className\="absolute left-3 top-1/2 \-translate-y-1/2 w-4 h-4 text-muted-foreground" aria\-hidden\="true" /\>  
            \<Input  
              id\="password"  
              type\="password"  
              autoComplete\="new-password"  
              placeholder\="••••••••"  
              value\={password}  
              onChange\={(e) \=\> setPassword(e.target.value)}  
              className\="pl-10 h-12"  
              required  
            /\>  
          \</div\>  
        \</div\>  
        \<div className\="space-y-2"\>  
          \<Label htmlFor\="confirm"\>Confirm Password\</Label\>  
          \<div className\="relative"\>  
            \<Lock className\="absolute left-3 top-1/2 \-translate-y-1/2 w-4 h-4 text-muted-foreground" aria\-hidden\="true" /\>  
            \<Input  
              id\="confirm"  
              type\="password"  
              autoComplete\="new-password"  
              placeholder\="••••••••"  
              value\={confirmPassword}  
              onChange\={(e) \=\> setConfirmPassword(e.target.value)}  
              className\="pl-10 h-12"  
              required  
            /\>  
          \</div\>  
        \</div\>  
        \<Button type\="submit" className\="w-full h-12 font-medium" disabled\={loading}\>  
          {loading ? (  
            \<\>  
              \<Loader2 className\="w-4 h-4 mr-2 animate-spin" /\>  
              Creating account...  
            \</\>  
          ) : (  
            "Create account"  
          )}  
        \</Button\>  
      \</form\>  
    \</AuthLayout\>  
  );  
}

import React, { useState } from "react";  
import { Link, useSearchParams } from "react-router-dom";  
import { base44 } from "@/api/base44Client";  
import { Button } from "@/components/ui/button";  
import { Input } from "@/components/ui/input";  
import { Label } from "@/components/ui/label";  
import { Lock, Loader2, AlertTriangle } from "lucide-react";  
import AuthLayout from "@/components/AuthLayout";

export default function ResetPassword() {  
  const \[searchParams\] \= useSearchParams();  
  const resetToken \= searchParams.get("token");

  const \[newPassword, setNewPassword\] \= useState("");  
  const \[confirmPassword, setConfirmPassword\] \= useState("");  
  const \[error, setError\] \= useState("");  
  const \[loading, setLoading\] \= useState(false);

  const handleSubmit \= async (e) \=\> {  
    e.preventDefault();  
    setError("");  
    if (newPassword \!== confirmPassword) {  
      setError("Passwords do not match");  
      return;  
    }  
    setLoading(true);  
    try {  
      await base44.auth.resetPassword({ resetToken, newPassword });  
      window.location.href \= "/login";  
    } catch (err) {  
      setError(err.message \|\| "Failed to reset password");  
    } finally {  
      setLoading(false);  
    }  
  };

  if (\!resetToken) {  
    return (  
      \<AuthLayout  
        icon\={AlertTriangle}  
        title\="Invalid reset link"  
        subtitle\="This password reset link is missing or invalid"  
        footer\={  
          \<Link to\="/forgot-password" className\="text-primary font-medium hover:underline"\>  
            Request a new link  
          \</Link\>  
        }  
      \>  
        \<p className\="text-sm text-foreground text-center"\>  
          The link you used appears to be incomplete. Please request a new password reset email.  
        \</p\>  
      \</AuthLayout\>  
    );  
  }

  return (  
    \<AuthLayout  
      icon\={Lock}  
      title\="New password"  
      subtitle\="Enter your new password below"  
    \>  
      {error && (  
        \<div className\="mb-4 p-3 rounded-lg bg-destructive/10 text-destructive text-sm"\>  
          {error}  
        \</div\>  
      )}  
      \<form onSubmit\={handleSubmit} className\="space-y-4"\>  
        \<div className\="space-y-2"\>  
          \<Label htmlFor\="password"\>New Password\</Label\>  
          \<div className\="relative"\>  
            \<Lock className\="absolute left-3 top-1/2 \-translate-y-1/2 w-4 h-4 text-muted-foreground" aria\-hidden\="true" /\>  
            \<Input  
              id\="password"  
              type\="password"  
              autoComplete\="new-password"  
              autoFocus  
              placeholder\="••••••••"  
              value\={newPassword}  
              onChange\={(e) \=\> setNewPassword(e.target.value)}  
              className\="pl-10 h-12"  
              required  
            /\>  
          \</div\>  
        \</div\>  
        \<div className\="space-y-2"\>  
          \<Label htmlFor\="confirm"\>Confirm Password\</Label\>  
          \<div className\="relative"\>  
            \<Lock className\="absolute left-3 top-1/2 \-translate-y-1/2 w-4 h-4 text-muted-foreground" aria\-hidden\="true" /\>  
            \<Input  
              id\="confirm"  
              type\="password"  
              autoComplete\="new-password"  
              placeholder\="••••••••"  
              value\={confirmPassword}  
              onChange\={(e) \=\> setConfirmPassword(e.target.value)}  
              className\="pl-10 h-12"  
              required  
            /\>  
          \</div\>  
        \</div\>  
        \<Button type\="submit" className\="w-full h-12 font-medium" disabled\={loading}\>  
          {loading ? (  
            \<\>  
              \<Loader2 className\="w-4 h-4 mr-2 animate-spin" /\>  
              Resetting...  
            \</\>  
          ) : (  
            "Reset password"  
          )}  
        \</Button\>  
      \</form\>  
    \</AuthLayout\>  
  );  
}

import React, { useState, useEffect } from "react";  
import { base44 } from "@/api/base44Client";  
import { Button } from "@/components/ui/button";  
import { Input } from "@/components/ui/input";  
import { Label } from "@/components/ui/label";  
import { Textarea } from "@/components/ui/textarea";  
import { Trash2, LogOut, User, AlertTriangle, Save, ChevronRight, ExternalLink, Mail, Twitter, Instagram, Linkedin } from "lucide-react";  
import SubscriptionPanel from "@/components/subscription/SubscriptionPanel";  
import { Link } from "react-router-dom";  
import {  
  AlertDialog,  
  AlertDialogAction,  
  AlertDialogCancel,  
  AlertDialogContent,  
  AlertDialogDescription,  
  AlertDialogFooter,  
  AlertDialogHeader,  
  AlertDialogTitle,  
  AlertDialogTrigger,  
} from "@/components/ui/alert-dialog";

export default function Settings() {  
  const \[user, setUser\] \= useState(null);  
  const \[details, setDetails\] \= useState({ display\_name: "", bio: "", location: "", website: "", email: "", twitter: "", instagram: "", linkedin: "" });  
  const \[saving, setSaving\] \= useState(false);  
  const \[saved, setSaved\] \= useState(false);

  useEffect(() \=\> {  
    base44.auth.me().then((u) \=\> {  
      setUser(u);  
      setDetails({  
        display\_name: u.display\_name \|\| u.full\_name \|\| "",  
        bio: u.bio \|\| "",  
        location: u.location \|\| "",  
        website: u.website \|\| "",  
        email: u.email \|\| "",  
        twitter: u.twitter \|\| "",  
        instagram: u.instagram \|\| "",  
        linkedin: u.linkedin \|\| "",  
      });  
    }).catch(() \=\> {});  
  }, \[\]);

  const handleSaveDetails \= async () \=\> {  
    setSaving(true);  
    await base44.auth.updateMe({  
      display\_name: details.display\_name,  
      bio: details.bio,  
      location: details.location,  
      website: details.website,  
      twitter: details.twitter,  
      instagram: details.instagram,  
      linkedin: details.linkedin,  
    });  
    setSaving(false);  
    setSaved(true);  
    setTimeout(() \=\> setSaved(false), 2000);  
  };

  const handleDeleteAccount \= async () \=\> {  
    base44.auth.logout();  
  };

  const handleLogout \= () \=\> {  
    base44.auth.logout();  
  };

  const legalLinks \= \[  
    { label: "Terms of Service", to: "/terms" },  
    { label: "Privacy Policy", to: "/privacy" },  
    { label: "Cookie Policy", to: "/cookies" },  
  \];

  return (  
    \<div className\="min-h-screen bg-gradient-to-br from-violet-50 via-white to-purple-50 dark:from-gray-950 dark:via-gray-900 dark:to-gray-950"\>  
      \<div className\="max-w-xl mx-auto px-4 py-8 space-y-6"\>

        {/\* Profile Info \*/}  
        {user && (  
          \<div className\="bg-white dark:bg-gray-800 rounded-3xl p-6 shadow-sm border border-gray-100 dark:border-gray-700"\>  
            \<div className\="flex items-center gap-4"\>  
              \<div className\="w-14 h-14 rounded-full bg-purple-100 dark:bg-purple-900 flex items-center justify-center"\>  
                \<User className\="w-7 h-7 text-purple-600 dark:text-purple-400" /\>  
              \</div\>  
              \<div\>  
                \<p className\="font-semibold text-gray-900 dark:text-white"\>{details.display\_name \|\| user.full\_name \|\| "Friend"}\</p\>  
                \<p className\="text-sm text-gray-500 dark:text-gray-400"\>{user.email}\</p\>  
              \</div\>  
            \</div\>  
          \</div\>  
        )}

        {/\* Personal Details \*/}  
        \<div className\="bg-white dark:bg-gray-800 rounded-3xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden"\>  
          \<div className\="px-6 py-4 border-b border-gray-100 dark:border-gray-700"\>  
            \<h2 className\="font-semibold text-gray-900 dark:text-white"\>Personal Details\</h2\>  
            \<p className\="text-xs text-gray-400 mt-0.5"\>This helps personalize your experience\</p\>  
          \</div\>  
          \<div className\="p-6 space-y-4"\>  
            \<div className\="space-y-1.5"\>  
              \<Label htmlFor\="display\_name" className\="text-sm text-gray-700 dark:text-gray-300"\>Display Name\</Label\>  
              \<Input  
                id\="display\_name"  
                value\={details.display\_name}  
                onChange\={(e) \=\> setDetails({ ...details, display\_name: e.target.value })}  
                placeholder\="What should we call you?"  
                className\="rounded-xl bg-gray-50 dark:bg-gray-700 border-gray-200 dark:border-gray-600 text-gray-900 dark:text-white"  
              /\>  
            \</div\>  
            \<div className\="space-y-1.5"\>  
              \<Label htmlFor\="bio" className\="text-sm text-gray-700 dark:text-gray-300"\>About Me\</Label\>  
              \<Textarea  
                id\="bio"  
                value\={details.bio}  
                onChange\={(e) \=\> setDetails({ ...details, bio: e.target.value })}  
                placeholder\="A little about yourself..."  
                className\="rounded-xl bg-gray-50 dark:bg-gray-700 border-gray-200 dark:border-gray-600 resize-none text-gray-900 dark:text-white"  
                rows\={3}  
              /\>  
            \</div\>  
            \<div className\="space-y-1.5"\>  
              \<Label htmlFor\="location" className\="text-sm text-gray-700 dark:text-gray-300"\>Location\</Label\>  
              \<Input  
                id\="location"  
                value\={details.location}  
                onChange\={(e) \=\> setDetails({ ...details, location: e.target.value })}  
                placeholder\="City, Country"  
                className\="rounded-xl bg-gray-50 dark:bg-gray-700 border-gray-200 dark:border-gray-600 text-gray-900 dark:text-white"  
              /\>  
            \</div\>  
            \<div className\="space-y-1.5"\>  
              \<Label htmlFor\="website" className\="text-sm text-gray-700 dark:text-gray-300"\>Website\</Label\>  
              \<Input  
                id\="website"  
                value\={details.website}  
                onChange\={(e) \=\> setDetails({ ...details, website: e.target.value })}  
                placeholder\="https\://yourwebsite.com"  
                className\="rounded-xl bg-gray-50 dark:bg-gray-700 border-gray-200 dark:border-gray-600 text-gray-900 dark:text-white"  
              /\>  
            \</div\>  
            \<div className\="space-y-1.5"\>  
              \<Label htmlFor\="email" className\="text-sm text-gray-700 dark:text-gray-300 flex items-center gap-1.5"\>\<Mail className\="w-3.5 h-3.5" /\> Email\</Label\>  
              \<Input  
                id\="email"  
                value\={details.email}  
                disabled  
                placeholder\="your@email.com"  
                className\="rounded-xl bg-gray-100 dark:bg-gray-600 border-gray-200 dark:border-gray-600 text-gray-500 dark:text-gray-400 cursor-not-allowed"  
              /\>  
            \</div\>  
            \<div className\="pt-2 border-t border-gray-100 dark:border-gray-700"\>  
              \<p className\="text-xs text-gray-400 mb-3 font-medium uppercase tracking-wide"\>Social Links\</p\>  
              \<div className\="space-y-3"\>  
                \<div className\="space-y-1.5"\>  
                  \<Label htmlFor\="twitter" className\="text-sm text-gray-700 dark:text-gray-300 flex items-center gap-1.5"\>\<Twitter className\="w-3.5 h-3.5" /\> Twitter / X\</Label\>  
                  \<Input  
                    id\="twitter"  
                    value\={details.twitter}  
                    onChange\={(e) \=\> setDetails({ ...details, twitter: e.target.value })}  
                    placeholder\="https\://twitter.com/yourhandle"  
                    className\="rounded-xl bg-gray-50 dark:bg-gray-700 border-gray-200 dark:border-gray-600 text-gray-900 dark:text-white"  
                  /\>  
                \</div\>  
                \<div className\="space-y-1.5"\>  
                  \<Label htmlFor\="instagram" className\="text-sm text-gray-700 dark:text-gray-300 flex items-center gap-1.5"\>\<Instagram className\="w-3.5 h-3.5" /\> Instagram\</Label\>  
                  \<Input  
                    id\="instagram"  
                    value\={details.instagram}  
                    onChange\={(e) \=\> setDetails({ ...details, instagram: e.target.value })}  
                    placeholder\="https\://instagram.com/yourhandle"  
                    className\="rounded-xl bg-gray-50 dark:bg-gray-700 border-gray-200 dark:border-gray-600 text-gray-900 dark:text-white"  
                  /\>  
                \</div\>  
                \<div className\="space-y-1.5"\>  
                  \<Label htmlFor\="linkedin" className\="text-sm text-gray-700 dark:text-gray-300 flex items-center gap-1.5"\>\<Linkedin className\="w-3.5 h-3.5" /\> LinkedIn\</Label\>  
                  \<Input  
                    id\="linkedin"  
                    value\={details.linkedin}  
                    onChange\={(e) \=\> setDetails({ ...details, linkedin: e.target.value })}  
                    placeholder\="https\://linkedin.com/in/yourprofile"  
                    className\="rounded-xl bg-gray-50 dark:bg-gray-700 border-gray-200 dark:border-gray-600 text-gray-900 dark:text-white"  
                  /\>  
                \</div\>  
              \</div\>  
            \</div\>  
            \<Button  
              onClick\={handleSaveDetails}  
              disabled\={saving}  
              className\="w-full gap-2 bg-purple-600 hover:bg-purple-700 rounded-xl h-11"  
            \>  
              \<Save className\="w-4 h-4" /\>  
              {saving ? "Saving..." : saved ? "Saved\!" : "Save Details"}  
            \</Button\>  
          \</div\>  
        \</div\>

        {/\* Subscription \*/}  
        \<SubscriptionPanel /\>

        {/\* Account Actions \*/}  
        \<div className\="bg-white dark:bg-gray-800 rounded-3xl overflow-hidden shadow-sm border border-gray-100 dark:border-gray-700"\>  
          \<div className\="px-6 py-4 border-b border-gray-100 dark:border-gray-700"\>  
            \<h2 className\="font-semibold text-gray-900 dark:text-white"\>Account\</h2\>  
          \</div\>  
          \<button  
            onClick\={handleLogout}  
            className\="w-full flex items-center gap-3 px-6 py-4 text-left hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors border-b border-gray-100 dark:border-gray-700 select-none"  
          \>  
            \<LogOut className\="w-5 h-5 text-gray-400" /\>  
            \<span className\="text-gray-700 dark:text-gray-300 font-medium flex-1"\>Log Out\</span\>  
            \<ChevronRight className\="w-4 h-4 text-gray-300" /\>  
          \</button\>  
          \<AlertDialog\>  
            \<AlertDialogTrigger asChild\>  
              \<button className\="w-full flex items-center gap-3 px-6 py-4 text-left hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors select-none"\>  
                \<Trash2 className\="w-5 h-5 text-red-400" /\>  
                \<span className\="text-red-500 font-medium flex-1"\>Delete Account\</span\>  
                \<ChevronRight className\="w-4 h-4 text-red-300" /\>  
              \</button\>  
            \</AlertDialogTrigger\>  
            \<AlertDialogContent className\="rounded-2xl"\>  
              \<AlertDialogHeader\>  
                \<div className\="flex items-center gap-3 mb-2"\>  
                  \<div className\="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center"\>  
                    \<AlertTriangle className\="w-5 h-5 text-red-500" /\>  
                  \</div\>  
                  \<AlertDialogTitle\>Delete Account?\</AlertDialogTitle\>  
                \</div\>  
                \<AlertDialogDescription\>  
                  This will permanently delete your account and all your Virtual friends. This action cannot be undone.  
                \</AlertDialogDescription\>  
              \</AlertDialogHeader\>  
              \<AlertDialogFooter\>  
                \<AlertDialogCancel className\="rounded-xl h-11"\>Cancel\</AlertDialogCancel\>  
                \<AlertDialogAction  
                  onClick\={handleDeleteAccount}  
                  className\="bg-red-500 hover:bg-red-600 rounded-xl h-11"  
                \>  
                  Delete Account  
                \</AlertDialogAction\>  
              \</AlertDialogFooter\>  
            \</AlertDialogContent\>  
          \</AlertDialog\>  
        \</div\>

        {/\* Legal \*/}  
        \<div className\="bg-white dark:bg-gray-800 rounded-3xl overflow-hidden shadow-sm border border-gray-100 dark:border-gray-700"\>  
          \<div className\="px-6 py-4 border-b border-gray-100 dark:border-gray-700"\>  
            \<h2 className\="font-semibold text-gray-900 dark:text-white"\>Legal\</h2\>  
          \</div\>  
          {legalLinks.map((link, i) \=\> (  
            \<Link  
              key\={link.label}  
              to\={link.to}  
              className\={\`w-full flex items-center gap-3 px-6 py-4 text-left hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors select-none \${i \< legalLinks.length \- 1 ? "border-b border-gray-100 dark:border-gray-700" : ""}\`}  
            \>  
              \<ExternalLink className\="w-4 h-4 text-gray-400 shrink-0" /\>  
              \<span className\="text-gray-600 dark:text-gray-300 text-sm font-medium flex-1"\>{link.label}\</span\>  
              \<ChevronRight className\="w-4 h-4 text-gray-300" /\>  
            \</Link\>  
          ))}  
        \</div\>

        \<div className\="text-center space-y-1 pb-4"\>  
          \<p className\="text-xs text-gray-400 dark:text-gray-600"\>VFZ · Virtual Friend Zone · Made with ✨\</p\>  
          \<p className\="text-xs text-gray-300 dark:text-gray-700"\>© {new Date().getFullYear()} Virtual Friend Zone. All rights reserved.\</p\>  
          \<p className\="text-xs text-gray-300 dark:text-gray-700"\>Unauthorized copying, reproduction, or distribution of this service is strictly prohibited.\</p\>  
        \</div\>  
      \</div\>  
    \</div\>  
  );  
}

import React from "react";

const Section \= ({ num, title, children }) \=\> (  
  \<div\>  
    \<h2 className\="font-semibold text-base text-gray-900 dark:text-white mb-2"\>{num}. {title}\</h2\>  
    \<div className\="space-y-2"\>{children}\</div\>  
  \</div\>  
);

export default function Terms() {  
  return (  
    \<div className\="max-w-2xl mx-auto px-4 py-12 text-gray-700 dark:text-gray-300"\>  
      \<h1 className\="text-3xl font-bold mb-2 text-gray-900 dark:text-white"\>Terms of Service\</h1\>  
      \<p className\="text-sm text-gray-400 mb-8"\>Last updated: May 8, 2026\</p\>

      \<section className\="space-y-8 text-sm leading-relaxed"\>

        \<Section num\="1" title\="Acceptance of Terms"\>  
          \<p\>By accessing or using Virtual Friend Zone ("the Service," "we," "us," or "our"), you agree to be legally bound by these Terms of Service ("Terms"). If you do not agree to these Terms in their entirety, you must immediately cease using the Service.\</p\>  
          \<p\>These Terms constitute a binding legal agreement between you and Virtual Friend Zone. If you are accepting these Terms on behalf of an organization, you represent and warrant that you have the authority to bind that organization.\</p\>  
        \</Section\>

        \<Section num\="2" title\="Eligibility"\>  
          \<p\>You must be at least 13 years of age to use this Service. If you are under 18 (or the age of majority in your jurisdiction), you represent that your parent or legal guardian has reviewed and consented to these Terms on your behalf.\</p\>  
          \<p\>Users in Canada must be at least 13 years old in accordance with Canada's \<em\>Personal Information Protection and Electronic Documents Act (PIPEDA)\</em\>. Users in the United States must comply with the \<em\>Children's Online Privacy Protection Act (COPPA)\</em\>. We do not knowingly collect personal information from children under 13 without verifiable parental consent.\</p\>  
        \</Section\>

        \<Section num\="3" title\="Description of Service"\>  
          \<p\>Virtual Friend Zone provides an AI\-powered companion experience including text\-based chat, mood tracking, avatar customization, and related features. The Service is offered on a freemium basis, with premium features available through paid subscriptions.\</p\>  
          \<p\>We reserve the right to modify, suspend, or discontinue any part of the Service at any time with reasonable notice. We are not liable to you or any third party for any modification, suspension, or discontinuation of the Service.\</p\>  
        \</Section\>

        \<Section num\="4" title\="User Accounts & Responsibilities"\>  
          \<p\>You are responsible for maintaining the confidentiality of your account credentials and for all activity that occurs under your account. You agree to notify us immediately of any unauthorized use of your account.\</p\>  
          \<p\>You agree not to: (a) use the Service for any unlawful purpose or in violation of applicable federal, provincial, state, or local laws; (b) harass, abuse, or harm another person; (c) impersonate any person or entity; (d) upload or transmit viruses or malicious code; (e) attempt to gain unauthorized access to any part of the Service; (f) use automated scripts to interact with the Service without our express written consent.\</p\>  
        \</Section\>

        \<Section num\="5" title\="AI-Generated Content & Disclaimer"\>  
          \<p\>Virtual Friend Zone uses artificial intelligence to generate conversational responses. All AI\-generated content is for entertainment and companionship purposes only. \<strong\>The Service is not a substitute for professional mental health care, medical advice, crisis intervention, or therapy.\</strong\>\</p\>  
          \<p\>If you are experiencing a mental health crisis or emergency, please contact a qualified professional or emergency services immediately. In Canada, call or text 988 (Suicide Crisis Helpline). In the US, call or text 988 (Suicide & Crisis Lifeline).\</p\>  
          \<p\>We do not guarantee the accuracy, reliability, or appropriateness of any AI\-generated content. You acknowledge that AI responses may be imperfect, biased, or incorrect.\</p\>  
        \</Section\>

        \<Section num\="6" title\="Subscriptions, Billing & Refunds"\>  
          \<p\>Certain features of the Service require a paid subscription. By subscribing, you authorize us to charge the applicable fees to your designated payment method on a recurring basis (monthly or annually, as selected).\</p\>  
          \<p\>All fees are stated in USD unless otherwise indicated. Applicable taxes (including Canadian GST/HST/PST and US sales tax) may be added based on your location.\</p\>  
          \<p\>\<strong\>Cancellation:\</strong\> You may cancel your subscription at any time through your account settings or by contacting support. Cancellation takes effect at the end of the current billing period. You will not be charged for the following period.\</p\>  
          \<p\>\<strong\>Refunds:\</strong\> Except where required by applicable law (including consumer protection legislation in Canada and certain US states), subscription fees are non\-refundable. We will assess refund requests on a case\-by\-case basis at our sole discretion. Residents of Quebec and other jurisdictions with statutory cancellation rights may have additional rights under local law.\</p\>  
          \<p\>\<strong\>Free Trials:\</strong\> If we offer a free trial, your payment method will be charged the applicable subscription fee at the end of the trial period unless you cancel before the trial ends.\</p\>  
        \</Section\>

        \<Section num\="7" title\="Intellectual Property"\>  
          \<p\>All content, trademarks, logos, software, and materials made available through the Service are the exclusive property of Virtual Friend Zone or its licensors and are protected by copyright, trademark, and other intellectual property laws in Canada, the United States, and internationally.\</p\>  
          \<p\>You are granted a limited, non\-exclusive, non\-transferable, revocable license to access and use the Service for your personal, non\-commercial purposes. You may not reproduce, distribute, modify, create derivative works of, or publicly display any content from the Service without our prior written consent.\</p\>  
          \<p\>You retain ownership of content you create and submit to the Service (e.g. your messages and profile information). By submitting content, you grant us a worldwide, royalty\-free license to use, store, and process that content solely for the purpose of operating and improving the Service.\</p\>  
        \</Section\>

        \<Section num\="8" title\="Privacy"\>  
          \<p\>Your use of the Service is also governed by our Privacy Policy, which is incorporated into these Terms by reference. Please review our Privacy Policy to understand our practices. By using the Service, you consent to the collection and use of your information as described therein.\</p\>  
        \</Section\>

        \<Section num\="9" title\="Disclaimer of Warranties"\>  
          \<p\>THE SERVICE IS PROVIDED "AS IS" AND "AS AVAILABLE" WITHOUT WARRANTIES OF ANY KIND, EITHER EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, AND NON\-INFRINGEMENT.\</p\>  
          \<p\>We do not warrant that the Service will be uninterrupted, secure, or error\-free, or that any defects will be corrected. Some jurisdictions do not allow the exclusion of implied warranties, so some of the above may not apply to you.\</p\>  
        \</Section\>

        \<Section num\="10" title\="Limitation of Liability"\>  
          \<p\>TO THE MAXIMUM EXTENT PERMITTED BY APPLICABLE LAW, VIRTUAL FRIEND ZONE AND ITS OFFICERS, DIRECTORS, EMPLOYEES, AND AGENTS SHALL NOT BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, OR PUNITIVE DAMAGES, INCLUDING LOSS OF PROFITS, DATA, OR GOODWILL, ARISING OUT OF OR IN CONNECTION WITH YOUR USE OF THE SERVICE.\</p\>  
          \<p\>In no event shall our aggregate liability to you exceed the greater of (a) the amounts paid by you to us in the twelve (12) months preceding the claim, or (b) CAD \$100 / USD \$100.\</p\>  
          \<p\>Some jurisdictions, including certain Canadian provinces and US states, do not allow the exclusion or limitation of certain damages. In such jurisdictions, our liability is limited to the greatest extent permitted by law.\</p\>  
        \</Section\>

        \<Section num\="11" title\="Assumption of Risk & Release of Liability"\>  
          \<p\>\<strong\>You acknowledge and assume all risks associated with your use of the Service.\</strong\> Virtual Friend Zone is not responsible for any loss, injury, claim, liability, or damage of any kind resulting from your use of the Service, including but not limited to:\</p\>  
          \<ul className\="list-disc pl-5 space-y-1"\>  
            \<li\>Any AI\-generated responses, advice, recommendations, or suggestions provided by the Service\</li\>  
            \<li\>Any emotional, psychological, or psychological harm, distress, or adverse reactions caused by interactions with the AI companion\</li\>  
            \<li\>Any decisions made based on information or advice obtained through the Service\</li\>  
            \<li\>Any reliance on the accuracy, completeness, or appropriateness of AI\-generated content\</li\>  
            \<li\>Loss or corruption of data, avatars, conversation history, or account information\</li\>  
            \<li\>Interruption, unavailability, or malfunction of the Service\</li\>  
            \<li\>Any third\-party services, integrations, or external links accessed through the Service\</li\>  
            \<li\>Any unauthorized access to or alteration of your account or data\</li\>  
            \<li\>Any harm resulting from service delays, service interruptions, or failure to perform\</li\>  
          \</ul\>  
          \<p\>\<strong\>To the fullest extent permitted by law, you hereby release and hold harmless Virtual Friend Zone, its owners, operators, officers, directors, employees, agents, and successors from any and all claims, demands, actions, damages, liabilities, costs, and expenses (including legal fees) arising out of or related to your use of the Service or the AI\-generated content provided therein.\</strong\>\</p\>  
          \<p\>This release applies whether such claims arise from negligence, breach of contract, product liability, strict liability, or any other legal theory, and whether or not Virtual Friend Zone has been advised of the possibility of such damage.\</p\>  
        \</Section\>

        \<Section num\="12" title\="Indemnification"\>  
          \<p\>You agree to indemnify, defend, and hold harmless Virtual Friend Zone and its affiliates, officers, directors, employees, and agents from and against any claims, liabilities, damages, losses, and expenses (including reasonable legal fees) arising out of or in connection with: (a) your use of the Service; (b) your violation of these Terms; or (c) your violation of any applicable law or the rights of any third party.\</p\>  
        \</Section\>

        \<Section num\="13" title\="Governing Law & Dispute Resolution"\>  
          \<p\>These Terms are governed by and construed in accordance with the laws of the Province of British Columbia and the federal laws of Canada applicable therein, without regard to conflict of law principles.\</p\>  
          \<p\>Any dispute arising out of or related to these Terms or the Service shall first be attempted to be resolved through good\-faith negotiation. If unresolved within 30 days, disputes shall be submitted to binding arbitration administered under the applicable rules of the British Columbia International Commercial Arbitration Centre (BCICAC), except that either party may seek injunctive or other equitable relief in any court of competent jurisdiction.\</p\>  
          \<p\>Notwithstanding the above, users in the United States may have the right to bring claims in their local jurisdiction under applicable consumer protection laws. Nothing in these Terms limits rights you may have under mandatory local law.\</p\>  
        \</Section\>

        \<Section num\="14" title\="International Users"\>  
          \<p\>The Service is operated from Canada. If you access the Service from outside Canada or the United States, you do so at your own risk and are responsible for compliance with local laws. We make no representation that the Service is appropriate or available in all locations.\</p\>  
          \<p\>\<strong\>EU/EEA Users:\</strong\> If you are located in the European Union or European Economic Area, you have additional rights under the General Data Protection Regulation (GDPR), including the rights to access, rectify, erase, and port your personal data. Please see our Privacy Policy for details.\</p\>  
          \<p\>\<strong\>UK Users:\</strong\> Your data rights are also protected under the UK GDPR and the Data Protection Act 2018.\</p\>  
          \<p\>\<strong\>Australian Users:\</strong\> The Australian Privacy Act 1988 and the Australian Privacy Principles may apply to our handling of your personal information.\</p\>  
        \</Section\>

        \<Section num\="15" title\="Termination"\>  
          \<p\>We may suspend or terminate your access to the Service immediately, without prior notice, if you violate these Terms or if we reasonably believe your actions may cause harm to us, other users, or third parties. Upon termination, your right to use the Service ceases immediately.\</p\>  
          \<p\>You may terminate your account at any time through account settings. Upon termination, your data will be handled in accordance with our Privacy Policy.\</p\>  
          \<p\>Sections 7, 9, 10, 11, 12, 13, and 16 survive termination of these Terms.\</p\>  
        \</Section\>

        \<Section num\="16" title\="General Provisions"\>  
          \<p\>\<strong\>Entire Agreement:\</strong\> These Terms, together with our Privacy Policy and Cookie Policy, constitute the entire agreement between you and Virtual Friend Zone regarding the Service and supersede all prior agreements.\</p\>  
          \<p\>\<strong\>Severability:\</strong\> If any provision of these Terms is found to be unenforceable, the remaining provisions will remain in full force and effect.\</p\>  
          \<p\>\<strong\>Waiver:\</strong\> Our failure to enforce any right or provision of these Terms shall not be considered a waiver of that right or provision.\</p\>  
          \<p\>\<strong\>Assignment:\</strong\> You may not assign your rights under these Terms without our prior written consent. We may assign our rights without restriction.\</p\>  
          \<p\>\<strong\>Language:\</strong\> These Terms are written in English. Any translated versions are provided for convenience only. In the event of conflict, the English version prevails. For Quebec residents, a French version is available upon request as required by the \<em\>Charter of the French Language\</em\>.\</p\>  
        \</Section\>

        \<Section num\="17" title\="Changes to Terms"\>  
          \<p\>We may update these Terms from time to time. Material changes will be communicated to you via email or a prominent notice within the Service at least 30 days before they take effect (or such longer period as required by applicable law). Your continued use of the Service after the effective date of any changes constitutes your acceptance of the updated Terms.\</p\>  
          \<p\>If you do not agree to the updated Terms, you must stop using the Service and may cancel your subscription before the changes take effect.\</p\>  
        \</Section\>

        \<Section num\="18" title\="Contact Us"\>  
          \<p\>If you have questions about these Terms, please contact us through the support channel within the app or by email at the address listed in your account settings.\</p\>  
        \</Section\>

      \</section\>  
    \</div\>  
  );  
}

export function createPageUrl(pageName: string) {  
    return '/' \+ pageName.replace(/ /g, '-');  
}

import { Toaster } from "@/components/ui/toaster"  
import { QueryClientProvider } from '@tanstack/react-query'  
import { queryClientInstance } from '@/lib/query-client'  
import { pagesConfig } from './pages.config'  
import { BrowserRouter as Router, Route, Routes, Navigate } from 'react-router-dom';  
import PageNotFound from './lib/PageNotFound';  
import { AuthProvider, useAuth } from '@/lib/AuthContext';  
import { HeaderProvider } from '@/lib/HeaderContext';  
import ProtectedRoute from '@/components/ProtectedRoute';  
import Login from './pages/Login.jsx';  
import Register from './pages/Register.jsx';  
import ForgotPassword from './pages/ForgotPassword.jsx';  
import ResetPassword from './pages/ResetPassword.jsx';  
import Pricing from './pages/Pricing.jsx';  
import Terms from './pages/Terms.jsx';  
import Privacy from './pages/Privacy.jsx';  
import Cookies from './pages/Cookies.jsx';

const { Pages, Layout, mainPage } \= pagesConfig;  
const mainPageKey \= mainPage ?? Object.keys(Pages)\[0\];  
const MainPage \= mainPageKey ? Pages\[mainPageKey\] : \<\>\</\>;

const LayoutWrapper \= ({ children, currentPageName }) \=\> Layout ?  
  \<Layout currentPageName\={currentPageName}\>{children}\</Layout\>  
  : \<\>{children}\</\>;

const AuthenticatedApp \= () \=\> {  
  const { isLoadingAuth, isLoadingPublicSettings } \= useAuth();

  if (isLoadingPublicSettings \|\| isLoadingAuth) {  
    return (  
      \<div className\="fixed inset-0 flex items-center justify-center"\>  
        \<div className\="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin"\>\</div\>  
      \</div\>  
    );  
  }

  return (  
    \<Routes\>  
      {/\* Public auth routes — no layout wrapper \*/}  
      \<Route path\="/login" element\={\<Login /\>} /\>  
      \<Route path\="/register" element\={\<Register /\>} /\>  
      \<Route path\="/forgot-password" element\={\<ForgotPassword /\>} /\>  
      \<Route path\="/reset-password" element\={\<ResetPassword /\>} /\>

      {/\* Public info pages \*/}  
      \<Route path\="/pricing" element\={\<LayoutWrapper currentPageName\="pricing"\>\<Pricing /\>\</LayoutWrapper\>} /\>  
      \<Route path\="/terms" element\={\<LayoutWrapper currentPageName\="terms"\>\<Terms /\>\</LayoutWrapper\>} /\>  
      \<Route path\="/privacy" element\={\<LayoutWrapper currentPageName\="privacy"\>\<Privacy /\>\</LayoutWrapper\>} /\>  
      \<Route path\="/cookies" element\={\<LayoutWrapper currentPageName\="cookies"\>\<Cookies /\>\</LayoutWrapper\>} /\>

      {/\* All app routes — protected \*/}  
      \<Route element\={\<ProtectedRoute unauthenticatedElement\={\<Navigate to\="/login" replace /\>} /\>}\>  
        \<Route path\="/" element\={  
          \<LayoutWrapper currentPageName\={mainPageKey}\>  
            \<MainPage /\>  
          \</LayoutWrapper\>  
        } /\>  
        {Object.entries(Pages).map((\[path, Page\]) \=\> (  
          \<Route  
            key\={path}  
            path\={\`/\${path}\`}  
            element\={  
              \<LayoutWrapper currentPageName\={path}\>  
                \<Page /\>  
              \</LayoutWrapper\>  
            }  
          /\>  
        ))}  
      \</Route\>

      \<Route path\="\*" element\={\<PageNotFound /\>} /\>  
    \</Routes\>  
  );  
};

function App() {

  return (  
    \<AuthProvider\>  
      \<HeaderProvider\>  
      \<QueryClientProvider client\={queryClientInstance}\>  
        \<Router\>  
          \<AuthenticatedApp /\>  
        \</Router\>  
        \<Toaster /\>  
      \</QueryClientProvider\>  
      \</HeaderProvider\>  
    \</AuthProvider\>  
  )  
}

export default App

@import url('https\://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800\&display=swap');

@tailwind base;  
@tailwind components;  
@tailwind utilities;

@layer base {  
  :root {  
    /\* Light mode — warm off-white base with vibrant violet/fuchsia primary \*/  
    \--background: 270 20% 98%;  
    \--foreground: 260 20% 10%;

    \--card: 0 0% 100%;  
    \--card-foreground: 260 20% 10%;

    \--popover: 0 0% 100%;  
    \--popover-foreground: 260 20% 10%;

    /\* Vibrant violet — trending "Digital Lavender" \+ electric purple \*/  
    \--primary: 271 81% 56%;  
    \--primary-foreground: 0 0% 100%;

    /\* Soft blush secondary \*/  
    \--secondary: 310 30% 94%;  
    \--secondary-foreground: 271 50% 25%;

    /\* Muted warm lilac \*/  
    \--muted: 270 20% 95%;  
    \--muted-foreground: 260 15% 50%;

    /\* Fuchsia accent — "Viva Magenta" meets electric pink \*/  
    \--accent: 322 85% 60%;  
    \--accent-foreground: 0 0% 100%;

    \--destructive: 0 84% 60%;  
    \--destructive-foreground: 0 0% 98%;

    \--border: 270 20% 88%;  
    \--input: 270 20% 91%;  
    \--ring: 271 81% 56%;

    /\* Charts — vibrant trend palette \*/  
    \--chart-1: 271 81% 56%;  
    \--chart-2: 322 85% 60%;  
    \--chart-3: 190 80% 50%;  
    \--chart-4: 43 96% 58%;  
    \--chart-5: 160 70% 45%;

    \--radius: 0.75rem;

    \--sidebar-background: 270 20% 97%;  
    \--sidebar-foreground: 260 20% 20%;  
    \--sidebar-primary: 271 81% 56%;  
    \--sidebar-primary-foreground: 0 0% 100%;  
    \--sidebar-accent: 310 30% 92%;  
    \--sidebar-accent-foreground: 271 50% 25%;  
    \--sidebar-border: 270 20% 88%;  
    \--sidebar-ring: 271 81% 56%;  
  }

  .dark {  
    /\* Dark mode — deep space purple with neon accents \*/  
    \--background: 256 28% 9%;  
    \--foreground: 270 20% 95%;

    \--card: 256 25% 12%;  
    \--card-foreground: 270 20% 95%;

    \--popover: 256 25% 11%;  
    \--popover-foreground: 270 20% 95%;

    /\* Electric violet/indigo primary in dark \*/  
    \--primary: 271 91% 68%;  
    \--primary-foreground: 256 28% 9%;

    /\* Deep purple secondary \*/  
    \--secondary: 256 20% 18%;  
    \--secondary-foreground: 270 20% 90%;

    /\* Dark muted \*/  
    \--muted: 256 20% 16%;  
    \--muted-foreground: 270 15% 58%;

    /\* Hot fuchsia accent \*/  
    \--accent: 322 90% 65%;  
    \--accent-foreground: 0 0% 100%;

    \--destructive: 0 72% 51%;  
    \--destructive-foreground: 0 0% 98%;

    \--border: 256 20% 20%;  
    \--input: 256 20% 18%;  
    \--ring: 271 91% 68%;

    /\* Charts \*/  
    \--chart-1: 271 91% 68%;  
    \--chart-2: 322 90% 65%;  
    \--chart-3: 190 85% 55%;  
    \--chart-4: 43 96% 62%;  
    \--chart-5: 160 75% 50%;

    \--sidebar-background: 256 28% 8%;  
    \--sidebar-foreground: 270 20% 90%;  
    \--sidebar-primary: 271 91% 68%;  
    \--sidebar-primary-foreground: 256 28% 9%;  
    \--sidebar-accent: 256 20% 16%;  
    \--sidebar-accent-foreground: 270 20% 90%;  
    \--sidebar-border: 256 20% 18%;  
    \--sidebar-ring: 271 91% 68%;  
  }  
}

@layer base {  
  \* {  
    @apply border-border outline-ring/50;  
  }

  body {  
    @apply bg-background text-foreground;  
    font-family: 'Inter', sans-serif;  
  }  
}

import React, { useEffect, useState } from "react";  
import { Link, useLocation } from "react-router-dom";  
import { createPageUrl } from "@/utils";  
import { Users, Settings, ArrowLeft, BarChart2 } from "lucide-react";  
import { useHeader } from "@/lib/HeaderContext";

const pageTitles \= {  
  Home: "Virtual Friend Zone",  
  CreateFriend: "New Friend",  
  FriendProfile: "Friend Profile",  
  Settings: "Settings",  
  Dashboard: "Mood Dashboard",  
  pricing: "Plans",  
  Pricing: "Plans",  
};

const navPages \= \["Home", "Settings", "Dashboard"\];

export default function Layout({ children, currentPageName }) {  
  const location \= useLocation();  
  const \[darkMode, setDarkMode\] \= useState(false);  
  const { headerRight, headerTitle } \= useHeader();

  // Sync with system dark mode preference  
  useEffect(() \=\> {  
    const mq \= window.matchMedia("(prefers-color-scheme: dark)");  
    setDarkMode(mq.matches);  
    const handler \= (e) \=\> setDarkMode(e.matches);  
    mq.addEventListener("change", handler);  
    return () \=\> mq.removeEventListener("change", handler);  
  }, \[\]);

  useEffect(() \=\> {  
    if (darkMode) {  
      document.documentElement.classList.add("dark");  
    } else {  
      document.documentElement.classList.remove("dark");  
    }  
  }, \[darkMode\]);

  const title \= pageTitles\[currentPageName\] \|\| currentPageName;  
  const showBack \= \!navPages.includes(currentPageName);

  return (  
    \<div className\="flex flex-col min-h-screen bg-background text-foreground"\>  
      \<style\>{\`  
        :root {  
          \--safe-top: env(safe-area-inset-top, 0px);  
          \--safe-bottom: env(safe-area-inset-bottom, 0px);  
          \--safe-left: env(safe-area-inset-left, 0px);  
          \--safe-right: env(safe-area-inset-right, 0px);  
        }  
        \* {  
          \-webkit-user-select: none;  
          user-select: none;  
        }  
        .chat-selectable, .chat-selectable \*, input, textarea {  
          \-webkit-user-select: text \!important;  
          user-select: text \!important;  
        }  
        body, html {  
          overscroll-behavior: none;  
        }  
        button:not(.no-min-h), \[role="button"\]:not(.no-min-h), input, select, textarea {  
          min-height: 44px;  
        }  
      \`}\</style\>

      {/\* Top Navigation Bar \*/}  
      \<header  
        className\="sticky top-0 z-50 bg-white/80 dark:bg-gray-900/80 backdrop-blur-md border-b border-gray-200 dark:border-gray-700"  
        style\={{ paddingTop: "var(--safe-top)" }}  
      \>  
        \<div className\="flex items-center h-12 px-4 max-w-4xl mx-auto w-full"\>  
          {showBack ? (  
            \<Link  
              to\={createPageUrl("Home")}  
              className\="flex items-center gap-1 text-purple-600 dark:text-purple-400 font-medium text-sm mr-3 select-none"  
            \>  
              \<ArrowLeft className\="w-4 h-4" /\>  
              Back  
            \</Link\>  
          ) : (  
            \<div className\="w-16" /\>  
          )}  
          \<h1 className\="flex-1 text-center font-semibold text-gray-900 dark:text-white text-base select-none"\>  
            {headerTitle ? headerTitle : currentPageName \=== "Home" ? (  
              \<span className\="flex items-center justify-center gap-2"\>  
                \<span className\="relative flex items-center justify-center w-7 h-7 rounded-xl bg-gradient-to-br from-violet-500 to-purple-700 shadow-md shadow-purple-300/40"\>  
                  \<svg width\="16" height\="16" viewBox\="0 0 24 24" fill\="none" xmlns\="http\://www\.w3.org/2000/svg"\>  
                    \<path d\="M12 21.7C12 21.7 3 16 3 9.5C3 6.46 5.46 4 8.5 4C10.24 4 11.79 4.82 12.8 6.09C13.21 5.6 13.73 5.2 14.32 4.93C14.91 4.66 15.56 4.53 16.21 4.56C16.86 4.59 17.5 4.78 18.07 5.11C18.64 5.44 19.12 5.91 19.47 6.47C19.82 7.03 20.02 7.66 20.06 8.31C20.1 8.96 19.99 9.61 19.73 10.2C19.47 10.79 19.07 11.32 18.56 11.73C18.05 12.14 17.44 12.42 16.8 12.54" stroke\="white" strokeWidth\="2" strokeLinecap\="round" strokeLinejoin\="round"/\>  
                    \<circle cx\="12" cy\="17" r\="2" fill\="white" fillOpacity\="0.8"/\>  
                  \</svg\>  
                \</span\>  
                \<span className\="font-bold text-gray-900 dark:text-white tracking-tight"\>  
                  Virtual \<span className\="bg-gradient-to-r from-violet-600 to-purple-500 bg-clip-text text-transparent"\>Friend Zone\</span\>  
                \</span\>  
              \</span\>  
            ) : title}  
          \</h1\>  
          \<div className\="w-16 flex justify-end items-center gap-1"\>  
            {headerRight}  
          \</div\>  
        \</div\>  
      \</header\>

      {/\* Main Content \*/}  
      \<main  
        className\="flex-1 overflow-auto"  
        style\={{  
          paddingLeft: "var(--safe-left)",  
          paddingRight: "var(--safe-right)",  
        }}  
      \>  
        {children}  
      \</main\>

      {/\* Bottom Navigation Bar \*/}  
      \<nav  
        className\="sticky bottom-0 z-50 bg-white/90 dark:bg-gray-900/90 backdrop-blur-md border-t border-gray-200 dark:border-gray-700"  
        style\={{ paddingBottom: "var(--safe-bottom)" }}  
      \>  
        \<div className\="flex justify-around max-w-4xl mx-auto"\>  
          {\[  
            { page: "Home", label: "My Friends", icon: Users },  
            { page: "Dashboard", label: "Log", icon: BarChart2 },  
            { page: "Settings", label: "Settings", icon: Settings },  
          \].map(({ page, label, icon: Icon }) \=\> {  
            const active \= currentPageName \=== page;  
            return (  
              \<Link  
                key\={page}  
                to\={createPageUrl(page)}  
                className\={\`flex flex-col items-center gap-0.5 py-2 px-6 select-none transition-colors \${  
                  active  
                    ? "text-purple-600 dark:text-purple-400"  
                    : "text-gray-400 dark:text-gray-500 hover:text-gray-600"  
                }\`}  
              \>  
                \<Icon className\="w-5 h-5" /\>  
                \<span className\="text-xs font-medium"\>{label}\</span\>  
              \</Link\>  
            );  
          })}  
        \</div\>  
      \</nav\>  
    \</div\>  
  );  
}

import React from 'react'  
import ReactDOM from 'react-dom/client'  
import App from '@/App.jsx'  
import '@/index.css'

ReactDOM.createRoot(document.getElementById('root')).render(  
  \<App /\>  
)

/\*\*  
 \* pages.config.js \- Page routing configuration  
 \*  
 \* This file is AUTO-GENERATED. Do not add imports or modify PAGES manually.  
 \* Pages are auto-registered when you create files in the ./pages/ folder.  
 \*  
 \* THE ONLY EDITABLE VALUE: mainPage  
 \* This controls which page is the landing page (shown when users visit the app).  
 \*  
 \* Example file structure:  
 \*  
 \*   import HomePage from './pages/HomePage';  
 \*   import Dashboard from './pages/Dashboard';  
 \*   import Settings from './pages/Settings';  
 \*    
 \*   export const PAGES \= {  
 \*       "HomePage": HomePage,  
 \*       "Dashboard": Dashboard,  
 \*       "Settings": Settings,  
 \*   }  
 \*    
 \*   export const pagesConfig \= {  
 \*       mainPage: "HomePage",  
 \*       Pages: PAGES,  
 \*   };  
 \*  
 \* Example with Layout (wraps all pages):  
 \*  
 \*   import Home from './pages/Home';  
 \*   import Settings from './pages/Settings';  
 \*   import \_\_Layout from './Layout.jsx';  
 \*  
 \*   export const PAGES \= {  
 \*       "Home": Home,  
 \*       "Settings": Settings,  
 \*   }  
 \*  
 \*   export const pagesConfig \= {  
 \*       mainPage: "Home",  
 \*       Pages: PAGES,  
 \*       Layout: \_\_Layout,  
 \*   };  
 \*  
 \* To change the main page from HomePage to Dashboard, use find\_replace:  
 \*   Old: mainPage: "HomePage",  
 \*   New: mainPage: "Dashboard",  
 \*  
 \* The mainPage value must match a key in the PAGES object exactly.  
 \*/  
import CreateFriend from './pages/CreateFriend';  
import Dashboard from './pages/Dashboard';  
import FriendProfile from './pages/FriendProfile';  
import Home from './pages/Home';  
import Settings from './pages/Settings';  
import \_\_Layout from './Layout.jsx';

export const PAGES \= {  
    "CreateFriend": CreateFriend,  
    "Dashboard": Dashboard,  
    "FriendProfile": FriendProfile,  
    "Home": Home,  
    "Settings": Settings,  
}

export const pagesConfig \= {  
    mainPage: "Home",  
    Pages: PAGES,  
    Layout: \_\_Layout,  
};

\#env  
.env  
.env.\*

\# Logs  
logs  
\*.log  
npm-debug.log\*  
yarn-debug.log\*  
yarn-error.log\*  
pnpm-debug.log\*  
lerna-debug.log\*

node\_modules  
dist  
dist-ssr  
\*.local

\# Editor directories and files  
.vscode/\*  
\!.vscode/extensions.json  
.idea  
.DS\_Store  
\*.suo  
\*.ntvs\*  
\*.njsproj  
\*.sln  
\*.sw?

.env  
base44/.app.jsonc

{  
  "\$schema": "https\://ui.shadcn.com/schema.json",  
  "style": "new-york",  
  "rsc": false,  
  "tsx": false,  
  "tailwind": {  
    "config": "tailwind.config.js",  
    "css": "src/index.css",  
    "baseColor": "neutral",  
    "cssVariables": true,  
    "prefix": ""  
  },  
  "aliases": {  
    "components": "@/components",  
    "utils": "@/lib/utils",  
    "ui": "@/components/ui",  
    "lib": "@/lib",  
    "hooks": "@/hooks"  
  },  
  "iconLibrary": "lucide"  
}

import globals from "globals";  
import pluginJs from "@eslint/js";  
import pluginReact from "eslint-plugin-react";  
import pluginReactHooks from "eslint-plugin-react-hooks";  
import pluginUnusedImports from "eslint-plugin-unused-imports";

export default \[  
  {  
    files: \[  
      "src/components/\*\*/\*.{js,mjs,cjs,jsx}",  
      "src/pages/\*\*/\*.{js,mjs,cjs,jsx}",  
      "src/Layout.jsx",  
    \],  
    ignores: \["src/lib/\*\*/\*", "src/components/ui/\*\*/\*"\],  
    ...pluginJs.configs.recommended,  
    ...pluginReact.configs.flat.recommended,  
    languageOptions: {  
      globals: globals.browser,  
      parserOptions: {  
        ecmaVersion: 2022,  
        sourceType: "module",  
        ecmaFeatures: {  
          jsx: true,  
        },  
      },  
    },  
    settings: {  
      react: {  
        version: "detect",  
      },  
    },  
    plugins: {  
      react: pluginReact,  
      "react-hooks": pluginReactHooks,  
      "unused-imports": pluginUnusedImports,  
    },  
    rules: {  
      "no-unused-vars": "off",  
      "react/jsx-uses-vars": "error",  
      "react/jsx-uses-react": "error",  
      "unused-imports/no-unused-imports": "error",  
      "unused-imports/no-unused-vars": \[  
        "warn",  
        {  
          vars: "all",  
          varsIgnorePattern: "^\_",  
          args: "after-used",  
          argsIgnorePattern: "^\_",  
        },  
      \],  
      "react/prop-types": "off",  
      "react/react-in-jsx-scope": "off",  
      "react/no-unknown-property": \[  
        "error",  
        { ignore: \["cmdk-input-wrapper", "toast-close"\] },  
      \],  
      "react-hooks/rules-of-hooks": "error",  
    },  
  },  
\];

\<\!doctype html\>  
\<html lang\="en"\>  
  \<head\>  
    \<meta charset\="UTF-8" /\>  
    \<link rel\="icon" type\="image/svg+xml" href\="https\://base44.com/logo\_v2.svg" /\>  
    \<meta name\="viewport" content\="width=device-width, initial-scale=1.0" /\>  
    \<link rel\="manifest" href\="/manifest.json" /\>  
    \<title\>Virtual Friend Zone\</title\>  
  \</head\>  
  \<body\>  
    \<div id\="root"\>\</div\>  
    \<script type\="module" src\="/src/main.jsx"\>\</script\>  
  \</body\>  
\</html\>

{  
  "compilerOptions": {  
    "baseUrl": ".",  
    "paths": {  
      "@/\*": \["./src/\*"\]  
    },  
    "jsx": "react-jsx",  
    "module": "esnext",  
    "moduleResolution": "bundler",  
    "lib": \["esnext", "dom"\],  
    "target": "esnext",  
    "checkJs": true,  
    "skipLibCheck": true,  
    "allowSyntheticDefaultImports": true,  
    "esModuleInterop": true,  
    "resolveJsonModule": true,  
    "types": \[\]  
  },  
  "include": \["src/components/\*\*/\*.js", "src/pages/\*\*/\*.jsx", "src/Layout.jsx"\],  
  "exclude": \["node\_modules", "dist", "src/vite-plugins", "src/components/ui", "src/api", "src/lib"\]  
}

{  
  "name": "base44-app",  
  "private": true,  
  "version": "0.0.0",  
  "type": "module",  
  "scripts": {  
    "dev": "vite",  
    "build": "vite build",  
    "lint": "eslint . \--quiet",  
    "lint:fix": "eslint . \--fix",  
    "typecheck": "tsc \-p ./jsconfig.json",  
    "preview": "vite preview"  
  },  
  "dependencies": {  
    "@base44/sdk": "^0.8.64",  
    "@base44/vite-plugin": "^1.0.56",  
    "@hello-pangea/dnd": "^17.0.0",  
    "@hookform/resolvers": "^4.1.2",  
    "@radix-ui/react-accordion": "^1.2.3",  
    "@radix-ui/react-alert-dialog": "^1.1.6",  
    "@radix-ui/react-aspect-ratio": "^1.1.2",  
    "@radix-ui/react-avatar": "^1.1.3",  
    "@radix-ui/react-checkbox": "^1.1.4",  
    "@radix-ui/react-collapsible": "^1.1.3",  
    "@radix-ui/react-context-menu": "^2.2.6",  
    "@radix-ui/react-dialog": "^1.1.6",  
    "@radix-ui/react-dropdown-menu": "^2.1.6",  
    "@radix-ui/react-hover-card": "^1.1.6",  
    "@radix-ui/react-label": "^2.1.2",  
    "@radix-ui/react-menubar": "^1.1.6",  
    "@radix-ui/react-navigation-menu": "^1.2.5",  
    "@radix-ui/react-popover": "^1.1.6",  
    "@radix-ui/react-progress": "^1.1.2",  
    "@radix-ui/react-radio-group": "^1.2.3",  
    "@radix-ui/react-scroll-area": "^1.2.3",  
    "@radix-ui/react-select": "^2.1.6",  
    "@radix-ui/react-separator": "^1.1.2",  
    "@radix-ui/react-slider": "^1.2.3",  
    "@radix-ui/react-slot": "^1.1.2",  
    "@radix-ui/react-switch": "^1.1.3",  
    "@radix-ui/react-tabs": "^1.1.3",  
    "@radix-ui/react-toast": "^1.2.2",  
    "@radix-ui/react-toggle": "^1.1.2",  
    "@radix-ui/react-toggle-group": "^1.1.2",  
    "@radix-ui/react-tooltip": "^1.1.8",  
    "@stripe/react-stripe-js": "^3.0.0",  
    "@stripe/stripe-js": "^5.2.0",  
    "@tanstack/react-query": "^5.84.1",  
    "canvas-confetti": "^1.9.4",  
    "class-variance-authority": "^0.7.1",  
    "clsx": "^2.1.1",  
    "cmdk": "^1.0.0",  
    "date-fns": "^3.6.0",  
    "embla-carousel-react": "^8.5.2",  
    "framer-motion": "^11.16.4",  
    "html2canvas": "^1.4.1",  
    "input-otp": "^1.4.2",  
    "jspdf": "^4.2.1",  
    "lodash": "^4.18.1",  
    "lucide-react": "^0.475.0",  
    "moment": "^2.31.0",  
    "next-themes": "^0.4.4",  
    "react": "^18.2.0",  
    "react-day-picker": "^8.10.1",  
    "react-dom": "^18.2.0",  
    "react-hook-form": "^7.54.2",  
    "react-hot-toast": "^2.6.0",  
    "react-leaflet": "^4.2.1",  
    "react-markdown": "^9.0.1",  
    "react-quill": "^2.0.0",  
    "react-resizable-panels": "^2.1.7",  
    "react-router-dom": "^6.30.6",  
    "recharts": "^2.15.4",  
    "sonner": "^2.0.1",  
    "tailwind-merge": "^3.0.2",  
    "tailwindcss-animate": "^1.0.7",  
    "three": "^0.171.0",  
    "vaul": "^1.1.2",  
    "zod": "^4.6.7"  
  },  
  "devDependencies": {  
    "@eslint/js": "^9.19.0",  
    "@types/node": "^22.13.5",  
    "@types/react": "^18.2.66",  
    "@types/react-dom": "^18.2.22",  
    "@vitejs/plugin-react": "^5.2.0",  
    "autoprefixer": "^10.4.20",  
    "baseline-browser-mapping": "^2.11.0",  
    "eslint": "^9.19.0",  
    "eslint-plugin-react": "^7.37.4",  
    "eslint-plugin-react-hooks": "^5.0.0",  
    "eslint-plugin-react-refresh": "^0.4.18",  
    "eslint-plugin-unused-imports": "^4.3.0",  
    "globals": "^15.14.0",  
    "postcss": "^8.5.23",  
    "tailwindcss": "^3.4.17",  
    "typescript": "^5.8.2",  
    "vite": "^7.3.8"  
  }  
}

export default {  
  plugins: {  
    tailwindcss: {},  
    autoprefixer: {},  
  },  
}

**\*\*Welcome to your Base44 project\*\***

**\*\*About\*\***

View and Edit  your app on \[Base44.com\](http\://Base44.com)

This project contains everything you need to run your app locally.

**\*\*Edit the code in your local development environment\*\***

Any change pushed to the repo will also be reflected in the Base44 Builder.

**\*\*Prerequisites:\*\***

1\. Clone the repository using the project's Git URL  
2\. Navigate to the project directory  
3\. Install dependencies: \`npm install\`  
4\. Create an \`.env.local\` file and set the right environment variables

\`\`\`  
VITE\_BASE44\_APP\_ID=your\_app\_id  
VITE\_BASE44\_APP\_BASE\_URL=your\_backend\_url

e.g.  
VITE\_BASE44\_APP\_ID=cbef744a8545c389ef439ea6  
VITE\_BASE44\_APP\_BASE\_URL=https\://my-to-do-list-81bfaad7.base44.app  
\`\`\`

Run the app: \`npm run dev\`

**\*\*Publish your changes\*\***

Open \[Base44.com\](http\://Base44.com) and click on Publish.

**\*\*Docs & Support\*\***

Documentation: \[https\://docs.base44.com/Integrations/Using-GitHub\](https\://docs.base44.com/Integrations/Using-GitHub)

Support: \[https\://app.base44.com/support\](https\://app.base44.com/support)

/\*\* @type {import('tailwindcss').Config} \*/  
module.exports \= {  
    darkMode: \["class"\],  
    content: \["./index.html", "./src/\*\*/\*.{ts,tsx,js,jsx}"\],  
  theme: {  
    extend: {  
        borderRadius: {  
            lg: 'var(--radius)',  
            md: 'calc(var(--radius) \- 2px)',  
            sm: 'calc(var(--radius) \- 4px)'  
        },  
        colors: {  
            background: 'hsl(var(--background))',  
            foreground: 'hsl(var(--foreground))',  
            card: {  
                DEFAULT: 'hsl(var(--card))',  
                foreground: 'hsl(var(--card-foreground))'  
            },  
            popover: {  
                DEFAULT: 'hsl(var(--popover))',  
                foreground: 'hsl(var(--popover-foreground))'  
            },  
            primary: {  
                DEFAULT: 'hsl(var(--primary))',  
                foreground: 'hsl(var(--primary-foreground))'  
            },  
            secondary: {  
                DEFAULT: 'hsl(var(--secondary))',  
                foreground: 'hsl(var(--secondary-foreground))'  
            },  
            muted: {  
                DEFAULT: 'hsl(var(--muted))',  
                foreground: 'hsl(var(--muted-foreground))'  
            },  
            accent: {  
                DEFAULT: 'hsl(var(--accent))',  
                foreground: 'hsl(var(--accent-foreground))'  
            },  
            destructive: {  
                DEFAULT: 'hsl(var(--destructive))',  
                foreground: 'hsl(var(--destructive-foreground))'  
            },  
            border: 'hsl(var(--border))',  
            input: 'hsl(var(--input))',  
            ring: 'hsl(var(--ring))',  
            chart: {  
                '1': 'hsl(var(--chart-1))',  
                '2': 'hsl(var(--chart-2))',  
                '3': 'hsl(var(--chart-3))',  
                '4': 'hsl(var(--chart-4))',  
                '5': 'hsl(var(--chart-5))'  
            },  
            sidebar: {  
                DEFAULT: 'hsl(var(--sidebar-background))',  
                foreground: 'hsl(var(--sidebar-foreground))',  
                primary: 'hsl(var(--sidebar-primary))',  
                'primary-foreground': 'hsl(var(--sidebar-primary-foreground))',  
                accent: 'hsl(var(--sidebar-accent))',  
                'accent-foreground': 'hsl(var(--sidebar-accent-foreground))',  
                border: 'hsl(var(--sidebar-border))',  
                ring: 'hsl(var(--sidebar-ring))'  
            }  
        },  
        keyframes: {  
            'accordion-down': {  
                from: {  
                    height: '0'  
                },  
                to: {  
                    height: 'var(--radix-accordion-content-height)'  
                }  
            },  
            'accordion-up': {  
                from: {  
                    height: 'var(--radix-accordion-content-height)'  
                },  
                to: {  
                    height: '0'  
                }  
            }  
        },  
        animation: {  
            'accordion-down': 'accordion-down 0.2s ease-out',  
            'accordion-up': 'accordion-up 0.2s ease-out'  
        }  
    }  
  },  
  plugins: \[require("tailwindcss-animate")\],  
}

import base44 from "@base44/vite-plugin"  
import react from '@vitejs/plugin-react'  
import { defineConfig } from 'vite'

// https\://vite.dev/config/  
export default defineConfig({  
  logLevel: 'error', // Suppress warnings, only show errors  
  plugins: \[  
    base44({  
      // Support for legacy code that imports the base44 SDK with @/integrations, @/entities, etc.  
      // can be removed if the code has been updated to use the new SDK imports from @base44/sdk  
      legacySDKImports: process.env.BASE44\_LEGACY\_SDK\_IMPORTS \=== 'true',  
      hmrNotifier: true,  
      navigationNotifier: true,  
      analyticsTracker: true,  
      visualEditAgent: true  
    }),  
    react(),  
  \]  
});  
