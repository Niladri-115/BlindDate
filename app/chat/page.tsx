"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

type Message = {
  id: string;
  senderSessionId: string;
  content: string | null;
  messageType: string;
  storagePath?: string | null;
  imageUrl?: string | null;
  createdAt: string;
};

type Partner = {
  id: string;
  preferences: {
    age: number;
    gender: string;
    city: string;
  } | null;
};

type Conversation = {
  id: string;
  status: string;
  candidate: Partner;
  messages: Message[];
};

type Candidate = {
  id: string;
  age: number;
  gender: string;
  city: string;
  connectionTypes: string[];
};

// ======================================
// SVG ICONS
// ======================================

function CameraIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.6"
      className="w-5 h-5">
      <path d="M4 7h3l1.5-2h7L17 7h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1Z" />
      <circle cx="12" cy="13" r="3.5" />
    </svg>
  );
}

function ImageIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.6"
      className="w-5 h-5">
      <rect x="3" y="3" width="18" height="18" rx="3" />
      <circle cx="8.5" cy="8.5" r="1.5" />
      <path d="m21 15-5-5L5 21" />
    </svg>
  );
}

function SendIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.7"
      className="w-5 h-5">
      <path d="m22 2-7 20-4-9-9-4Z" />
      <path d="M22 2 11 13" />
    </svg>
  );
}

function UserIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.5"
      className="w-6 h-6">
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </svg>
  );
}

function MoreIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor"
      className="w-5 h-5">
      <circle cx="5" cy="12" r="1.5" />
      <circle cx="12" cy="12" r="1.5" />
      <circle cx="19" cy="12" r="1.5" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.7"
      className="w-5 h-5">
      <path d="m18 6-12 12M6 6l12 12" />
    </svg>
  );
}

function MatchIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.6"
      className="w-6 h-6">
      <path d="M12 21s-8-4.5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6.5-8 11-8 11Z" />
    </svg>
  );
}

// ======================================
// SAFE JSON RESPONSE
// ======================================

async function safeJson(response: Response) {
  const contentType =
    response.headers.get("content-type") || "";

  if (!contentType.includes("application/json")) {
    throw new Error(
      `Unexpected server response (${response.status}). Check your terminal.`
    );
  }

  return response.json();
}

// ======================================
// MAIN CHAT PAGE
// ======================================

