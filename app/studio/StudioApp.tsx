"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import Link from "next/link";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { Board } from "./Board";
import { CalendarView } from "./Calendar";
import { Timeline } from "./Timeline";
import { useRouter } from "next/navigation";
import { ItemModal } from "./ItemModal";
import { shortDate } from "./ProjectPage";
import {
  actions, addDays, fromLegacy, hydrate, LEGACY_KEY, OWNERS, sampleData, summarize, TYPES, todayISO, useStudio,
  type Item, type Project, type StudioData,
} from "./store";
import { logoutAction } from "@/app/(auth)/actions";
import type { User } from "@/lib/users";
import { D, Pill, Popover, SearchIcon, Select, TextInput, usePressFeedback } from "./ui";

type View = "timeline" | "calendar" | "board";
const VIEWS: { id: View; label: string }[] = [
  { id: "timeline", label: "Timeline" },
  { id: "calendar", label: "Kalender" },
  { id: "board", label: "Board" },
];
const OWNER_OPTS = [{ value: "", label: "Semua PIC" }, ...OWNERS.map((o) => ({ value: o, label: o }))];
const TYPE_OPTS = [{ value: "", label: "Semua tipe" }, ...TYPES.map((t) => ({ value: t.id, label: t.label }))];

export function StudioApp({ user, initial }: { user: User; initial: StudioData }) {
  // load the server's rows into the store once per mount (fresh on every visit)
  useState(() => hydrate(initial));
  const { projects, items: allItems, ready } = useStudio();
  const router = useRouter();
  // archived (finished) projects stay out of the summary and the views
  const active = useMemo(() => projects.filter((p) => !p.archived), [projects]);
  const items = useMemo(() => {
    const ids = new Set(active.map((p) => p.id));
    return allItems.filter((i) => ids.has(i.projectId));
  }, [active, allItems]);
  // the view isn't rendered until the store is ready (client-only), so reading storage here can't mismatch hydration
  const [view, setView] = useState<View>(() => {
    try {
      const v = typeof window === "undefined" ? null : localStorage.getItem("deepa-studio:view");
      if (VIEWS.some((x) => x.id === v)) return v as View;
    } catch {}
    return "timeline";
  });
  const [openId, setOpenId] = useState<string | null>(null);
  const [createdId, setCreatedId] = useState<string | null>(null);
  // items an older version kept in this browser's localStorage, waiting to be moved into the database
  const [legacy, setLegacy] = useState<unknown[] | null>(() => {
    try {
      const v = typeof window === "undefined" ? null : JSON.parse(localStorage.getItem(LEGACY_KEY) ?? "null");
      return Array.isArray(v) && v.length ? v : null;
    } catch {
      return null;
    }
  });
  const [owner, setOwner] = useState("");
  const [type, setType] = useState("");
  const [q, setQ] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const indicator = useRef<HTMLSpanElement>(null);
  const tabs = useRef<Record<string, HTMLButtonElement | null>>({});
  const placed = useRef(false);

  usePressFeedback();

  const pick = (v: View) => {
    setView(v);
    try { localStorage.setItem("deepa-studio:view", v); } catch {}
  };

  // sliding pill behind the active tab
  useGSAP(
    () => {
      const b = tabs.current[view];
      if (!b || !indicator.current) return;
      const to = { x: b.offsetLeft, width: b.offsetWidth };
      if (!placed.current) gsap.set(indicator.current, to);
      else gsap.to(indicator.current, { ...to, duration: D(0.45), ease: "power3.out" });
      placed.current = true;
    },
    { dependencies: [view, ready] },
  );

  // content eases in whenever the view changes
  useGSAP(
    () => {
      if (!ready || !stage.current) return;
      gsap.from(stage.current, { opacity: 0, y: 10, duration: D(0.3), ease: "power2.out", clearProps: "opacity,transform" });
      gsap.from("[data-enter]", { opacity: 0, y: 12, duration: D(0.45), stagger: { amount: 0.4 }, ease: "power2.out", clearProps: "opacity,transform" });
    },
    { dependencies: [view, ready], scope: stage },
  );

  const today = ready ? todayISO() : "";
  const filtered = useMemo(() => {
    const names = new Map(projects.map((p) => [p.id, p.name]));
    return items.filter(
      (i) =>
        (!owner || i.owner === owner) &&
        (!type || i.type === type) &&
        (!q || (i.title + (names.get(i.projectId) ?? "") + i.description).toLowerCase().includes(q.toLowerCase())),
    );
  }, [projects, items, owner, type, q]);

  if (!ready) return <main className="grid min-h-screen place-items-center font-mono text-sm text-faint">Memuat studio…</main>;

  const stats = {
    doing: items.filter((i) => i.status === "doing").length,
    week: items.filter((i) => i.status !== "done" && i.start <= addDays(today, 7) && i.end >= today).length,
    late: items.filter((i) => i.end < today && i.status !== "done").length,
    done: items.length ? Math.round((items.filter((i) => i.status === "done").length / items.length) * 100) : 0,
  };

  // new items land in the first active project (a "Umum" one is made if there is none)
  const create = (start: string) => {
    const id = actions.add({ start, end: start, projectId: active[0]?.id ?? actions.addProject({ name: "Umum" }) });
    setCreatedId(id);
    setOpenId(id);
  };
  const openProject = (id: string) => router.push(`/studio/projects/${id}`);
  const newProject = async () => {
    const id = actions.addProject();
    await actions.settle();
    openProject(id);
  };
  const exportJson = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ projects, items: allItems }, null, 2)], { type: "application/json" }));
    a.download = `deepa-studio-${today}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const importJson = async (f: File) => {
    let data: StudioData;
    try {
      const raw = JSON.parse(await f.text());
      // older exports are a bare item array grouped by name
      data = Array.isArray(raw) ? fromLegacy(raw, []) : raw;
      if (!Array.isArray(data.projects) || !Array.isArray(data.items)) throw new Error();
    } catch {
      return alert("File tidak valid.");
    }
    if (confirm(`Ganti SEMUA data tim dengan ${data.projects.length} project dan ${data.items.length} item dari file ini?`)) await actions.load(data, true);
  };
  const importLegacy = async () => {
    if (!legacy) return;
    let data: StudioData;
    try {
      data = fromLegacy(legacy, projects);
    } catch {
      return alert("Data lama tidak bisa dibaca.");
    }
    if (await actions.load(data, false)) {
      try { localStorage.removeItem(LEGACY_KEY); } catch {}
      setLegacy(null);
    }
  };
  const dropLegacy = () => {
    if (!confirm("Hapus data lama dari browser ini? Data di database tidak terpengaruh.")) return;
    try { localStorage.removeItem(LEGACY_KEY); } catch {}
    setLegacy(null);
  };

  return (
    <main className="mx-auto max-w-[1400px] px-[clamp(16px,3vw,40px)] py-6">
      <header className="mb-5 flex flex-wrap items-end gap-x-6 gap-y-3">
        <div>
          <p className="m-0 font-mono text-xs text-faint">DEEPA · INTERNAL</p>
          <h1 className="m-0 text-4xl font-extrabold tracking-[-0.04em]">Studio</h1>
        </div>
        <nav className="relative flex rounded-full border border-ink/20 bg-white p-1" aria-label="Tampilan">
          <span ref={indicator} className="absolute inset-y-1 left-0 rounded-full bg-ink" aria-hidden />
          {VIEWS.map((v) => (
            <button
              key={v.id}
              ref={(el) => { tabs.current[v.id] = el; }}
              onClick={() => pick(v.id)}
              aria-current={view === v.id}
              className={`relative z-10 rounded-full px-4 py-1.5 text-sm font-bold transition-colors duration-300 ${view === v.id ? "text-paper" : "hover:text-ink/60"}`}
            >
              {v.label}
            </button>
          ))}
        </nav>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <button className="btn !py-2 font-extrabold" onClick={newProject}>+ Project</button>
          <button className="btn !bg-sun !py-2 font-extrabold" onClick={() => create(today)}>+ Item</button>
          <AccountMenu user={user} />
        </div>
      </header>

      <section className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Sedang dikerjakan" value={stats.doing} />
        <Stat label="Aktif 7 hari ke depan" value={stats.week} />
        <Stat label="Terlambat" value={stats.late} warn={stats.late > 0} />
        <Stat label="Selesai" value={stats.done} suffix="%" />
      </section>

      {legacy && (
        <div role="status" className="mb-5 flex flex-wrap items-center gap-2 rounded-2xl border border-ink/20 bg-sun/40 px-4 py-3 text-sm">
          <span className="mr-auto">Ada <b>{legacy.length} item lama</b> yang masih tersimpan di browser ini dan belum masuk database.</span>
          <button className="btn !bg-ink !text-paper" onClick={importLegacy}>Pindahkan ke database</button>
          <button className="btn" onClick={dropLegacy}>Hapus dari browser</button>
        </div>
      )}

      <Projects projects={projects} items={allItems} today={today} onNew={newProject} />

      {/* filters only narrow the views below, not the summary above */}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <TextInput value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari item…" aria-label="Cari item" icon={<SearchIcon />} className="w-52" />
        <Select label="Filter PIC" value={owner} onChange={setOwner} options={OWNER_OPTS} className="w-36" />
        <Select label="Filter tipe" value={type} onChange={setType} options={TYPE_OPTS} className="w-40" />
        {(q || owner || type) && (
          <button className="btn" onClick={() => { setQ(""); setOwner(""); setType(""); }}>Reset filter</button>
        )}
        {(q || owner || type) && <span className="font-mono text-xs text-faint">{filtered.length} dari {items.length} item</span>}
      </div>

      <div ref={stage}>
        {view === "timeline" && <Timeline projects={active} items={filtered} today={today} onOpen={setOpenId} />}
        {view === "calendar" && <CalendarView items={filtered} today={today} onOpen={setOpenId} onCreate={create} />}
        {view === "board" && <Board items={filtered} today={today} onOpen={setOpenId} />}
      </div>

      <footer className="mt-8 flex flex-wrap items-center gap-2 font-mono text-xs text-faint">
        <button className="btn" onClick={exportJson}>Export JSON</button>
        <button className="btn" onClick={() => fileRef.current?.click()}>Import JSON</button>
        <input ref={fileRef} type="file" accept="application/json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) importJson(f); e.target.value = ""; }} />
      </footer>

      {openId && allItems.some((i) => i.id === openId) && (
        <ItemModal key={openId} id={openId} isNew={openId === createdId} projects={projects} items={allItems} onClose={() => { setOpenId(null); setCreatedId(null); }} />
      )}
    </main>
  );
}

function AccountMenu({ user }: { user: User }) {
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => setOpen(false), []);
  const item = "block w-full rounded-xl px-3 py-2 text-left text-sm hover:bg-sun/50";
  return (
    <>
      <button ref={btn} className="btn flex items-center gap-2 !py-1.5" onClick={() => setOpen(!open)} aria-haspopup="menu" aria-expanded={open}>
        <span className="grid size-6 place-items-center rounded-full bg-ink text-xs text-paper">{user.name.slice(0, 1).toUpperCase()}</span>
        <span className="hidden max-w-28 truncate sm:inline">{user.name}</span>
      </button>
      <Popover anchor={btn} open={open} onClose={close} className="w-60">
        <div role="menu">
          <div className="border-b border-ink/10 px-3 pb-2 pt-1">
            <div className="truncate font-bold">{user.name}</div>
            <div className="mb-1.5 truncate font-mono text-xs text-faint">{user.email}</div>
            <Pill size="sm" color={user.role === "admin" ? "#f2d338" : undefined}>{user.role === "admin" ? "Admin" : "User"}</Pill>
          </div>
          <div className="pt-1.5">
            {user.role === "admin" && <Link role="menuitem" href="/studio/users" className={item}>Kelola pengguna</Link>}
            <Link role="menuitem" href="/studio/account" className={item}>Ganti password</Link>
            <form action={logoutAction}>
              <button role="menuitem" className={`${item} text-red-700`}>Keluar</button>
            </form>
          </div>
        </div>
      </Popover>
    </>
  );
}

function Stat({ label, value, suffix = "", warn }: { label: string; value: number; suffix?: string; warn?: boolean }) {
  const el = useRef<HTMLDivElement>(null);
  const shown = useRef(0);
  useGSAP(
    () => {
      const o = { v: shown.current };
      gsap.to(o, {
        v: value,
        duration: D(0.8),
        ease: "power2.out",
        onUpdate: () => {
          shown.current = o.v;
          if (el.current) el.current.textContent = Math.round(o.v) + suffix;
        },
      });
    },
    { dependencies: [value, suffix] },
  );
  return (
    <div className={`rounded-2xl border p-4 transition-colors duration-500 ${warn ? "border-red-500/60 bg-red-50" : "border-ink/15 bg-white"}`}>
      <div ref={el} className="text-3xl font-extrabold tracking-tight" aria-label={`${value}${suffix}`} />
      <div className="font-mono text-xs text-faint">{label}</div>
    </div>
  );
}

/* ---------- projects strip: active cards, finished ones folded into a box on the right ---------- */

function Projects({ projects, items, today, onNew }: { projects: Project[]; items: Item[]; today: string; onNew: () => void }) {
  const active = projects.filter((p) => !p.archived);
  const archived = projects.filter((p) => p.archived);
  return (
    <section className="mb-5 flex flex-col gap-3 md:flex-row md:items-start" aria-label="Project">
      <div className="min-w-0 flex-1">
        <h2 className="m-0 mb-2 font-mono text-xs font-normal uppercase tracking-wider text-faint">Project aktif · {active.length}</h2>
        {active.length ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {active.map((p) => {
              const s = summarize(items.filter((i) => i.projectId === p.id), today);
              return (
                <Link
                  key={p.id}
                  href={`/studio/projects/${p.id}`}
                  className="flex min-w-0 flex-col gap-2 rounded-2xl border border-ink/15 bg-white p-4 transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-ink hover:shadow-[0_6px_0_-2px_rgb(20_19_18/0.12)]"
                >
                  <span className="flex items-start gap-2">
                    <span className="min-w-0 flex-1 truncate font-extrabold">{p.name || "Tanpa nama"}</span>
                    {s.late > 0 && <Pill size="sm" color="#ef4444">{s.late} telat</Pill>}
                    {s.finished && <Pill size="sm" color="#7bc47f">Siap diarsip</Pill>}
                  </span>
                  <span className="font-mono text-xs text-faint">
                    {s.n} item{s.start && s.end ? ` · ${shortDate(s.start)} – ${shortDate(s.end)}` : ""}
                  </span>
                  <span className="mt-auto flex items-center gap-2">
                    <span className="h-1 flex-1 overflow-hidden rounded bg-ink/10"><span className="block h-full rounded bg-ink transition-[width] duration-500" style={{ width: `${s.progress}%` }} /></span>
                    <span className="font-mono text-xs">{s.progress}%</span>
                  </span>
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-dashed border-ink/25 p-4 text-sm">
            <span className="mr-auto text-faint">Belum ada project aktif. Buat project, lalu tambahkan item di dalamnya.</span>
            <button className="btn" onClick={onNew}>+ Project</button>
            {!projects.length && <button className="btn" onClick={() => actions.load(sampleData(today), false)}>Isi data contoh</button>}
          </div>
        )}
      </div>

      <details className="group w-full shrink-0 rounded-2xl border border-ink/15 bg-white md:mt-6 md:w-60">
        <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-bold [&::-webkit-details-marker]:hidden">
          <span className="size-2 rounded-full bg-[#7bc47f]" />
          Selesai
          <span className="font-mono text-xs font-normal text-faint">{archived.length}</span>
          <svg className="ml-auto text-faint transition-transform duration-300 group-open:rotate-180" width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 8l5 5 5-5" /></svg>
        </summary>
        <div className="flex max-h-72 flex-col gap-0.5 overflow-y-auto border-t border-ink/10 p-1.5">
          {archived.map((p) => (
            <Link key={p.id} href={`/studio/projects/${p.id}`} className="flex items-center gap-2 rounded-xl px-2.5 py-2 text-sm hover:bg-sun/50">
              <span className="min-w-0 flex-1 truncate">{p.name || "Tanpa nama"}</span>
              <span className="font-mono text-[10px] text-faint">{items.filter((i) => i.projectId === p.id).length} item</span>
            </Link>
          ))}
          {!archived.length && <p className="m-0 px-2.5 py-2 text-xs text-faint">Belum ada project yang diarsip.</p>}
        </div>
      </details>
    </section>
  );
}
