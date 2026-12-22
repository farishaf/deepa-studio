"use client";

import { useSyncExternalStore } from "react";
import * as db from "./actions";
import { newId, type Item, type Project, type StudioData } from "./model";

export * from "./model";

/* ---------- store ----------
 * The database is the source of truth; the page passes its rows in through `hydrate`.
 * Edits show instantly, then are saved in the background: one server call at a time (in order),
 * and rapid edits to the same record (typing a title) are merged into one save after a short pause. */

type State = StudioData & { ready: boolean };
const SERVER: State = { projects: [], items: [], ready: false };

let state: State = SERVER;
const listeners = new Set<() => void>();

function set(next: Partial<StudioData>) {
  state = { ...state, ...next, ready: true };
  listeners.forEach((l) => l());
}

/** Called by each studio page with the rows the server rendered. Client-only: the module is shared between requests on the server.
 *  While edits are still on their way to the database, the rows may predate them, so the local state is kept. */
export function hydrate(data: StudioData) {
  if (typeof window !== "undefined" && !pending.size && !inflight) state = { ...data, ready: true };
}

export function useStudio() {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => state,
    () => SERVER,
  );
}

/* ---------- save queue ---------- */

let chain: Promise<unknown> = Promise.resolve();
let failed = false;
let inflight = 0;
const pending = new Map<string, { timer: ReturnType<typeof setTimeout>; run: () => Promise<unknown>; after?: string }>();

function queue(run: () => Promise<unknown>) {
  inflight++;
  chain = chain.then(run).finally(() => inflight--).catch((e) => {
    console.error(e);
    if (!failed) {
      failed = true;
      alert("Gagal menyimpan perubahan ke database. Muat ulang halaman untuk melihat data terakhir yang tersimpan.");
    }
  });
  return chain;
}
function flush(key: string) {
  const p = pending.get(key);
  if (!p) return;
  clearTimeout(p.timer);
  pending.delete(key);
  if (p.after) flush(p.after); // a new item's project must reach the database first
  queue(p.run);
}
function later(key: string, run: () => Promise<unknown>, after?: string) {
  clearTimeout(pending.get(key)?.timer);
  pending.set(key, { run, after, timer: setTimeout(() => flush(key), 500) });
}
function cancel(key: string) {
  clearTimeout(pending.get(key)?.timer);
  pending.delete(key);
}

// Leaving with unsaved edits: send them now and ask the browser to hold the page.
if (typeof window !== "undefined") {
  window.addEventListener("beforeunload", (e) => {
    if (!pending.size) return;
    [...pending.keys()].forEach(flush);
    e.preventDefault();
  });
}

const saveItem = (i: Item) => later("i:" + i.id, () => db.saveItem(i), "p:" + i.projectId);
const saveProject = (p: Project) => later("p:" + p.id, () => db.saveProject(p));

/* ---------- actions ---------- */

export const actions = {
  addProject(partial: Partial<Project> = {}): string {
    const p: Project = { id: newId(), name: "Project baru", description: "", archived: false, ...partial };
    set({ projects: [...state.projects, p] });
    saveProject(p);
    return p.id;
  },
  updateProject(id: string, patch: Partial<Project>) {
    const projects = state.projects.map((p) => (p.id === id ? { ...p, ...patch, id } : p));
    set({ projects });
    saveProject(projects.find((p) => p.id === id)!);
  },
  removeProject(id: string) {
    state.items.filter((i) => i.projectId === id).forEach((i) => cancel("i:" + i.id));
    cancel("p:" + id);
    set({ projects: state.projects.filter((p) => p.id !== id), items: state.items.filter((i) => i.projectId !== id) });
    queue(() => db.deleteProject(id));
  },

  /** Needs a project; when none exists yet, a "Umum" project is made for it. */
  add(partial: Partial<Item> & { start: string }): string {
    const projectId = partial.projectId ?? state.projects[0]?.id ?? actions.addProject({ name: "Umum" });
    const item: Item = {
      id: newId(),
      title: "Item baru",
      type: "content",
      status: "idea",
      owner: "Tim",
      channel: "-",
      end: partial.start,
      progress: 0,
      description: "",
      ...partial,
      projectId,
    };
    set({ items: [...state.items, item] });
    saveItem(item);
    return item.id;
  },
  update(id: string, patch: Partial<Item>) {
    let saved: Item | undefined;
    const items = state.items.map((i) => {
      if (i.id !== id) return i;
      const n = { ...i, ...patch, id };
      if (n.end < n.start) n.end = n.start;
      if (patch.status === "done") n.progress = 100;
      return (saved = n);
    });
    set({ items });
    if (saved) saveItem(saved);
  },
  remove(id: string) {
    cancel("i:" + id);
    set({ items: state.items.filter((i) => i.id !== id) });
    queue(() => db.deleteItem(id));
  },

  /** Sends every waiting edit and resolves once the database has them all. Await it before moving
   *  to another studio page, whose server render reads the database. */
  settle() {
    [...pending.keys()].forEach(flush);
    return chain;
  },

  /** Saves a whole data set (sample data, an import); `replace` wipes what is there first. */
  async load(data: StudioData, replace: boolean) {
    [...pending.keys()].forEach(flush);
    let fresh: StudioData | undefined;
    await queue(async () => {
      fresh = await db.importStudio(data, replace);
    });
    if (fresh) set(fresh);
    return !!fresh;
  },
};
