export const LOOP = "M14,34 C8,10 92,2 116,22 C134,40 92,60 52,58 C16,56 2,38 24,16";
export const BULB = "M30,8 C18,8 12,18 14,28 C15,36 22,40 23,46 L37,46 C38,40 45,36 46,28 C48,18 42,8 30,8 M24,52 L36,52";

// Hand-drawn stroke. `hover` strokes start hidden and are drawn by their host;
// the rest start drawn (final state) and are animated by the hero intro.
export function Doodle({
  d = LOOP,
  viewBox = "0 0 130 64",
  className = "",
  width = 2.5,
  stretch = true,
  hover = true,
}: { d?: string; viewBox?: string; className?: string; width?: number; stretch?: boolean; hover?: boolean }) {
  return (
    <svg
      aria-hidden
      viewBox={viewBox}
      preserveAspectRatio={stretch ? "none" : undefined}
      className={`pointer-events-none overflow-visible ${className}`}
    >
      <path
        className={hover ? "doodle-h" : "doodle-intro"}
        data-anim={hover ? undefined : ""}
        pathLength={100}
        d={d}
        fill="none"
        stroke="currentColor"
        strokeWidth={width}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray="100 200"
        strokeDashoffset={hover ? 100 : 0}
      />
    </svg>
  );
}
