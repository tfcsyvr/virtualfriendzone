import React, { useRef, useState } from "react";
import { api } from "@/api/wpClient";
import { Upload, X, Loader2, Video } from "lucide-react";
import { extractVideoFrame } from "@/lib/mediaUtils";

let uid = 0;

export default function MediaUploader({ items, onChange }) {
  const inputRef = useRef(null);
  const [uploading, setUploading] = useState(false);

  const handleFiles = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setUploading(true);
    const added = [];
    for (const file of files) {
      const isVideo = file.type.startsWith("video/");
      try {
        let imageFile = file;
        let preview = URL.createObjectURL(file);
        if (isVideo) {
          const frame = await extractVideoFrame(file);
          imageFile = frame;
          preview = URL.createObjectURL(frame);
        }
        // Stored privately on the server and recorded against this user, so the
        // backend only ever accepts files the caller uploaded.
        const record = await api.uploads.add(imageFile, isVideo ? "video" : "image");
        added.push({ id: ++uid, type: isVideo ? "video" : "image", preview, file_uri: record.file_uri, upload_id: record.id });
      } catch (err) {
        // skip a file that fails to upload or decode
      }
    }
    onChange([...items, ...added]);
    setUploading(false);
    if (inputRef.current) inputRef.current.value = "";
  };

  const remove = (id) => {
    const item = items.find((i) => i.id === id);
    if (item?.upload_id) api.uploads.remove(item.upload_id).catch(() => {});
    onChange(items.filter((i) => i.id !== id));
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
        {items.map((item) => (
          <div key={item.id} className="relative aspect-square rounded-xl overflow-hidden border border-gray-200">
            <img src={item.preview} alt="upload" className="w-full h-full object-cover" />
            {item.type === "video" && (
              <span className="absolute bottom-1 left-1 bg-black/60 text-white text-[10px] px-1.5 py-0.5 rounded flex items-center gap-1">
                <Video className="w-3 h-3" /> Video
              </span>
            )}
            <button
              type="button"
              onClick={() => remove(item.id)}
              className="absolute top-1 right-1 w-6 h-6 bg-red-500 text-white rounded-full flex items-center justify-center no-min-h"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        ))}
        <label className="aspect-square rounded-xl border-2 border-dashed border-purple-200 bg-purple-50/50 flex flex-col items-center justify-center gap-1 cursor-pointer hover:border-purple-400 transition">
          {uploading ? (
            <Loader2 className="w-5 h-5 text-purple-500 animate-spin" />
          ) : (
            <Upload className="w-5 h-5 text-purple-500" />
          )}
          <span className="text-xs text-purple-600 font-medium text-center px-1">
            {uploading ? "Uploading…" : "Add photos or videos"}
          </span>
          <input ref={inputRef} type="file" accept="image/*,video/*" multiple onChange={handleFiles} className="hidden" />
        </label>
      </div>
      <p className="text-xs text-gray-400 text-center">
        Upload photos and videos of yourself and we'll build your character from them (stored privately).
      </p>
    </div>
  );
}
