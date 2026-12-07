"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

type InboxMatch = {
  matchId: string;
  conversationId: string;

  partner: {
    age: number | null;
    gender: string | null;
  };

  lastMessage: {
    content: string | null;
    messageType: string;
    sentByMe: boolean;
    createdAt: string;
  } | null;

  matchedAt: string;
  updatedAt: string;
};

function formatTime(dateString: string) {
  const date = new Date(dateString);
  const now = new Date();

  if (date.toDateString() === now.toDateString()) {
    return date.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  return date.toLocaleDateString([], {
    day: "numeric",
    month: "short",
  });
}

function getInitial(gender: string | null) {
  if (!gender) return "U";
  return gender.charAt(0).toUpperCase();
}

export default function InboxPage() {
  const [matches, setMatches] = useState<InboxMatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadInbox = useCallback(async () => {
    try {
      setError("");

      const response = await fetch("/api/inbox", {
        method: "GET",
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to load inbox.");
      }

      setMatches(data.matches || []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInbox();

    const interval = setInterval(loadInbox, 5000);

    return () => clearInterval(interval);
  }, [loadInbox]);

  return (
    <main className="min-h-screen bg-[#08090c] text-white">

      {/* HEADER */}

      <header className="sticky top-0 z-20 border-b border-white/10 bg-[#08090c]/95 backdrop-blur-xl">

        <div className="mx-auto flex h-20 max-w-6xl items-center justify-between px-5">

          <Link href="/chat" className="flex items-center gap-3">

            <img
              src="/blinddate-logo.webp"
              alt="BlindDate"
              className="h-10 w-auto object-contain"
            />

          </Link>

          <nav className="flex items-center gap-6 text-sm">

            <Link
              href="/chat"
              className="text-gray-400 transition hover:text-white"
            >
              Discover
            </Link>

            <span className="border-b-2 border-white pb-1 font-medium">
              Inbox
            </span>

          </nav>

        </div>

      </header>

      {/* MAIN CONTENT */}

      <section className="mx-auto max-w-4xl px-5 py-12">

        <div className="mb-10 flex items-end justify-between">

          <div>

            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.35em] text-pink-400">
              Your connections
            </p>

            <h1 className="text-4xl font-semibold tracking-tight">
              Inbox<span className="text-pink-500">.</span>
            </h1>

            <p className="mt-3 text-sm text-gray-500">
              Your mutual matches. Your private conversations.
            </p>

          </div>

          <button
            onClick={loadInbox}
            className="rounded-full border border-white/10 px-4 py-2 text-xs text-gray-300 transition hover:border-white/30 hover:text-white"
          >
            Refresh
          </button>

        </div>

        {/* LOADING */}

        {loading && (

          <div className="flex flex-col items-center justify-center py-32">

            <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/10 border-t-pink-500" />

            <p className="mt-5 text-sm text-gray-500">
              Loading your conversations...
            </p>

          </div>

        )}

        {/* ERROR */}

        {!loading && error && (

          <div className="rounded-2xl border border-red-500/20 bg-red-500/5 p-6 text-center">

            <p className="text-sm text-red-400">
              {error}
            </p>

            <button
              onClick={loadInbox}
              className="mt-4 rounded-full bg-white px-5 py-2 text-xs font-semibold text-black hover:bg-gray-200"
            >
              Try again
            </button>

          </div>

        )}

        {/* EMPTY INBOX */}

        {!loading && !error && matches.length === 0 && (

          <div className="rounded-3xl border border-white/10 bg-white/[0.02] px-6 py-20 text-center">

            <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full border border-pink-500/20 bg-pink-500/5">

              <svg
                width="27"
                height="27"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                className="text-pink-400"
              >
                <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z" />
              </svg>

            </div>

            <h2 className="text-xl font-medium">
              Nothing here. Yet.
            </h2>

            <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-gray-500">
              When someone you like likes you back, your mutual match will appear here.
            </p>

            <Link
              href="/chat"
              className="mt-8 inline-flex rounded-full bg-white px-7 py-3 text-xs font-semibold tracking-wider text-black transition hover:bg-gray-200"
            >
              FIND SOMEONE
            </Link>

          </div>

        )}

        {/* MATCH LIST */}

        {!loading && !error && matches.length > 0 && (

          <div className="space-y-3">

            {matches.map((match) => (

              <Link
                key={match.matchId}
                href="/chat"
                className="group flex items-center gap-4 rounded-2xl border border-white/[0.08] bg-white/[0.025] p-5 transition hover:border-pink-500/30 hover:bg-white/[0.05]"
              >

                {/* AVATAR */}

                <div className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-pink-500/20 bg-gradient-to-br from-pink-500/20 to-purple-500/10">

                  <span className="text-lg font-semibold text-pink-300">
                    {getInitial(match.partner.gender)}
                  </span>

                  <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-[#111216] bg-green-400" />

                </div>

                {/* DETAILS */}

                <div className="min-w-0 flex-1">

                  <div className="flex items-center justify-between gap-3">

                    <h3 className="truncate font-medium text-white">
                      {match.partner.age
                        ? `${match.partner.age} years`
                        : "Your match"}
                    </h3>

                    <span className="shrink-0 text-[11px] text-gray-500">
                      {match.lastMessage
                        ? formatTime(match.lastMessage.createdAt)
                        : formatTime(match.matchedAt)}
                    </span>

                  </div>

                  <div className="mt-1 flex items-center justify-between gap-3">

                    <p className="truncate text-sm text-gray-500">

                      {match.lastMessage ? (

                        <>
                          {match.lastMessage.sentByMe && "You: "}

                          {match.lastMessage.content || "Sent a message"}
                        </>

                      ) : (

                        "You are mutually matched. Say hello!"

                      )}

                    </p>

                    <span className="shrink-0 text-xs text-pink-400 opacity-0 transition group-hover:opacity-100">
                      OPEN →
                    </span>

                  </div>

                  <p className="mt-2 text-[10px] uppercase tracking-[0.2em] text-gray-600">
                    {match.partner.gender || "Anonymous"}
                  </p>

                </div>

              </Link>

            ))}

          </div>

        )}

        {/* FOOTER */}

        <p className="mt-12 text-center text-[10px] uppercase tracking-[0.25em] text-gray-700">
          BLINDDATE · CONNECTION WITHOUT IDENTITY
        </p>

      </section>

    </main>
  );
}