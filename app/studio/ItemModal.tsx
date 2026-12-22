"use client";

import { useState } from "react";
import Link from "next/link";
import { actions, addDays, CHANNELS, diffDays, OWNERS, STATUSES, TYPES, type Item, type ItemType, type Project, type Status } from "./store";
import { DatePicker, Field, Modal, Pill, Select, TextArea } from "./ui";

/* ---------- item detail modal (used on /studio and on a project page) ---------- */

/** `isNew`: just created, so progress isn't asked for yet (it starts at 0). */
export function ItemModal({ id, projects, items, onClose, isNew = false }: { id: string; projects: Project[]; items: Item[]; onClose: () => void; isNew?: boolean }) {
  const item = items.find((i) => i.id === id)!;
  const [confirmDel, setConfirmDel] = useState(false);
  const set = (p: Partial<Item>) => actions.update(id, p);
  const days = diffDays(item.start, item.end) + 1;
  const status = STATUSES.find((s) => s.id === item.status)!;

  return (
    <Modal label="Detail item" onClose={onClose}>
      {(close) => (
        <>
          <div className="flex items-center gap-3 border-b border-ink/10 px-6 py-4">
            <span className="font-mono text-xs text-faint">ITEM</span>
            <Pill color={status.color} size="sm">{status.label}</Pill>
            <span className="font-mono text-xs text-faint">{days} hari</span>
            <button className="btn ml-auto" onClick={close} aria-label="Tutup">✕</button>
          </div>

          <div className="flex flex-col gap-5 overflow-y-auto px-6 py-5">
            <div data-stagger>
              <input
                className="field-ghost w-full !text-2xl !font-extrabold !tracking-tight"
                value={item.title}
                onChange={(e) => set({ title: e.target.value })}
                aria-label="Judul"
                placeholder="Judul item"
                autoFocus
              />
            </div>

            <Field label="Project">
              <div data-stagger className="flex flex-col gap-1.5">
                <Select label="Project" value={item.projectId} onChange={(v) => set({ projectId: v })} options={projects.map((p) => ({ value: p.id, label: (p.name || "Tanpa nama") + (p.archived ? " (arsip)" : "") }))} />
                <Link href={`/studio/projects/${item.projectId}`} className="self-start font-mono text-xs text-faint underline-offset-2 hover:text-ink hover:underline">
                  Buka halaman project →
                </Link>
              </div>
            </Field>

            <Field label="Deskripsi" className="" >
              <div data-stagger>
                <TextArea
                  rows={4}
                  value={item.description}
                  onChange={(e) => set({ description: e.target.value })}
                  placeholder="Tulis detail: tujuan, brief, link referensi, hal yang perlu disiapkan…"
                  aria-label="Deskripsi"
                />
              </div>
            </Field>

            <div className="grid gap-5 sm:grid-cols-2" data-stagger>
              <Field label="Status">
                <div className="flex flex-wrap gap-1.5">
                  {STATUSES.map((s) => (
                    <Pill key={s.id} color={s.color} selected={item.status === s.id} onClick={() => set({ status: s.id as Status })}>{s.label}</Pill>
                  ))}
                </div>
              </Field>
              <Field label="Tipe">
                <div className="flex flex-wrap gap-1.5">
                  {TYPES.map((t) => (
                    <Pill key={t.id} selected={item.type === t.id} onClick={() => set({ type: t.id as ItemType })}>{t.label}</Pill>
                  ))}
                </div>
              </Field>
            </div>

            <div className="grid gap-4 sm:grid-cols-2" data-stagger>
              <Field label="Mulai">
                <DatePicker
                  label="Tanggal mulai"
                  value={item.start}
                  // keep the duration when the start moves
                  onChange={(d) => set({ start: d, end: addDays(d, diffDays(item.start, item.end)) })}
                />
              </Field>
              <Field label="Selesai">
                <DatePicker label="Tanggal selesai" value={item.end} min={item.start} onChange={(d) => set({ end: d })} />
              </Field>
              <Field label="PIC">
                <Select label="PIC" value={item.owner} onChange={(v) => set({ owner: v })} options={[...new Set([...OWNERS, item.owner])].map((o) => ({ value: o, label: o }))} />
              </Field>
              <Field label="Channel">
                <Select label="Channel" value={item.channel} onChange={(v) => set({ channel: v })} options={[...new Set([...CHANNELS, item.channel])].map((c) => ({ value: c, label: c === "-" ? "Tanpa channel" : c }))} />
              </Field>
            </div>

            {!isNew && (
            <div className="grid gap-4 sm:grid-cols-2" data-stagger>
              <Field label={`Progres · ${item.progress}%`}>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  className="range"
                  style={{ "--p": `${item.progress}%` } as React.CSSProperties}
                  value={item.progress}
                  onChange={(e) => set({ progress: +e.target.value })}
                  aria-label="Progres"
                />
              </Field>
            </div>
            )}
          </div>

          <div className="flex items-center justify-between border-t border-ink/10 px-6 py-4">
            {confirmDel ? (
              <span className="flex items-center gap-2 text-sm">
                Hapus permanen?
                <button className="btn !border-red-600 !bg-red-600 !text-white" onClick={() => { actions.remove(id); onClose(); }}>Ya, hapus</button>
                <button className="btn" onClick={() => setConfirmDel(false)}>Batal</button>
              </span>
            ) : (
              <button className="btn text-red-700" onClick={() => setConfirmDel(true)}>Hapus item</button>
            )}
            <button className="btn !bg-ink !text-paper" onClick={close}>Selesai</button>
          </div>
        </>
      )}
    </Modal>
  );
}

