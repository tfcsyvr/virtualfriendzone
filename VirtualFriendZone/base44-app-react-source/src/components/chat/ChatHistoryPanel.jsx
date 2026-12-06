import React, { useState } from "react";
import { api } from "@/api/wpClient";
import { Search, Archive, Trash2, X, ChevronDown, ChevronUp, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { format } from "date-fns";

export default function ChatHistoryPanel({ profile, onUpdateProfile, onClose }) {
  const [tab, setTab] = useState("search"); // "search" | "archive" | "clear"
  const [query, setQuery] = useState("");
  const [expandedArchive, setExpandedArchive] = useState(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [saving, setSaving] = useState(false);

  const messages = profile?.chat_history || [];
  const archives = profile?.archived_chats || [];

  const filteredMessages = query.trim()
    ? messages.filter((m) => m.message.toLowerCase().includes(query.toLowerCase()))
    : [];

  const handleArchive = async () => {
    if (messages.length === 0) return;
    setSaving(true);
    const newArchive = {
      archived_at: new Date().toISOString(),
      label: `Conversation – ${format(new Date(), "MMM d, yyyy")}`,
      messages: [...messages],
    };
    const updatedArchives = [...archives, newArchive];
    await api.entities.AvatarProfile.update(profile.id, {
      chat_history: [],
      archived_chats: updatedArchives,
    });
    onUpdateProfile({ ...profile, chat_history: [], archived_chats: updatedArchives });
    setSaving(false);
    setTab("archive");
  };

  const handleClear = async () => {
    setSaving(true);
    await api.entities.AvatarProfile.update(profile.id, { chat_history: [] });
    onUpdateProfile({ ...profile, chat_history: [] });
    setSaving(false);
    setConfirmClear(false);
    onClose();
  };

  const handleDeleteArchive = async (idx) => {
    const updated = archives.filter((_, i) => i !== idx);
    await api.entities.AvatarProfile.update(profile.id, { archived_chats: updated });
    onUpdateProfile({ ...profile, archived_chats: updated });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div
        className="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[85vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 pt-5 pb-4 border-b shrink-0">
          <h2 className="font-bold text-gray-900 text-lg">Chat History</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 no-min-h">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b shrink-0">
          {[
            { id: "search", label: "🔍 Search", icon: Search },
            { id: "archive", label: "📦 Archived", icon: Archive },
            { id: "clear", label: "🗑 Clear", icon: Trash2 },
          ].map(({ id, label }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`flex-1 py-3 text-sm font-medium transition-colors ${
                tab === id
                  ? "text-purple-600 border-b-2 border-purple-600"
                  : "text-gray-500 hover:text-gray-700"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">

          {/* SEARCH TAB */}
          {tab === "search" && (
            <div className="space-y-3">
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search messages..."
                className="rounded-xl border-gray-200"
                autoFocus
              />
              {query.trim() === "" && (
                <p className="text-sm text-gray-400 text-center py-6">Type to search your chat history.</p>
              )}
              {query.trim() !== "" && filteredMessages.length === 0 && (
                <p className="text-sm text-gray-400 text-center py-6">No messages found for "{query}".</p>
              )}
              {filteredMessages.map((msg, i) => (
                <div
                  key={i}
                  className={`rounded-xl px-4 py-3 text-sm ${
                    msg.role === "user"
                      ? "bg-purple-50 border border-purple-100"
                      : "bg-gray-50 border border-gray-100"
                  }`}
                >
                  <p className="text-xs font-semibold mb-1 text-gray-500 uppercase tracking-wide">
                    {msg.role === "user" ? "You" : profile.friend_name}
                  </p>
                  <p className="text-gray-800 leading-relaxed">
                    {msg.message.split(new RegExp(`(${query})`, "gi")).map((part, j) =>
                      part.toLowerCase() === query.toLowerCase()
                        ? <mark key={j} className="bg-yellow-200 rounded px-0.5">{part}</mark>
                        : part
                    )}
                  </p>
                  {msg.timestamp && (
                    <p className="text-xs text-gray-400 mt-1">{format(new Date(msg.timestamp), "MMM d, h:mm a")}</p>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* ARCHIVE TAB */}
          {tab === "archive" && (
            <div className="space-y-3">
              <Button
                onClick={handleArchive}
                disabled={messages.length === 0 || saving}
                className="w-full gap-2 bg-purple-600 hover:bg-purple-700 rounded-xl"
              >
                <Archive className="w-4 h-4" />
                {saving ? "Archiving..." : `Archive current chat (${messages.length} messages)`}
              </Button>
              {archives.length === 0 && (
                <p className="text-sm text-gray-400 text-center py-6">No archived conversations yet.</p>
              )}
              {[...archives].reverse().map((arc, idx) => {
                const realIdx = archives.length - 1 - idx;
                const isOpen = expandedArchive === realIdx;
                return (
                  <div key={realIdx} className="border border-gray-200 rounded-2xl overflow-hidden">
                    <button
                      className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-gray-50 transition-colors no-min-h"
                      onClick={() => setExpandedArchive(isOpen ? null : realIdx)}
                    >
                      <div>
                        <p className="text-sm font-semibold text-gray-800">{arc.label}</p>
                        <p className="text-xs text-gray-400">{arc.messages?.length || 0} messages</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={(e) => { e.stopPropagation(); handleDeleteArchive(realIdx); }}
                          className="text-red-400 hover:text-red-600 p-1 no-min-h"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                        {isOpen ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
                      </div>
                    </button>
                    {isOpen && (
                      <div className="border-t bg-gray-50 px-4 py-3 space-y-2 max-h-60 overflow-y-auto">
                        {(arc.messages || []).map((msg, mi) => (
                          <div key={mi} className={`text-sm rounded-lg px-3 py-2 ${msg.role === "user" ? "bg-purple-100 text-purple-900" : "bg-white text-gray-800 border"}`}>
                            <span className="font-semibold text-xs mr-1">{msg.role === "user" ? "You:" : `${profile.friend_name}:`}</span>
                            {msg.message}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* CLEAR TAB */}
          {tab === "clear" && (
            <div className="space-y-4 py-4">
              <div className="flex flex-col items-center text-center gap-3">
                <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center">
                  <AlertTriangle className="w-8 h-8 text-red-400" />
                </div>
                <h3 className="font-semibold text-gray-900">Clear Chat History</h3>
                <p className="text-sm text-gray-500 max-w-sm">
                  This will permanently delete all {messages.length} messages in your current conversation with {profile.friend_name}. This cannot be undone.
                </p>
                <p className="text-xs text-gray-400">Tip: Archive first if you want to keep a copy.</p>
              </div>
              {!confirmClear ? (
                <Button
                  onClick={() => setConfirmClear(true)}
                  disabled={messages.length === 0}
                  variant="destructive"
                  className="w-full rounded-xl gap-2"
                >
                  <Trash2 className="w-4 h-4" /> Clear All Messages
                </Button>
              ) : (
                <div className="space-y-2">
                  <p className="text-center text-sm font-semibold text-red-600">Are you sure?</p>
                  <div className="flex gap-2">
                    <Button variant="ghost" onClick={() => setConfirmClear(false)} className="flex-1">Cancel</Button>
                    <Button variant="destructive" onClick={handleClear} disabled={saving} className="flex-1 gap-2">
                      {saving ? "Clearing..." : "Yes, Delete"}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
