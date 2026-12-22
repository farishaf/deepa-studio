"use client";

import { createContext, useContext, useEffect, useRef, useTransition, type ComponentProps, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import gsap from "gsap";
import { BULB, Doodle } from "./Doodle";

// Marker zigzag that fills a 100x100 box: rows are 11 apart, the stroke is 17 wide, so no gaps.
const SCRIBBLE = "M-12,0 " + Array.from({ length: 12 }, (_, i) => `L112,${i * 11 - 18} L-12,${i * 11 + 11}`).join(" ");

const Go = createContext<(href: string) => void>(() => {});

/** Scribbles the screen over with a marker, lights a bulb, swaps the route, then rubs it out. */
export function PageTransition({ children }: { children: ReactNode }) {
  const router = useRouter();
  const overlay = useRef<HTMLDivElement>(null);
  const covered = useRef(false);
  const [pending, startTransition] = useTransition();

  const go = (href: string) => {
    const el = overlay.current!;
    if (gsap.getProperty(el, "visibility") === "visible") return; // already running
    const strokes = el.querySelectorAll(".scribble");
    const bulb = el.querySelector(".doodle-h");
    gsap
      .timeline({
        onComplete: () => {
          covered.current = true;
          startTransition(() => router.push(href));
        },
      })
      .set(el, { visibility: "visible" })
      .fromTo(strokes, { strokeDashoffset: 100 }, { strokeDashoffset: 0, duration: 0.7, stagger: 0.12, ease: "power1.inOut" })
      .fromTo(bulb, { strokeDashoffset: 100 }, { strokeDashoffset: 0, duration: 0.45, ease: "power2.inOut" }, "-=0.35");
  };

  // The new route is on screen once the transition settles; only then uncover it.
  useEffect(() => {
    if (pending || !covered.current) return;
    covered.current = false;
    const el = overlay.current!;
    gsap
      .timeline()
      .to(el.querySelector(".doodle-h"), { strokeDashoffset: -100, duration: 0.3, ease: "power2.in" })
      .to([...el.querySelectorAll(".scribble")].reverse(), { strokeDashoffset: -100, duration: 0.7, stagger: 0.12, ease: "power1.inOut" }, "-=0.15")
      .set(el, { visibility: "hidden" });
  }, [pending]);

  return (
    <Go value={go}>
      {children}
      <div ref={overlay} aria-hidden className="invisible fixed inset-0 z-[100] overflow-hidden">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full">
          {["stroke-orange", "stroke-sun"].map((c) => (
            <path key={c} d={SCRIBBLE} pathLength={100} fill="none" strokeWidth={17} strokeLinecap="round" strokeLinejoin="round" strokeDasharray="100 200" strokeDashoffset={100} className={`scribble ${c}`} />
          ))}
        </svg>
        <Doodle d={BULB} viewBox="0 0 60 60" stretch={false} className="absolute left-1/2 top-1/2 size-40 -translate-x-1/2 -translate-y-1/2 text-ink" />
      </div>
    </Go>
  );
}

export function TransitionLink({ href, ...props }: Omit<ComponentProps<typeof Link>, "href"> & { href: string }) {
  const go = useContext(Go);
  return (
    <Link
      href={href}
      onNavigate={(e) => {
        if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        e.preventDefault();
        go(href);
      }}
      {...props}
    />
  );
}
