import Link from "next/link";

export default function Home() {
  return (
    <main className="relative min-h-screen overflow-hidden bg-[#170B14] text-[#FFF4F0] flex flex-col">

      {/* BACKGROUND DECORATION */}

      <div className="absolute top-[-200px] left-1/2 -translate-x-1/2 w-[700px] h-[500px] rounded-full bg-pink-600/[0.07] blur-[140px] pointer-events-none" />

      <div className="absolute bottom-0 right-0 w-[500px] h-[400px] rounded-full bg-rose-900/[0.10] blur-[130px] pointer-events-none" />

      {/* NAVIGATION */}

      <nav className="relative z-10 max-w-7xl w-full mx-auto flex items-center justify-between px-6 md:px-12 py-7 md:py-9">

        {/* ORIGINAL BLINDDATE LOGO */}

        <Link href="/" aria-label="BlindDate homepage">

          <img
            src="/blinddate-logo.webp"
            alt="BLINDDATE"
            className="w-[220px] md:w-[320px] h-auto object-contain -ml-5 md:-ml-10"
          />

        </Link>

        <Link
          href="/entry"
          className="group rounded-full border border-pink-400/40 bg-pink-500/[0.08] px-7 md:px-9 py-3 text-sm md:text-base font-medium tracking-wide text-[#FFF4F0] transition-all duration-300 hover:bg-pink-600 hover:border-pink-500 hover:shadow-[0_0_25px_rgba(236,72,153,0.25)]"
        >
          Get Started
          <span className="ml-2 text-pink-300 group-hover:text-white transition-colors">
            →
          </span>
        </Link>

      </nav>

      {/* HERO SECTION */}

      <section className="relative z-10 flex flex-1 flex-col items-center justify-center px-6 text-center py-24 md:py-32">

        {/* EYEBROW */}

        <div className="flex items-center gap-4 mb-10">

          <span className="h-px w-10 bg-pink-500/50" />

          <p className="text-[10px] md:text-xs uppercase tracking-[0.4em] text-pink-300">
            Beyond First Impressions
          </p>

          <span className="h-px w-10 bg-pink-500/50" />

        </div>

        {/* MAIN HEADING */}

        <h1
          className="max-w-5xl text-5xl sm:text-6xl md:text-8xl leading-[1.12] font-normal tracking-tight"
          style={{
            fontFamily: "Georgia, 'Times New Roman', serif",
          }}
        >

          Meet Someone.

          <br />

          <span className="italic text-[#EC4899]">
            Without Knowing Them.
          </span>

        </h1>

        {/* DIVIDER */}

        <div className="flex items-center gap-3 mt-10 mb-8">

          <span className="h-px w-8 bg-pink-500/40" />

          <span className="text-pink-400 text-xl">
            ♡
          </span>

          <span className="h-px w-8 bg-pink-500/40" />

        </div>

        {/* DESCRIPTION */}

        <p className="max-w-xl text-base md:text-lg leading-8 text-[#C1AEB9] font-light">

          Forget appearances. Forget expectations.

          <br className="hidden sm:block" />

          Connect anonymously, discover chemistry,
          and let genuine connections happen.

        </p>

        {/* CTA BUTTON */}

        <Link
          href="/entry"
          className="group relative mt-12 inline-flex items-center justify-center gap-3 overflow-hidden rounded-full bg-gradient-to-r from-[#D92772] to-[#EC4899] px-10 md:px-14 py-5 text-base md:text-lg font-semibold tracking-wide text-white shadow-[0_8px_35px_rgba(236,72,153,0.18)] transition-all duration-300 hover:scale-[1.04] hover:shadow-[0_8px_45px_rgba(236,72,153,0.35)]"
        >

          <span className="relative z-10">
            Start Your Blind Date
          </span>

          <span className="relative z-10 transition-transform duration-300 group-hover:translate-x-2">
            →
          </span>

        </Link>

        {/* PRIVACY DETAILS */}

        <div className="flex items-center gap-3 mt-9 text-xs md:text-sm tracking-wide text-[#A9919E]">

          <span>18+ Only</span>

          <span className="text-pink-500/60">|</span>

          <span>Anonymous</span>

          <span className="text-pink-500/60">|</span>

          <span>Private</span>

        </div>

      </section>

      {/* FOOTER */}

      <footer className="relative z-10 border-t border-[#593044]/40 px-6 py-7 text-center">

        <p className="text-xs md:text-sm tracking-wide text-[#A9919E]">

          Connect Beyond Appearances.

          <span className="mx-2 text-pink-500/50">·</span>

          © 2026 BLINDDATE.

        </p>

      </footer>

    </main>
  );
}