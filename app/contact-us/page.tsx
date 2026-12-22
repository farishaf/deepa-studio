import type { Metadata } from "next";
import { TransitionLink } from "../PageTransition";
import { ContactForm } from "./ContactForm";

export const metadata: Metadata = {
  title: "Konsultasi gratis | DEEPA Digital Solutions",
  description: "Ceritain ide dan kebutuhan bisnis Kakak. Konsultasi pertama gratis.",
};

export default function ContactPage() {
  return (
    <div className="min-h-screen overflow-x-clip bg-sun text-ink">
      <nav className="flex items-center justify-between gap-6 bg-sun px-[clamp(20px,4vw,56px)] py-6 lg:sticky lg:top-0 lg:z-10 lg:h-[90px]">
        <TransitionLink href="/" className="flex items-center gap-2.5 text-[28px] font-extrabold tracking-[-0.03em]">
          <span className="size-[22px] rounded-full border-[2.5px] border-ink bg-paper" />
          DEEPA
        </TransitionLink>
        <TransitionLink href="/" className="py-2.5 font-mono text-sm">
          ← kembali
        </TransitionLink>
      </nav>

      <div className="grid gap-x-12 px-[clamp(20px,4vw,56px)] lg:grid-cols-[minmax(280px,1fr)_minmax(0,968px)]">
        {/* stays put on desktop while the form scrolls; scrolls on its own only if the window is too short */}
        <div className="@container lg:sticky lg:top-[90px] lg:h-[calc(100dvh-90px)] lg:overflow-y-auto">
          <header className="flex flex-col gap-6 pb-12 pt-[clamp(24px,4vw,56px)]">
            <div className="self-start font-hand text-[26px]" style={{ transform: "rotate(-3deg)" }}>
              konsul gratis ✎
            </div>
            <h1 className="m-0 text-balance text-[clamp(44px,6vw,88px)] font-extrabold leading-[0.95] tracking-[-0.04em] lg:text-[clamp(44px,20cqw,88px)]">
              Yuk, wujudin idenya.
            </h1>
            <p className="m-0 max-w-[52ch] text-pretty text-xl leading-normal">
              Ceritain dulu kebutuhan Kakak. Kami nggak bakal maksa jualan. Kami pahami dulu kondisi bisnisnya, baru kasih pilihan dan langkah yang realistis.
            </p>
          </header>
        </div>

        <main className="min-w-0 pb-[clamp(56px,8vw,112px)] lg:pt-6">
          <ContactForm />
        </main>
      </div>
    </div>
  );
}
