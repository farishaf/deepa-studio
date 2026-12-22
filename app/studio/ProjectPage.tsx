"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ItemModal } from "./ItemModal";
import { actions, hydrate, STATUSES, summarize, todayISO, useStudio, type Project, type StudioData } from "./store";
import { Field, Pill, TextArea, usePressFeedback } from "./ui";

export const shortDate = (iso: string) => new Date(iso + "T00:00:00Z").toLocaleDateString("id-ID", { timeZone: "UTC", day: "numeric", month: "short" });

export function ProjectPage({ id, initial }: { id: string; initial: StudioData }) {
  useState(() => hydrate(initial));
  const { projects, items, ready } = useStudio();
  const router = useRouter();
  const [openId, setOpenId] = useState<string | null>(null);
  const [createdId, setCreatedId] = useState<string | null>(null);
  const [confirmDel, setConfirmDel] = useState(false);
  usePressFeedback();

  const project = projects.find((p) => p.id === id);
  // deleted here or elsewhere: nothing left to show
  useEffect(() => {
    if (ready && !project) router.replace("/studio");
  }, [ready, project, router]);
  if (!ready || !project) return <main className="grid min-h-screen place-items-center font-mono text-sm text-faint">Memuat project…</main>;

  const today = todayISO();
  const list = items.filter((i) => i.projectId === id).sort((a, b) => a.start.localeCompare(b.start));
  const s = summarize(list, today);
  const set = (p: Partial<Project>) => actions.updateProject(id, p);
  const addItem = () => {
    const itemId = actions.add({ start: today, end: today, projectId: id });
    setCreatedId(itemId);
    setOpenId(itemId);
  };

  return (
    <main className="mx-auto max-w-[1000px] px-[clamp(16px,3vw,40px)] py-6">
      <nav className="mb-5 flex items-center gap-2 font-mono text-xs text-faint">
        <Link href="/studio" className="hover:text-ink hover:underline">← Studio</Link>
        <span>/</span>
        <span>Project</span>
        {project.archived && <Pill size="sm" color="#7bc47f">Diarsip</Pill>}
        {s.start && s.end && <span className="ml-auto">{shortDate(s.start)} – {shortDate(s.end)}</span>}
      </nav>

      <input
        className="field-ghost mb-5 w-full !text-4xl !font-extrabold !tracking-[-0.04em]"
        value={project.name}
        onChange={(e) => set({ name: e.target.value })}
        aria-label="Nama project"
        placeholder="Nama project"
        autoFocus={project.name === "Project baru"}
        onFocus={(e) => project.name === "Project baru" && e.target.select()}
      />

      <div className="flex flex-col gap-6">
        <Field label="Deskripsi">
          <TextArea rows={3} value={project.description} onChange={(e) => set({ description: e.target.value })} placeholder="Tujuan, klien, ruang lingkup, link penting…" aria-label="Deskripsi project" />
        </Field>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Mini label="Item" value={String(s.n)} />
          <Mini label="Selesai" value={`${s.done}/${s.n}`} />
          <Mini label="Progres" value={`${s.progress}%`} />
          <Mini label="Terlambat" value={String(s.late)} warn={s.late > 0} />
        </div>

        <section className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <h2 className="m-0 font-mono text-[11px] font-normal uppercase tracking-wider text-faint">Item · {s.n}</h2>
            <button className="btn !bg-sun font-extrabold" onClick={addItem}>+ Item</button>
          </div>
          {list.map((i) => {
            const st = STATUSES.find((x) => x.id === i.status)!;
            const late = i.end < today && i.status !== "done";
            return (
              <button
                key={i.id}
                onClick={() => setOpenId(i.id)}
                className="flex items-center gap-3 rounded-xl border border-ink/15 bg-white px-4 py-3 text-left text-sm transition-colors duration-150 hover:border-ink"
              >
                <span className="size-2 shrink-0 rounded-full" style={{ background: st.color }} />
                <span className={`min-w-0 flex-1 truncate font-bold ${i.status === "done" ? "line-through opacity-60" : ""}`}>{i.title}</span>
                <Pill size="sm" color={st.color}>{st.label}</Pill>
                <span className="hidden font-mono text-xs text-faint sm:inline">{i.owner}</span>
                <span className={`hidden font-mono text-xs sm:inline ${late ? "text-red-700" : "text-faint"}`}>{shortDate(i.start)} – {shortDate(i.end)}</span>
                <span className="w-9 text-right font-mono text-xs">{i.progress}%</span>
              </button>
            );
          })}
          {!list.length && <p className="m-0 rounded-xl border border-dashed border-ink/25 p-4 text-sm text-faint">Belum ada item di project ini.</p>}
        </section>

        <section className="flex flex-wrap items-center gap-3 rounded-2xl border border-ink/15 bg-white p-4">
          {project.archived ? (
            <>
              <span className="mr-auto text-sm">Project ini sudah diarsip dan tidak tampil di timeline, kalender, dan board.</span>
              <button className="btn" onClick={() => set({ archived: false })}>Keluarkan dari arsip</button>
            </>
          ) : (
            <>
              <span className="mr-auto text-sm text-faint">
                {s.finished ? "Semua item sudah selesai. Arsipkan agar project tidak tampil lagi di timeline dan board." : "Project bisa diarsip setelah semua item berstatus Selesai."}
              </span>
              <button className="btn !bg-ink !text-paper disabled:opacity-40" disabled={!s.finished} onClick={async () => { set({ archived: true }); await actions.settle(); router.push("/studio"); }}>
                Arsipkan project
              </button>
            </>
          )}
        </section>

        <div>
          {confirmDel ? (
            <span className="flex flex-wrap items-center gap-2 text-sm">
              Hapus project{s.n ? ` dan ${s.n} item di dalamnya` : ""}? Tidak bisa dibatalkan.
              <button className="btn !border-red-600 !bg-red-600 !text-white" onClick={async () => { actions.removeProject(id); await actions.settle(); router.replace("/studio"); }}>Ya, hapus</button>
              <button className="btn" onClick={() => setConfirmDel(false)}>Batal</button>
            </span>
          ) : (
            <button className="btn text-red-700" onClick={() => setConfirmDel(true)}>Hapus project</button>
          )}
        </div>
      </div>

      {openId && items.some((i) => i.id === openId) && <ItemModal key={openId} id={openId} isNew={openId === createdId} projects={projects} items={items} onClose={() => { setOpenId(null); setCreatedId(null); }} />}
    </main>
  );
}

function Mini({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div className={`rounded-xl border px-3 py-2 ${warn ? "border-red-500/60 bg-red-50" : "border-ink/15 bg-white"}`}>
      <div className="text-xl font-extrabold tracking-tight">{value}</div>
      <div className="font-mono text-[11px] text-faint">{label}</div>
    </div>
  );
}