export default function ChatPage() {
  const [conversation, setConversation] =
    useState<Conversation | null>(null);

  const [messages, setMessages] =
    useState<Message[]>([]);

  const [text, setText] = useState("");

  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [sending, setSending] = useState(false);

  const [menuOpen, setMenuOpen] = useState(false);
  const [matched, setMatched] = useState(false);
  const [showMatchPopup, setShowMatchPopup] = useState(false);

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [selectedImage, setSelectedImage] =
    useState<File | null>(null);

  const [previewUrl, setPreviewUrl] =
    useState<string | null>(null);

  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState("");

  const bottomRef = useRef<HTMLDivElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const cameraStreamRef = useRef<MediaStream | null>(null);

  // ======================================
  // IMAGE PREVIEW
  // ======================================

  useEffect(() => {
    if (!selectedImage) {
      setPreviewUrl(null);
      return;
    }

    const url = URL.createObjectURL(selectedImage);

    setPreviewUrl(url);

    return () => {
      URL.revokeObjectURL(url);
    };
  }, [selectedImage]);

  // ======================================
  // LOAD EXISTING CONVERSATION
  // ======================================

  const loadConversation = useCallback(async () => {
    const response = await fetch(
      "/api/conversations",
      {
        method: "GET",
        cache: "no-store",
      }
    );

    const data = await safeJson(response);

    if (!response.ok) {
      throw new Error(
        data.error || "Unable to load conversation."
      );
    }

    if (data.conversation) {
      setConversation(data.conversation);

      setMessages(
        data.conversation.messages || []
      );

      return true;
    }

    setConversation(null);
    setMessages([]);

    return false;
  }, []);

  // ======================================
  // INITIALIZE PAGE
  // ======================================

  useEffect(() => {
    let mounted = true;

    async function initialize() {
      try {
        await loadConversation();
      } catch (err) {
        if (mounted) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to initialize chat."
          );
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    }

    initialize();

    return () => {
      mounted = false;
    };
  }, [loadConversation]);

  // ======================================
  // FIND SOMEONE AND START CHAT
  // ======================================

  async function findSomeone() {
    if (starting) return;

    setStarting(true);
    setError("");
    setNotice("");

    try {
      const activeResponse = await fetch(
        "/api/conversations",
        {
          cache: "no-store",
        }
      );

      const activeData = await safeJson(activeResponse);

      if (!activeResponse.ok) {
        throw new Error(
          activeData.error ||
          "Unable to check existing conversation."
        );
      }

      if (activeData.conversation) {
        setConversation(activeData.conversation);

        setMessages(
          activeData.conversation.messages || []
        );

        return;
      }

      const matchResponse = await fetch(
        "/api/matching",
        {
          method: "GET",
          cache: "no-store",
        }
      );

      const matchData = await safeJson(matchResponse);

      if (!matchResponse.ok) {
        throw new Error(
          matchData.error ||
          "Unable to find a compatible person."
        );
      }

      const candidate =
        matchData.candidate as Candidate | null;

      if (!candidate?.id) {
        setNotice(
          "No compatible users are available right now. Please try again later."
        );

        return;
      }

      const createResponse = await fetch(
        "/api/conversations",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            candidateId: candidate.id,
          }),
        }
      );

      const createData = await safeJson(createResponse);

      if (!createResponse.ok) {
        throw new Error(
          createData.error ||
          "Unable to start conversation."
        );
      }

      const conversationResponse = await fetch(
        "/api/conversations",
        {
          method: "GET",
          cache: "no-store",
        }
      );

      const conversationData =
        await safeJson(conversationResponse);

      if (
        !conversationResponse.ok ||
        !conversationData.conversation
      ) {
        throw new Error(
          "Conversation was created, but could not be opened. Please refresh."
        );
      }

      setConversation(conversationData.conversation);

      setMessages(
        conversationData.conversation.messages || []
      );

      setMatched(false);
      setMenuOpen(false);

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to connect. Please try again."
      );
    } finally {
      setStarting(false);
    }
  }

  // ======================================
  // REFRESH MESSAGES AND CHECK CHAT STATUS
  // ======================================

  useEffect(() => {
    if (!conversation?.id || matched) return;

    let active = true;

    const interval = setInterval(async () => {
      try {
        const response = await fetch(
          `/api/conversations/${conversation.id}/messages`,
          {
            cache: "no-store",
          }
        );

        const data = await safeJson(response);

        if (active && response.ok) {
          setMessages(data.messages || []);

          if (data.conversationStatus === "ENDED") {
            const endingMessage =
              data.endedReason === "BLOCKED"
                ? "This user has blocked you. This conversation is no longer available."
                : data.endedReason === "USER_ENDED"
                ? "The other user has ended this conversation."
                : data.endedReason === "REJECTED"
                ? "The other user has ended this conversation."
                : "This conversation has ended.";

            setNotice(endingMessage);
            setConversation(null);
            setMessages([]);
            setMatched(false);
            setMenuOpen(false);
            setSelectedImage(null);
          }
        }
      } catch (err) {
        console.error("Message refresh error:", err);
      }
    }, 3000);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [conversation?.id, matched]);

  // ======================================
  // AUTO SCROLL
  // ======================================

  useEffect(() => {
    bottomRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  }, [messages]);

  // ======================================
  // SEND TEXT MESSAGE
  // ======================================

  async function sendTextMessage() {
    if (!conversation || !text.trim()) return;

    const content = text.trim();

    const response = await fetch(
      `/api/conversations/${conversation.id}/messages`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          content,
        }),
      }
    );

    const data = await safeJson(response);

    if (!response.ok) {
      throw new Error(
        data.error || "Unable to send message."
      );
    }

    setMessages((previous) => [
      ...previous,
      data.message,
    ]);

    setText("");
  }

  // ======================================
  // SEND IMAGE MESSAGE
  // ======================================

  async function sendImageMessage() {
    if (!conversation || !selectedImage) return;

    const formData = new FormData();

    formData.append("image", selectedImage);

    const response = await fetch(
      `/api/conversations/${conversation.id}/images`,
      {
        method: "POST",
        body: formData,
      }
    );

    const data = await safeJson(response);

    if (!response.ok) {
      throw new Error(
        data.error || "Unable to upload image."
      );
    }

    setMessages((previous) => [
      ...previous,
      data.message,
    ]);

    setSelectedImage(null);
  }

  // ======================================
  // SEND BUTTON
  // ======================================

  async function sendMessage(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (
      !conversation ||
      sending ||
      (!text.trim() && !selectedImage)
    ) {
      return;
    }

    setSending(true);
    setError("");

    try {
      if (selectedImage) {
        await sendImageMessage();
      }

      if (text.trim()) {
        await sendTextMessage();
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Message could not be sent."
      );
    } finally {
      setSending(false);
    }
  }

  // ======================================
  // IMAGE SELECTION
  // ======================================

  function selectImage(file?: File) {
    if (!file) return;

    if (
      ![
        "image/jpeg",
        "image/png",
        "image/webp",
      ].includes(file.type)
    ) {
      setError(
        "Only JPEG, PNG and WebP images are supported."
      );

      return;
    }

    if (file.size > 8 * 1024 * 1024) {
      setError("Image must be smaller than 8 MB.");
      return;
    }

    setError("");
    setSelectedImage(file);
  }

  // ======================================
  // CAMERA
  // ======================================

  async function openCamera() {
    setCameraError("");

    if (!navigator.mediaDevices?.getUserMedia) {
      setError(
        "Camera access is unavailable. Please use the gallery."
      );

      return;
    }

    try {
      const stream =
        await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: {
              ideal: "environment",
            },
          },
          audio: false,
        });

      cameraStreamRef.current = stream;

      setCameraOpen(true);

      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 100);

    } catch (err) {
      console.error("Camera error:", err);

      setCameraError(
        "Unable to access your camera. Please allow camera permission."
      );

      setCameraOpen(true);
    }
  }

  function closeCamera() {
    cameraStreamRef.current?.getTracks().forEach(
      (track) => track.stop()
    );

    cameraStreamRef.current = null;

    setCameraOpen(false);
  }

  function capturePhoto() {
    const video = videoRef.current;
    const canvas = canvasRef.current;

    if (!video || !canvas) return;

    const width = video.videoWidth;
    const height = video.videoHeight;

    if (!width || !height) {
      setCameraError("Camera is not ready.");
      return;
    }

    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext("2d");

    if (!context) return;

    context.drawImage(
      video,
      0,
      0,
      width,
      height
    );

    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setCameraError(
            "Unable to capture photograph."
          );

          return;
        }

        const file = new File(
          [blob],
          `blinddate-${Date.now()}.jpg`,
          {
            type: "image/jpeg",
          }
        );

        selectImage(file);
        closeCamera();
      },
      "image/jpeg",
      0.9
    );
  }

  // Stop camera when component unmounts.
  useEffect(() => {
    return () => {
      cameraStreamRef.current?.getTracks().forEach(
        (track) => track.stop()
      );
    };
  }, []);

  // ======================================
  // MATCH / REJECT
  // ======================================

  async function makeDecision(
    decision: "MATCH" | "REJECT"
  ) {
    if (!conversation) return;

    if (
      decision === "REJECT" &&
      !window.confirm(
        "End this conversation and reject this person?"
      )
    ) {
      return;
    }

    try {
      const response = await fetch(
        `/api/conversations/${conversation.id}/decision`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            decision,
          }),
        }
      );

      const data = await safeJson(response);

      if (!response.ok) {
        throw new Error(
          data.error || "Unable to process decision."
        );
      }

      setMenuOpen(false);

      if (data.matched) {
        setMatched(true);
        setShowMatchPopup(true);
        setNotice("");

      } else if (data.ended) {
        setConversation(null);
        setMessages([]);
        setMatched(false);

        setNotice(
          "Conversation ended. You can discover someone new."
        );

      } else {
        setNotice(
          "Your interest has been recorded. Your conversation remains open."
        );
      }

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to process decision."
      );
    }
  }

  // ======================================
  // REPORT USER
  // ======================================

  async function reportUser() {
    if (!conversation) return;

    const reason = window.prompt(
      "Enter reason: HARASSMENT, INAPPROPRIATE_CONTENT, THREATS, SPAM, IMPERSONATION or OTHER"
    );

    if (!reason) return;

    const normalized = reason.trim().toUpperCase();

    const allowed = [
      "HARASSMENT",
      "INAPPROPRIATE_CONTENT",
      "THREATS",
      "SPAM",
      "IMPERSONATION",
      "OTHER",
    ];

    if (!allowed.includes(normalized)) {
      setError("Invalid report category.");
      return;
    }

    try {
      const response = await fetch(
        `/api/conversations/${conversation.id}/report`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            reason: normalized,
          }),
        }
      );

      const data = await safeJson(response);

      if (!response.ok) {
        throw new Error(
          data.error || "Report failed."
        );
      }

      setConversation(null);
      setMessages([]);
      setMatched(false);
      setSelectedImage(null);
      setMenuOpen(false);

      setNotice(
        "Report submitted successfully. This user has been blocked and the conversation has ended."
      );

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Report failed."
      );
    }
  }

  // ======================================
  // BLOCK USER
  // ======================================

  async function blockUser() {
    if (!conversation) return;

    if (
      !window.confirm(
        "Block this person and end the conversation?"
      )
    ) {
      return;
    }

    try {
      const response = await fetch(
        `/api/conversations/${conversation.id}/block`,
        {
          method: "POST",
        }
      );

      const data = await safeJson(response);

      if (!response.ok) {
        throw new Error(
          data.error || "Block failed."
        );
      }

      setConversation(null);
      setMessages([]);
      setMatched(false);
      setSelectedImage(null);
      setMenuOpen(false);

      setNotice(
        "User blocked successfully. You can discover someone new."
      );

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Block failed."
      );
    }
  }

  // ======================================
  // END CHAT
  // ======================================

  async function endChat() {
    if (!conversation) return;

    if (
      !window.confirm(
        "Are you sure you want to end this conversation?"
      )
    ) {
      return;
    }

    try {
      const response = await fetch(
        `/api/conversations/${conversation.id}/end`,
        {
          method: "POST",
        }
      );

      const data = await safeJson(response);

      if (!response.ok) {
        throw new Error(
          data.error || "Unable to end chat."
        );
      }

      setConversation(null);
      setMessages([]);
      setMatched(false);
      setSelectedImage(null);
      setMenuOpen(false);

      setNotice("You ended this conversation.");

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to end conversation."
      );
    }
  }

  // ======================================
  // LOADING SCREEN
  // ======================================

  if (loading) {
    return (
      <main className="h-screen bg-[#100A0E] text-white flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-pink-500/30 border-t-pink-500 rounded-full animate-spin mx-auto mb-4" />

          <p className="text-sm text-white/50">
            Preparing your conversation...
          </p>
        </div>
      </main>
    );
  }

  const partner = conversation?.candidate?.preferences;

  // ======================================
  // MAIN UI
  // ======================================

  return (
    <main className="h-[100dvh] w-full bg-[#100A0E] text-[#F8F1F4] flex flex-col overflow-hidden">

      {/* HEADER */}

      <header className="h-[68px] shrink-0 border-b border-white/[0.07] bg-[#160D13] px-6 md:px-10 flex items-center justify-between">

        <a href="/" className="flex items-center">
          <img
            src="/blinddate-logo.webp"
            alt="BlindDate"
            className="h-10 w-auto object-contain"
          />
        </a>

        <nav className="flex items-center gap-8 text-sm">
          <a
            href="/chat"
            className="text-pink-400"
          >
            Discover
          </a>

          <a
            href="/inbox"
            className="text-white/60 hover:text-white transition"
          >
            Inbox
          </a>
        </nav>
      </header>

      {/* NOTIFICATIONS */}

      {(error || notice) && (
        <div className="absolute top-20 right-5 md:right-8 z-50 max-w-sm rounded-xl border border-white/10 bg-[#281923] px-5 py-4 shadow-2xl">

          <p className={error ? "text-red-300 text-sm" : "text-pink-300 text-sm"}>
            {error || notice}
          </p>

          <button
            onClick={() => {
              setError("");
              setNotice("");
            }}
            className="mt-3 text-xs text-white/40 hover:text-white/70"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* DISCOVERY */}

      {!conversation && !matched && (
        <section className="flex-1 flex items-center justify-center px-5">

          <div className="w-full max-w-lg border border-white/[0.08] bg-[#1A1117] p-8 md:p-10 text-center rounded-2xl">

            <p className="text-xs tracking-[0.3em] text-pink-400 mb-6">
              THE FIRST CONNECTION
            </p>

            <h1 className="text-4xl font-light tracking-tight mb-4">
              Meet without{" "}
              <span className="text-pink-400">
                labels.
              </span>
            </h1>

            <p className="text-white/45 text-sm leading-7 mb-9">
              Discover someone compatible. Start a private
              conversation. Let the connection develop naturally.
            </p>

            <button
              type="button"
              onClick={findSomeone}
              disabled={starting}
              className="w-full py-4 rounded-lg bg-pink-600 hover:bg-pink-500 transition font-semibold text-sm tracking-widest disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {starting
                ? "FINDING YOUR CONNECTION..."
                : "FIND SOMEONE"}
            </button>

            <p className="text-xs text-white/30 mt-5">
              Your conversation opens automatically when a compatible person is found.
            </p>

          </div>
        </section>
      )}

      {/* FULL SCREEN CHAT */}

      {conversation && (
        <section className="flex-1 min-h-0 flex flex-col">

          {/* CHAT HEADER */}

          <div className="h-[78px] shrink-0 px-5 md:px-12 border-b border-white/[0.07] bg-[#181017] flex items-center justify-between">

            <div className="flex items-center gap-4">

              <div className="w-11 h-11 rounded-full bg-[#30202B] border border-white/[0.06] flex items-center justify-center text-pink-300">
                <UserIcon />
              </div>

              <div>
                <h2 className="font-medium text-base">
                  Anonymous Partner
                </h2>

                <p className="text-xs text-white/45 mt-1">
                  {partner?.age} years · {partner?.gender} · Private conversation
                </p>
              </div>
            </div>

            {/* CONVERSATION MENU */}

            <div className="relative">

              <button
                onClick={() => setMenuOpen(!menuOpen)}
                aria-label="Conversation options"
                className="w-10 h-10 rounded-full border border-white/10 text-white/70 hover:text-pink-300 hover:border-pink-400/40 transition flex items-center justify-center"
              >
                <MoreIcon />
              </button>

              {menuOpen && (
                <div className="absolute right-0 top-12 w-60 bg-[#241720] border border-white/10 rounded-xl shadow-2xl z-30 overflow-hidden">

                  <button
                    onClick={() => makeDecision("MATCH")}
                    className="w-full flex items-center gap-3 text-left px-5 py-4 text-sm hover:bg-white/[0.06] transition"
                  >
                    <MatchIcon />
                    Match
                  </button>

                  <button
                    onClick={() => makeDecision("REJECT")}
                    className="w-full text-left px-5 py-4 text-sm text-white/80 hover:bg-white/[0.06] transition"
                  >
                    Reject conversation
                  </button>

                  <div className="h-px bg-white/10" />

                  <button
                    onClick={reportUser}
                    className="w-full text-left px-5 py-4 text-sm hover:bg-white/[0.06] transition"
                  >
                    Report user
                  </button>

                  <button
                    onClick={blockUser}
                    className="w-full text-left px-5 py-4 text-sm text-red-300 hover:bg-white/[0.06] transition"
                  >
                    Block user
                  </button>

                  <div className="h-px bg-white/10" />

                  <button
                    onClick={endChat}
                    className="w-full text-left px-5 py-4 text-sm text-red-300 hover:bg-white/[0.06] transition"
                  >
                    End Chat
                  </button>

                </div>
              )}
            </div>
          </div>

          {/* MUTUAL MATCH NOTICE */}

          {matched && (
            <div className="shrink-0 bg-pink-600/10 border-b border-pink-400/20 px-6 py-4 flex justify-between items-center">

              <p className="text-sm text-pink-200">
                You've matched! Your conversation is now in your inbox.
              </p>

              <a
                href="/inbox"
                className="text-sm font-semibold text-pink-400"
              >
                OPEN INBOX →
              </a>
            </div>
          )}

          {/* CHAT WALLPAPER */}

          <div
            className="flex-1 min-h-0 overflow-y-auto px-5 md:px-16 lg:px-28 py-8"
            style={{
              backgroundColor: "#100B10",
              backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180' viewBox='0 0 180 180'%3E%3Cg fill='none' stroke='%23D88AAE' stroke-opacity='.055' stroke-width='1.2'%3E%3Cpath d='M25 28c8-10 20-4 18 5-2 8-15 14-15 14s-13-6-15-14c-2-9 10-15 18-5ZM116 25h24v19h-24zM119 29h18M119 34h13M119 39h15'/%3E%3Ccircle cx='65' cy='105' r='13'/%3E%3Cpath d='M58 105h14M65 98v14M130 115l13 13-13 13-13-13zM25 145c8-9 17-9 25 0M37 135v20M90 15l7 7-7 7-7-7zM90 145h25M102 132v26'/%3E%3C/g%3E%3C/svg%3E")`,
              backgroundRepeat: "repeat",
              backgroundSize: "180px 180px",
            }}
          >

            <div className="max-w-5xl mx-auto space-y-6">

              {messages.length === 0 && (
                <div className="min-h-[300px] flex flex-col items-center justify-center text-center">

                  <div className="w-14 h-14 rounded-full border border-pink-400/20 bg-[#21151E] flex items-center justify-center text-pink-300 mb-5">
                    <UserIcon />
                  </div>

                  <p className="text-white/70 text-sm">
                    Your conversation starts here.
                  </p>

                  <p className="text-white/35 text-xs mt-2">
                    Say hello and get to know each other.
                  </p>

                </div>
              )}

              {messages.map((message) => {
                const mine =
                  message.senderSessionId !== conversation.candidate.id;

                const imageMessage =
                  message.messageType === "IMAGE";

                return (
                  <div
                    key={message.id}
                    className={`flex ${
                      mine ? "justify-end" : "justify-start"
                    }`}
                  >

                    <div
                      className={`max-w-[80%] md:max-w-[65%] overflow-hidden rounded-2xl ${
                        mine
                          ? "bg-[#8F2858] text-white rounded-br-sm"
                          : "bg-[#261A22] border border-white/[0.06] text-white/90 rounded-bl-sm"
                      }`}
                    >

                      {imageMessage ? (
                        <div className="p-2">

                          {message.imageUrl ? (
                            <a
                              href={message.imageUrl}
                              target="_blank"
                              rel="noreferrer"
                            >
                              <img
                                src={message.imageUrl}
                                alt="Shared image"
                                className="max-h-[360px] max-w-full rounded-lg object-contain"
                              />
                            </a>
                          ) : (
                            <div className="w-64 h-40 rounded-lg bg-black/20 flex items-center justify-center text-xs text-white/50">
                              Image loading unavailable
                            </div>
                          )}

                        </div>
                      ) : (
                        <p className="px-5 pt-3 text-sm leading-6 break-words whitespace-pre-wrap">
                          {message.content}
                        </p>
                      )}

                      <p className="px-4 pb-3 pt-1 text-[10px] text-white/45 text-right">
                        {new Date(
                          message.createdAt
                        ).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>

                    </div>
                  </div>
                );
              })}

              <div ref={bottomRef} />

            </div>
          </div>

          {/* MESSAGE COMPOSER */}

          {!matched && (
            <div className="shrink-0 border-t border-white/[0.07] bg-[#181017] px-4 md:px-12 py-4">

              <div className="max-w-5xl mx-auto">

                {/* IMAGE PREVIEW */}

                {selectedImage && previewUrl && (
                  <div className="mb-4 flex items-center gap-4 rounded-xl border border-white/10 bg-[#241720] p-3">

                    <img
                      src={previewUrl}
                      alt="Image preview"
                      className="w-16 h-16 rounded-lg object-cover"
                    />

                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-white/90">
                        Image ready to send
                      </p>

                      <p className="text-xs text-white/40 truncate mt-1">
                        {selectedImage.name}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => setSelectedImage(null)}
                      aria-label="Remove selected image"
                      className="w-9 h-9 flex items-center justify-center rounded-full text-white/50 hover:text-red-300 hover:bg-white/5"
                    >
                      <CloseIcon />
                    </button>

                  </div>
                )}

                <form
                  onSubmit={sendMessage}
                  className="flex items-center gap-3"
                >

                  {/* CAMERA BUTTON */}

                  <button
                    type="button"
                    onClick={openCamera}
                    title="Open camera"
                    aria-label="Open camera"
                    className="w-12 h-12 shrink-0 rounded-xl border border-white/10 hover:border-pink-400/50 text-white/70 hover:text-pink-300 transition flex items-center justify-center"
                  >
                    <CameraIcon />
                  </button>

                  {/* GALLERY BUTTON */}

                  <button
                    type="button"
                    onClick={() => galleryRef.current?.click()}
                    title="Choose image"
                    aria-label="Choose image from gallery"
                    className="w-12 h-12 shrink-0 rounded-xl border border-white/10 hover:border-pink-400/50 text-white/70 hover:text-pink-300 transition flex items-center justify-center"
                  >
                    <ImageIcon />
                  </button>

                  <input
                    ref={galleryRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(event) => {
                      selectImage(event.target.files?.[0]);
                      event.target.value = "";
                    }}
                  />

                  {/* TEXT INPUT */}

                  <input
                    value={text}
                    onChange={(event) =>
                      setText(event.target.value)
                    }
                    placeholder="Write a message..."
                    maxLength={2000}
                    className="flex-1 min-w-0 h-12 rounded-xl bg-[#241720] border border-white/10 px-5 text-sm outline-none focus:border-pink-500/60 transition"
                  />

                  {/* SEND BUTTON */}

                  <button
                    type="submit"
                    disabled={
                      sending ||
                      (!text.trim() && !selectedImage)
                    }
                    className="h-12 px-5 md:px-7 rounded-xl bg-pink-600 hover:bg-pink-500 disabled:opacity-40 text-sm font-semibold transition flex items-center justify-center gap-2"
                  >
                    {sending ? (
                      <span>UPLOADING...</span>
                    ) : (
                      <>
                        <SendIcon />
                        <span className="hidden sm:inline">
                          SEND
                        </span>
                      </>
                    )}
                  </button>

                </form>

                <p className="text-[10px] text-white/30 mt-3 text-center">
                  Your conversation is private. Treat each other with respect.
                </p>

              </div>
            </div>
          )}

        </section>
      )}

      {/* MATCHED SCREEN */}

      {matched && !conversation && (
        <section className="flex-1 flex items-center justify-center">

          <div className="text-center">

            <h1 className="text-4xl font-light mb-4">
              It's a{" "}
              <span className="text-pink-400">
                match.
              </span>
            </h1>

            <a
              href="/inbox"
              className="inline-block mt-6 bg-pink-600 hover:bg-pink-500 px-8 py-4 rounded-lg"
            >
              OPEN INBOX
            </a>

          </div>
        </section>
      )}

      {/* MUTUAL MATCH POPUP */}

      {showMatchPopup && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/75 backdrop-blur-sm px-5">

          <div className="w-full max-w-md rounded-3xl border border-pink-400/20 bg-[#21131D] px-8 py-12 text-center shadow-2xl">

            <div className="mx-auto mb-7 flex h-20 w-20 items-center justify-center rounded-full border border-pink-400/30 bg-pink-500/10 text-pink-300">
              <MatchIcon />
            </div>

            <p className="mb-3 text-xs tracking-[0.35em] text-pink-400">
              A NEW CONNECTION
            </p>

            <h2 className="mb-4 text-4xl font-light text-white">
              It's a Match!
            </h2>

            <p className="mb-8 text-sm leading-7 text-white/55">
              You both liked each other. Your conversation is ready in your inbox.
            </p>

            <a
              href="/inbox"
              className="inline-flex w-full items-center justify-center rounded-xl bg-pink-600 px-6 py-4 text-sm font-semibold tracking-widest text-white transition hover:bg-pink-500"
            >
              OPEN INBOX
            </a>

            <button
              type="button"
              onClick={() => setShowMatchPopup(false)}
              className="mt-4 text-xs text-white/45 transition hover:text-white/80"
            >
              CONTINUE CONVERSATION
            </button>

          </div>
        </div>
      )}

      {/* CAMERA MODAL */}

      {cameraOpen && (
        <div className="fixed inset-0 z-[100] bg-black/90 flex items-center justify-center p-4">

          <div className="w-full max-w-2xl bg-[#1A1117] border border-white/10 rounded-2xl overflow-hidden shadow-2xl">

            <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">

              <h3 className="text-sm font-medium">
                Take a photograph
              </h3>

              <button
                onClick={closeCamera}
                aria-label="Close camera"
                className="text-white/60 hover:text-white"
              >
                <CloseIcon />
              </button>

            </div>

            {cameraError ? (
              <div className="p-10 text-center">
                <p className="text-red-300 text-sm">
                  {cameraError}
                </p>
              </div>
            ) : (
              <div className="bg-black aspect-video flex items-center justify-center">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-contain"
                />
              </div>
            )}

            <canvas
              ref={canvasRef}
              className="hidden"
            />

            <div className="p-5 flex justify-center">

              <button
                onClick={capturePhoto}
                disabled={!!cameraError}
                className="px-8 py-3 rounded-xl bg-pink-600 hover:bg-pink-500 disabled:opacity-40 text-sm font-semibold"
              >
                CAPTURE PHOTO
              </button>

            </div>
          </div>
        </div>
      )}

    </main>
  );
}