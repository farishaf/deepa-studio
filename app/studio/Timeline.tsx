"use client";

import { useRef, useState } from "react";
import { actions, addDays, diffDays, dow, STATUSES, type Item, type Project } from "./store";

const ROW = 38;
const GROUP = 30;
const LABEL_W = 230;

type Drag = { id: string; mode: "move" | "l" | "r"; x0: number; delta: number; moved: boolean };

// rows slide when a project folds/unfolds; left/width stay instant so dragging a bar keeps up
const SLIDE = "transition-[top,height,opacity] duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none";
const FOLD_KEY = "deepa-studio:folded";

const statusColor = (s: string) => STATUSES.find((x) => x.id === s)?.color ?? "#ccc";
const fmt = (iso: string, o: Intl.DateTimeFormatOptions) =>
  new Date(iso + "T00:00:00Z").toLocaleDateString("id-ID", { timeZone: "UTC", ...o });

export function Timeline({
  projects,
  items,
  today,
  onOpen,
}: {
  projects: Project[];
  items: Item[];
  today: string;
  onOpen: (id: string) => void;
}) {
  // folded projects, remembered per browser (the timeline only renders on the client)
  const [folded, setFolded] = useState<Set<string>>(() => {
    try {
      return new Set(JSON.parse(localStorage.getItem(FOLD_KEY) ?? "[]"));
    } catch {
      return new Set();
    }
  });
  const toggle = (id: string) => {
    const next = new Set(folded);
    if (!next.delete(id)) next.add(id);
    setFolded(next);
    try { localStorage.setItem(FOLD_KEY, JSON.stringify([...next])); } catch {}
  };
  const [dayW, setDayW] = useState(34);
  const [drag, setDrag] = useState<Drag | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const scroller = useRef<HTMLDivElement>(null);

  // timeline range
  const minS = items.length ? items.reduce((m, i) => (i.start < m ? i.start : m), today) : today;
  const maxE = items.length ? items.reduce((m, i) => (i.end > m ? i.end : m), today) : today;
  const early = addDays(minS, -7);
  const origin = addDays(early, -((dow(early) + 6) % 7)); // a Monday, ≥7 days before the first item
  const total = Math.max(70, diffDays(origin, maxE) + 28);
  const W = total * dayW;

  // one group row per project (in project order), then its items; a folded project's items
  // stay mounted but collapse onto the line under its header, so folding can animate
  type Row = { kind: "g"; id: string; name: string; y: number; n: number; open: boolean } | { kind: "i"; item: Item; y: number; hidden: boolean };
  const rows: Row[] = [];
  let y = 0;
  for (const p of projects) {
    const list = items.filter((i) => i.projectId === p.id);
    if (!list.length) continue;
    const open = !folded.has(p.id);
    rows.push({ kind: "g", id: p.id, name: p.name, y, n: list.length, open });
    y += GROUP;
    for (const item of [...list].sort((a, b) => a.start.localeCompare(b.start))) {
      rows.push({ kind: "i", item, y, hidden: !open });
      if (open) y += ROW;
    }
  }
  const H = Math.max(y, 120);

  const days = Array.from({ length: total }, (_, k) => addDays(origin, k));
  const months: { label: string; left: number; width: number }[] = [];
  days.forEach((d, k) => {
    const label = fmt(d, { month: "long", year: "numeric" });
    const last = months[months.length - 1];
    if (last && last.label === label) last.width += dayW;
    else months.push({ label, left: k * dayW, width: dayW });
  });

  const shown = (it: Item) => {
    if (!drag || drag.id !== it.id) return it;
    const d = drag.delta;
    if (drag.mode === "move") return { ...it, start: addDays(it.start, d), end: addDays(it.end, d) };
    if (drag.mode === "l") return { ...it, start: addDays(it.start, Math.min(d, diffDays(it.start, it.end))) };
    return { ...it, end: addDays(it.end, Math.max(d, -diffDays(it.start, it.end))) };
  };

  const begin = (e: React.PointerEvent, id: string, mode: Drag["mode"]) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = { id, mode, x0: e.clientX, delta: 0, moved: false };
    setDrag(dragRef.current);
  };
  const move = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    const dx = e.clientX - d.x0;
    const next = { ...d, delta: Math.round(dx / dayW), moved: d.moved || Math.abs(dx) > 4 };
    dragRef.current = next;
    setDrag(next);
  };
  const end = () => {
    const d = dragRef.current;
    dragRef.current = null;
    setDrag(null);
    if (!d) return;
    if (!d.moved) return onOpen(d.id);
    const it = items.find((i) => i.id === d.id);
    if (!it || d.delta === 0) return;
    const n = shown(it);
    // `shown` reads state `drag`, which is still set in this closure
    actions.update(d.id, { start: n.start, end: n.end });
  };

  const todayX = diffDays(origin, today) * dayW;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2 text-sm">
        <button className="btn" onClick={() => scroller.current?.scrollTo({ left: Math.max(0, todayX - 200), behavior: "smooth" })}>
          Ke hari ini
        </button>
        <span className="ml-auto font-mono text-xs text-faint">Zoom</span>
        <input type="range" min={18} max={64} value={dayW} onChange={(e) => setDayW(+e.target.value)} className="w-28 accent-ink" aria-label="Zoom timeline" />
      </div>

      <div ref={scroller} className="relative max-h-[70vh] overflow-auto rounded-2xl border border-ink/15 bg-white select-none">
        {/* header */}
        <div className="sticky top-0 z-50 flex bg-paper" style={{ width: LABEL_W + W }}>
          <div className="sticky left-0 z-[60] shrink-0 border-b border-r border-ink/15 bg-paper px-3 py-2 font-mono text-xs text-faint" style={{ width: LABEL_W }}>
            ITEM · {items.length}
          </div>
          <div className="relative border-b border-ink/15" style={{ width: W, height: 52 }}>
            {months.map((m) => (
              <div key={m.label} className="absolute top-0 truncate border-r border-ink/10 px-2 py-1 text-xs font-bold capitalize" style={{ left: m.left, width: m.width }}>
                {m.label}
              </div>
            ))}
            {days.map((d, k) => {
              const wk = dow(d) === 0 || dow(d) === 6;
              return (
                <div
                  key={d}
                  className={`absolute bottom-0 text-center font-mono text-[10px] leading-[22px] ${wk ? "text-faint" : ""} ${d === today ? "bg-sun font-bold" : ""}`}
                  style={{ left: k * dayW, width: dayW }}
                >
                  {dayW >= 26 ? +d.slice(8) : +d.slice(8) % 5 === 0 ? +d.slice(8) : ""}
                </div>
              );
            })}
          </div>
        </div>

        {/* body */}
        <div className={`flex ${SLIDE}`} style={{ width: LABEL_W + W, height: H }}>
          <div className="sticky left-0 z-40 shrink-0 overflow-hidden border-r border-ink/15 bg-white" style={{ width: LABEL_W }}>
            {rows.map((r) =>
              r.kind === "g" ? (
                <button
                  key={"g" + r.id}
                  onClick={() => toggle(r.id)}
                  aria-expanded={r.open}
                  title={r.open ? "Tutup daftar item" : "Buka daftar item"}
                  className={`absolute inset-x-0 z-10 flex items-center gap-2 bg-paper px-3 text-left text-xs font-extrabold uppercase tracking-wide hover:bg-sun/50 ${SLIDE}`}
                  style={{ top: r.y, height: GROUP }}
                >
                  <svg className={`shrink-0 text-faint transition-transform duration-300 motion-reduce:transition-none ${r.open ? "" : "-rotate-90"}`} width="12" height="12" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 8l5 5 5-5" /></svg>
                  <span className="min-w-0 flex-1 truncate">{r.name || "Tanpa nama"}</span>
                  <span className="font-mono text-faint">{r.n}</span>
                </button>
              ) : (
                <button
                  key={r.item.id}
                  onClick={() => onOpen(r.item.id)}
                  tabIndex={r.hidden ? -1 : undefined}
                  aria-hidden={r.hidden || undefined}
                  className={`absolute inset-x-0 flex items-center gap-2 border-b border-ink/5 bg-white px-3 text-left text-sm hover:bg-paper ${SLIDE} ${r.hidden ? "pointer-events-none opacity-0" : ""}`}
                  style={{ top: r.y, height: ROW }}
                >
                  <span className="size-2 shrink-0 rounded-full" style={{ background: statusColor(r.item.status) }} />
                  <span className="truncate">{r.item.title}</span>
                </button>
              ),
            )}
          </div>

          <div
            className="relative"
            style={{
              width: W,
              backgroundImage: `linear-gradient(to right, rgb(20 19 18 / 0.06) 1px, transparent 1px)`,
              backgroundSize: `${dayW}px 100%`,
              backgroundPosition: `${-0}px 0`,
            }}
          >
            {/* weekend shading */}
            {days.map((d, k) =>
              dow(d) === 0 || dow(d) === 6 ? (
                <div key={d} className="absolute inset-y-0 bg-ink/[0.035]" style={{ left: k * dayW, width: dayW }} />
              ) : null,
            )}
            {rows.map((r) =>
              r.kind === "g" ? (
                <div key={"g" + r.id} className={`absolute inset-x-0 bg-paper/70 ${SLIDE}`} style={{ top: r.y, height: GROUP }} />
              ) : (
                <div key={r.item.id} className={`absolute inset-x-0 border-b border-ink/5 ${SLIDE} ${r.hidden ? "opacity-0" : ""}`} style={{ top: r.y, height: ROW }} />
              ),
            )}
            {todayX >= 0 && <div className="pointer-events-none absolute inset-y-0 z-10 w-0.5 bg-ink" style={{ left: todayX + dayW / 2 }} />}

            {rows.map((r) => {
              if (r.kind !== "i") return null;
              const hidden = r.hidden;
              const it = shown(r.item);
              const left = diffDays(origin, it.start) * dayW;
              const width = (diffDays(it.start, it.end) + 1) * dayW;
              const active = drag?.id === it.id;
              const color = statusColor(it.status);
              return (
                <div
                  key={it.id}
                  data-enter
                  onPointerDown={(e) => begin(e, it.id, "move")}
                  onPointerMove={move}
                  onPointerUp={end}
                  onPointerCancel={end}
                  title={`${it.title}\n${fmt(it.start, { day: "numeric", month: "short" })} – ${fmt(it.end, { day: "numeric", month: "short" })} · ${it.owner}`}
                  aria-hidden={hidden || undefined}
                  className={`absolute z-20 flex cursor-grab items-center overflow-hidden rounded-lg border border-ink/60 text-xs font-bold touch-none ${SLIDE} ${active ? "cursor-grabbing shadow-lg ring-2 ring-ink" : ""} ${hidden ? "pointer-events-none opacity-0" : ""}`}
                  style={{ left, width, top: r.y + 6, height: ROW - 12, background: color + "66" }}
                >
                  <div className="absolute inset-y-0 left-0" style={{ width: `${it.progress}%`, background: color }} />
                  <span className="relative truncate px-3">{it.title}</span>
                  <span onPointerDown={(e) => begin(e, it.id, "l")} onPointerMove={move} onPointerUp={end} className="absolute inset-y-0 left-0 z-10 w-2 cursor-ew-resize hover:bg-ink/25" />
                  <span onPointerDown={(e) => begin(e, it.id, "r")} onPointerMove={move} onPointerUp={end} className="absolute inset-y-0 right-0 z-10 w-2 cursor-ew-resize hover:bg-ink/25" />
                </div>
              );
            })}
            {!rows.length && <p className="p-6 text-sm text-faint">Belum ada item. Tambah lewat tombol “+ Item”.</p>}
          </div>
        </div>
      </div>
      <p className="font-mono text-xs text-faint">Geser bar untuk memindah jadwal · tarik tepi kiri/kanan untuk ubah durasi · klik untuk edit</p>
    </div>
  );
}
