"use client";

import { useState } from "react";

export default function EntryPage() {
  const [step, setStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [direction, setDirection] = useState<"next" | "back">("next");
  const [isAnimating, setIsAnimating] = useState(false);

  const [form, setForm] = useState({
    age: "",
    minAge: "18",
    maxAge: "30",
    gender: "",
    interestedIn: "",
    location: "",
    distance: "25",
    relationship: [] as string[],
  });

  // CONNECTION TYPES

  const connectionTypes = [
    {
      name: "Casual Dating",
      description: "Something spontaneous, without expectations.",
      number: "01",
      category: "LIGHT CONNECTION",
    },
    {
      name: "Hookups",
      description: "A casual connection in the moment.",
      number: "02",
      category: "CASUAL",
    },
    {
      name: "Short-term",
      description: "Something meaningful for the present.",
      number: "03",
      category: "TEMPORARY",
    },
    {
      name: "Long-term",
      description: "A deeper connection with a future in mind.",
      number: "04",
      category: "COMMITMENT",
    },
    {
      name: "Marriage",
      description: "Looking for a lifelong companion.",
      number: "05",
      category: "LIFELONG",
    },
    {
      name: "Friendship",
      description: "Start with a conversation. See where it goes.",
      number: "06",
      category: "COMPANIONSHIP",
    },
    {
      name: "Exploring",
      description: "Open to possibilities and new experiences.",
      number: "07",
      category: "DISCOVERY",
    },
    {
      name: "Monogamy",
      description: "One person. One exclusive connection.",
      number: "08",
      category: "EXCLUSIVITY",
    },
    {
      name: "Ethical Non-monogamy",
      description: "Honest and consensual connections beyond exclusivity.",
      number: "09",
      category: "OPEN CONNECTION",
    },
  ];

  // UPDATE FORM FIELDS

  function updateField(name: string, value: string) {
    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  }

  // SELECT OR DESELECT CONNECTION PREFERENCES

  function toggleConnection(value: string) {
    setForm((prev) => ({
      ...prev,
      relationship: prev.relationship.includes(value)
        ? prev.relationship.filter((item) => item !== value)
        : [...prev.relationship, value],
    }));
  }

  // VALIDATE AND MOVE TO NEXT STEP

  function nextStep() {
    if (isAnimating || step >= 5) return;

    if (step === 1) {
      const age = Number(form.age);
      const min = Number(form.minAge);
      const max = Number(form.maxAge);

      if (
        !form.age ||
        !Number.isInteger(age) ||
        age < 18 ||
        age > 120
      ) {
        alert("You must be at least 18 years old.");
        return;
      }

      if (
        !form.minAge ||
        !form.maxAge ||
        !Number.isInteger(min) ||
        !Number.isInteger(max) ||
        min < 18 ||
        max > 120 ||
        min > max
      ) {
        alert("Please enter a valid preferred age range.");
        return;
      }
    }

    if (step === 2) {
      if (!form.gender || !form.interestedIn) {
        alert("Please select your gender preferences.");
        return;
      }
    }

    if (step === 3) {
      if (!form.location.trim()) {
        alert("Please enter your city.");
        return;
      }
    }

    if (step === 4) {
      if (form.relationship.length === 0) {
        alert("Please select at least one connection type.");
        return;
      }
    }

    setErrorMessage("");
    setDirection("next");
    setIsAnimating(true);
    setStep((prev) => Math.min(prev + 1, 5));

    window.setTimeout(() => {
      setIsAnimating(false);
    }, 450);
  }

  // GO TO PREVIOUS STEP

  function previousStep() {
    if (isAnimating || step <= 1) return;

    setErrorMessage("");
    setDirection("back");
    setIsAnimating(true);
    setStep((prev) => Math.max(prev - 1, 1));

    window.setTimeout(() => {
      setIsAnimating(false);
    }, 450);
  }

  // REGISTER ANONYMOUSLY AND REDIRECT TO CHAT

  async function joinChat() {
    if (isSubmitting) return;

    setIsSubmitting(true);
    setErrorMessage("");

    try {
      const response = await fetch("/api/session", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(form),
      });

      const data = await response.json();

      if (!response.ok) {
        setErrorMessage(
          data.error || "Unable to join. Please try again."
        );
        return;
      }

      window.location.href = "/chat";
    } catch (error) {
      console.error("Registration error:", error);
      setErrorMessage("Connection failed. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  // REUSABLE STYLING

  const inputClass =
    "w-full bg-transparent border-b border-pink-500/60 py-5 text-2xl md:text-3xl text-white outline-none placeholder:text-gray-500 focus:border-pink-400 transition-colors";

  const optionClass = (selected: boolean) =>
    `border p-5 transition-all duration-300 ${
      selected
        ? "border-pink-400 bg-[#321725] text-pink-200"
        : "border-[#51303e]/60 bg-[#21131c] text-gray-300 hover:border-pink-400/50 hover:bg-[#291723]"
    }`;

  const progress = (step / 5) * 100;

  return (
    <main className="min-h-screen overflow-hidden bg-[#170B14] text-white px-6 py-8 md:px-12 md:py-12">

      {/* HEADER */}

      <header className="max-w-7xl mx-auto flex justify-between items-center">

        <img
          src="/blinddate-logo.webp"
          alt="BLINDDATE"
          className="w-[260px] md:w-[340px] h-auto object-contain -ml-10 md:-ml-20"
        />

        <div className="border border-pink-500/40 rounded-full px-5 md:px-8 py-2 text-gray-200 text-sm md:text-lg tracking-wide">
          18+ Only
        </div>

      </header>

      {/* ANIMATED PROGRESS SLIDER */}

      <section className="max-w-7xl mx-auto mt-16 md:mt-24">

        <div className="relative h-[5px] rounded-full bg-white/[0.08] border border-pink-200/20 overflow-visible">

          <div
            className="absolute top-0 left-0 h-full rounded-full transition-[width] duration-700 ease-in-out"
            style={{
              width: `${progress}%`,
              background:
                "linear-gradient(90deg, #ec286c 0%, #ff4d91 60%, #ff91b8 100%)",
              boxShadow: "0 0 12px #f43f82, 0 0 25px #ec4899",
            }}
          />

          <div
            className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 md:w-5 md:h-5 rounded-full bg-white border-[3px] border-pink-400 transition-[left] duration-700 ease-in-out"
            style={{
              left: `${progress}%`,
              boxShadow:
                "0 0 12px #fff, 0 0 25px #ec4899, 0 0 45px #ec4899",
            }}
          />

        </div>
      </section>

      {/* MAIN CONTENT */}

      <section className="max-w-7xl mx-auto mt-24 md:mt-36">

        <div
          key={step}
          className={
            direction === "next"
              ? "step-slide-next"
              : "step-slide-back"
          }
        >

          {/* STEP 1 - AGE */}

          {step === 1 && (
            <div>

              <h2
                className="text-5xl md:text-7xl font-medium mb-7 leading-tight"
                style={{
                  fontFamily: "Georgia, 'Times New Roman', serif",
                }}
              >
                How old are{" "}
                <span className="italic text-pink-500">you?</span>
              </h2>

              <p className="text-gray-400 text-lg md:text-xl mb-16">
                Tell us your age and the age group you would like to meet.
              </p>

              <div className="max-w-xl">

                <label className="block text-gray-400 mb-4">
                  Your Age
                </label>

                <input
                  type="number"
                  min="18"
                  max="120"
                  placeholder="Enter your age"
                  value={form.age}
                  onChange={(e) =>
                    updateField("age", e.target.value)
                  }
                  className={inputClass}
                />

                <div className="mt-16">

                  <h3 className="text-2xl font-semibold mb-3">
                    Preferred Age Range
                  </h3>

                  <p className="text-gray-400 mb-8">
                    What age group would you prefer to connect with?
                  </p>

                  <div className="grid grid-cols-2 gap-10">

                    <div>
                      <label className="text-sm text-gray-400">
                        Minimum Age
                      </label>

                      <input
                        type="number"
                        min="18"
                        max="120"
                        value={form.minAge}
                        onChange={(e) =>
                          updateField("minAge", e.target.value)
                        }
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label className="text-sm text-gray-400">
                        Maximum Age
                      </label>

                      <input
                        type="number"
                        min="18"
                        max="120"
                        value={form.maxAge}
                        onChange={(e) =>
                          updateField("maxAge", e.target.value)
                        }
                        className={inputClass}
                      />
                    </div>

                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 2 - GENDER */}

          {step === 2 && (
            <div>

              <h2
                className="text-5xl md:text-7xl font-medium mb-7"
                style={{
                  fontFamily: "Georgia, 'Times New Roman', serif",
                }}
              >
                Who are{" "}
                <span className="italic text-pink-500">you?</span>
              </h2>

              <p className="text-gray-400 text-lg mb-16">
                Tell us your gender and who you are interested in meeting.
              </p>

              <div className="max-w-2xl">

                <label className="block text-gray-400 mb-5">
                  I identify as
                </label>

                <div className="grid grid-cols-2 gap-4 mb-14">

                  {["Male", "Female", "Non-binary", "Other"].map(
                    (item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() =>
                          updateField("gender", item)
                        }
                        className={optionClass(form.gender === item)}
                      >
                        {item}
                      </button>
                    )
                  )}

                </div>

                <label className="block text-gray-400 mb-5">
                  I'm interested in
                </label>

                <div className="grid grid-cols-2 gap-4">

                  {[
                    { label: "Men", value: "Male" },
                    { label: "Women", value: "Female" },
                    { label: "Non-binary", value: "Non-binary" },
                    { label: "Everyone", value: "Everyone" },
                  ].map((item) => (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() =>
                        updateField("interestedIn", item.value)
                      }
                      className={optionClass(
                        form.interestedIn === item.value
                      )}
                    >
                      {item.label}
                    </button>
                  ))}

                </div>
              </div>
            </div>
          )}

          {/* STEP 3 - LOCATION */}

          {step === 3 && (
            <div>

              <h2
                className="text-5xl md:text-7xl font-medium mb-7"
                style={{
                  fontFamily: "Georgia, 'Times New Roman', serif",
                }}
              >
                Where are{" "}
                <span className="italic text-pink-500">you?</span>
              </h2>

              <p className="text-gray-400 text-lg mb-16">
                Find people around your city or explore connections elsewhere.
              </p>

              <div className="max-w-2xl">

                <label className="block text-gray-400 mb-4">
                  Your City
                </label>

                <input
                  type="text"
                  placeholder="Type your city..."
                  value={form.location}
                  onChange={(e) =>
                    updateField("location", e.target.value)
                  }
                  className={inputClass}
                />

                <p className="text-gray-400 text-sm mt-4">
                  Enter your city manually. No GPS location required.
                </p>

                <div className="mt-16">

                  <h3 className="text-2xl font-semibold mb-3">
                    Maximum Matching Distance
                  </h3>

                  <p className="text-gray-400 mb-8">
                    How far are you willing to connect?
                  </p>

                  <div className="grid grid-cols-2 md:grid-cols-3 gap-4">

                    {[
                      "5",
                      "10",
                      "25",
                      "50",
                      "100",
                      "500",
                      "10000",
                    ].map((distance) => (
                      <button
                        key={distance}
                        type="button"
                        onClick={() =>
                          updateField("distance", distance)
                        }
                        className={optionClass(
                          form.distance === distance
                        )}
                      >
                        {distance === "10000"
                          ? "Anywhere"
                          : `${distance} KM`}
                      </button>
                    ))}

                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 4 - CONNECTION */}

          {step === 4 && (
            <div>

              <h2
                className="text-5xl md:text-7xl font-medium mb-7 leading-tight"
                style={{
                  fontFamily: "Georgia, 'Times New Roman', serif",
                }}
              >
                What are you{" "}
                <span className="italic text-pink-500">
                  looking for?
                </span>
              </h2>

              <p className="text-gray-400 text-lg mb-16">
                Every connection begins differently. Choose what feels right.
              </p>

              <div className="flex items-center justify-between mb-7 gap-4">

                <h3
                  className="text-xl md:text-2xl text-[#f6e8ee]"
                  style={{
                    fontFamily: "Georgia, 'Times New Roman', serif",
                  }}
                >
                  Your kind of connection
                </h3>

                <span className="text-[10px] md:text-xs tracking-[0.2em] text-pink-300/60 uppercase text-right">
                  Select your preferences
                </span>

              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

                {connectionTypes.map((item) => {
                  const selected = form.relationship.includes(item.name);

                  return (
                    <button
                      key={item.name}
                      type="button"
                      onClick={() => toggleConnection(item.name)}
                      aria-pressed={selected}
                      className={`group relative text-left overflow-hidden min-h-[155px] p-6 md:p-7 border transition-all duration-300 ease-out ${
                        selected
                          ? "border-pink-400/70 bg-[#321725] shadow-[0_0_24px_rgba(236,72,153,0.08)]"
                          : "border-[#51303e]/60 bg-[#21131c] hover:border-pink-400/40 hover:bg-[#291723]"
                      }`}
                    >

                      {selected && (
                        <div className="absolute inset-0 bg-gradient-to-br from-pink-500/[0.07] to-transparent pointer-events-none" />
                      )}

                      <div className="relative z-10 flex justify-between items-start">

                        <span
                          className={`text-sm tracking-[0.2em] transition-colors duration-300 ${
                            selected
                              ? "text-pink-300"
                              : "text-[#a77c91] group-hover:text-pink-300"
                          }`}
                        >
                          {item.number}
                        </span>

                        <span
                          className={`w-5 h-5 rounded-full border flex items-center justify-center transition-all duration-300 ${
                            selected
                              ? "border-pink-400 bg-pink-500"
                              : "border-[#795064] group-hover:border-pink-400"
                          }`}
                        >
                          {selected && (
                            <span className="text-white text-xs">
                              ✓
                            </span>
                          )}
                        </span>

                      </div>

                      <h4
                        className={`relative z-10 mt-6 text-2xl md:text-[27px] tracking-tight transition-colors duration-300 ${
                          selected
                            ? "text-pink-200"
                            : "text-[#f6eaf0] group-hover:text-pink-200"
                        }`}
                        style={{
                          fontFamily: "Georgia, 'Times New Roman', serif",
                          fontWeight: 400,
                        }}
                      >
                        {item.name}
                      </h4>

                      <p className="relative z-10 mt-2 text-sm text-[#b8a5af] leading-relaxed">
                        {item.description}
                      </p>

                      <span className="relative z-10 block mt-5 text-[9px] tracking-[0.24em] text-[#a77c91]/70 uppercase">
                        {item.category}
                      </span>

                    </button>
                  );
                })}

              </div>

              <div className="flex justify-between items-center mt-7 gap-4">

                <p className="text-xs text-[#b8a5af]">
                  You can select more than one preference.
                </p>

                <span className="text-xs text-pink-300/70 tracking-wider whitespace-nowrap">
                  {form.relationship.length} SELECTED
                </span>

              </div>
            </div>
          )}

          {/* STEP 5 - READY TO CONNECT */}

          {step === 5 && (
            <div className="text-center py-16 md:py-24">

              <div className="text-5xl text-pink-500 mb-8">
                ♡
              </div>

              <h2
                className="text-5xl md:text-8xl font-medium mb-8"
                style={{
                  fontFamily: "Georgia, 'Times New Roman', serif",
                }}
              >
                Ready to{" "}
                <span className="italic text-pink-500">
                  connect?
                </span>
              </h2>

              <p className="text-gray-400 text-lg md:text-xl mb-14">
                Someone out there is waiting to meet you.
                <br />
                Let's see where this goes.
              </p>

              <button
                onClick={joinChat}
                disabled={isSubmitting}
                className="bg-gradient-to-r from-pink-600 to-rose-500 px-16 py-5 text-lg md:text-xl font-semibold tracking-widest hover:shadow-[0_0_30px_rgba(236,72,153,0.35)] hover:scale-[1.03] transition-all duration-300 rounded-full disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSubmitting
                  ? "CONNECTING..."
                  : "JOIN CHAT →"}
              </button>

              {errorMessage && (
                <p className="text-red-400 text-sm mt-6">
                  {errorMessage}
                </p>
              )}

              <p className="text-gray-400 text-sm mt-8">
                Anonymous. Private. Just be yourself.
              </p>

            </div>
          )}

          {/* NAVIGATION BUTTONS */}

          <div className="flex justify-between mt-20">

            {step > 1 ? (
              <button
                onClick={previousStep}
                disabled={isSubmitting || isAnimating}
                className="border border-white/15 rounded-full px-8 py-3 text-gray-300 hover:border-pink-500 hover:text-pink-400 transition-all disabled:opacity-50"
              >
                ← BACK
              </button>
            ) : (
              <div />
            )}

            {step < 5 && (
              <button
                onClick={nextStep}
                disabled={isAnimating}
                className="bg-pink-600 disabled:opacity-50 rounded-full px-10 py-3 font-semibold tracking-wide hover:bg-pink-500 hover:shadow-[0_0_20px_rgba(236,72,153,0.25)] transition-all"
              >
                CONTINUE →
              </button>
            )}

          </div>

        </div>
      </section>

      {/* FOOTER */}

      <footer className="mt-32 border-t border-white/10 py-8 text-center text-sm text-gray-400">
        BLINDDATE © 2026 · Anonymous. Private. Yours.
      </footer>

      {/* SLIDING ANIMATION */}

      <style jsx global>{`
        @keyframes blinddate-slide-next {
          from {
            opacity: 0;
            transform: translateX(64px);
          }

          to {
            opacity: 1;
            transform: translateX(0);
          }
        }

        @keyframes blinddate-slide-back {
          from {
            opacity: 0;
            transform: translateX(-64px);
          }

          to {
            opacity: 1;
            transform: translateX(0);
          }
        }

        .step-slide-next {
          animation: blinddate-slide-next 450ms
            cubic-bezier(0.22, 1, 0.36, 1) both;
        }

        .step-slide-back {
          animation: blinddate-slide-back 450ms
            cubic-bezier(0.22, 1, 0.36, 1) both;
        }

        @media (prefers-reduced-motion: reduce) {
          .step-slide-next,
          .step-slide-back {
            animation: none;
          }
        }
      `}</style>

    </main>
  );
}