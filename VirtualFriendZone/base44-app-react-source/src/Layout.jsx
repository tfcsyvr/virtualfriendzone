import React, { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Users, Settings, ArrowLeft, BarChart2 } from "lucide-react";
import { useHeader } from "@/lib/HeaderContext";

const pageTitles = {
  Home: "Virtual Friend Zone",
  CreateFriend: "New Friend",
  FriendProfile: "Friend Profile",
  Settings: "Settings",
  Dashboard: "Mood Dashboard",
  pricing: "Plans",
  Pricing: "Plans",
};

const navPages = ["Home", "Settings", "Dashboard"];

export default function Layout({ children, currentPageName }) {
  const location = useLocation();
  const [darkMode, setDarkMode] = useState(false);
  const { headerRight, headerTitle } = useHeader();

  // Theme comes from the shortcode: [base44_app theme="auto|light|dark"].
  // "auto" follows the visitor's system preference.
  useEffect(() => {
    const root = document.getElementById("base44-root");
    const mode = root?.dataset.theme || "auto";
    if (mode === "dark" || mode === "light") {
      setDarkMode(mode === "dark");
      return undefined;
    }
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    setDarkMode(mq.matches);
    const handler = (e) => setDarkMode(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  // The dark class is applied to the app container only, never to <html>, so
  // the surrounding WordPress theme is not affected.
  useEffect(() => {
    const root = document.getElementById("base44-root");
    if (root) root.classList.toggle("dark", darkMode);
  }, [darkMode]);

  const title = pageTitles[currentPageName] || currentPageName;
  const showBack = !navPages.includes(currentPageName);

  return (
    <div className="flex flex-col min-h-screen bg-background text-foreground">
      {/* All rules are scoped to #base44-root so nothing leaks into the WordPress theme. */}
      <style>{`
        #base44-root {
          --safe-top: env(safe-area-inset-top, 0px);
          --safe-bottom: env(safe-area-inset-bottom, 0px);
          --safe-left: env(safe-area-inset-left, 0px);
          --safe-right: env(safe-area-inset-right, 0px);
        }
        #base44-root * {
          -webkit-user-select: none;
          user-select: none;
        }
        #base44-root .chat-selectable, #base44-root .chat-selectable *, #base44-root input, #base44-root textarea {
          -webkit-user-select: text !important;
          user-select: text !important;
        }
        #base44-root button:not(.no-min-h), #base44-root [role="button"]:not(.no-min-h), #base44-root input, #base44-root select, #base44-root textarea {
          min-height: 44px;
        }
      `}</style>

      {/* Top Navigation Bar */}
      <header
        className="sticky z-50 bg-white/80 dark:bg-gray-900/80 backdrop-blur-md border-b border-gray-200 dark:border-gray-700"
        style={{ top: "var(--b44-top-offset, 0px)", paddingTop: "var(--safe-top)" }}
      >
        <div className="flex items-center h-12 px-4 max-w-4xl mx-auto w-full">
          {showBack ? (
            <Link
              to={createPageUrl("Home")}
              className="flex items-center gap-1 text-purple-600 dark:text-purple-400 font-medium text-sm mr-3 select-none"
            >
              <ArrowLeft className="w-4 h-4" />
              Back
            </Link>
          ) : (
            <div className="w-16" />
          )}
          <h1 className="flex-1 text-center font-semibold text-gray-900 dark:text-white text-base select-none">
            {headerTitle ? headerTitle : currentPageName === "Home" ? (
              <span className="flex items-center justify-center gap-2">
                <span className="relative flex items-center justify-center w-7 h-7 rounded-xl bg-gradient-to-br from-violet-500 to-purple-700 shadow-md shadow-purple-300/40">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M12 21.7C12 21.7 3 16 3 9.5C3 6.46 5.46 4 8.5 4C10.24 4 11.79 4.82 12.8 6.09C13.21 5.6 13.73 5.2 14.32 4.93C14.91 4.66 15.56 4.53 16.21 4.56C16.86 4.59 17.5 4.78 18.07 5.11C18.64 5.44 19.12 5.91 19.47 6.47C19.82 7.03 20.02 7.66 20.06 8.31C20.1 8.96 19.99 9.61 19.73 10.2C19.47 10.79 19.07 11.32 18.56 11.73C18.05 12.14 17.44 12.42 16.8 12.54" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    <circle cx="12" cy="17" r="2" fill="white" fillOpacity="0.8"/>
                  </svg>
                </span>
                <span className="font-bold text-gray-900 dark:text-white tracking-tight">
                  Virtual <span className="bg-gradient-to-r from-violet-600 to-purple-500 bg-clip-text text-transparent">Friend Zone</span>
                </span>
              </span>
            ) : title}
          </h1>
          <div className="w-16 flex justify-end items-center gap-1">
            {headerRight}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main
        className="flex-1 overflow-auto"
        style={{
          paddingLeft: "var(--safe-left)",
          paddingRight: "var(--safe-right)",
        }}
      >
        {children}
      </main>

      {/* Bottom Navigation Bar */}
      <nav
        className="sticky bottom-0 z-50 bg-white/90 dark:bg-gray-900/90 backdrop-blur-md border-t border-gray-200 dark:border-gray-700"
        style={{ paddingBottom: "var(--safe-bottom)" }}
      >
        <div className="flex justify-around max-w-4xl mx-auto">
          {[
            { page: "Home", label: "My Friends", icon: Users },
            { page: "Dashboard", label: "Log", icon: BarChart2 },
            { page: "Settings", label: "Settings", icon: Settings },
          ].map(({ page, label, icon: Icon }) => {
            const active = currentPageName === page;
            return (
              <Link
                key={page}
                to={createPageUrl(page)}
                className={`flex flex-col items-center gap-0.5 py-2 px-6 select-none transition-colors ${
                  active
                    ? "text-purple-600 dark:text-purple-400"
                    : "text-gray-400 dark:text-gray-500 hover:text-gray-600"
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-xs font-medium">{label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
