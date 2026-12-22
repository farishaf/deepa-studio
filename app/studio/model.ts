// Shared by the client store and the server actions: no "use client" here.

/* ---------- types ---------- */

export const STATUSES = [
  { id: "idea", label: "Ide", color: "#b9b4ab" },
  { id: "planned", label: "Direncanakan", color: "#7fb8e6" },
  { id: "doing", label: "Dikerjakan", color: "#f2d338" },
  { id: "review", label: "Review", color: "#f0a35e" },
  { id: "done", label: "Selesai", color: "#7bc47f" },
] as const;
export type Status = (typeof STATUSES)[number]["id"];

export const TYPES = [
  { id: "content", label: "Konten" },
  { id: "marketing", label: "Marketing" },
  { id: "project", label: "Proyek klien" },
  { id: "internal", label: "Internal" },
] as const;
export type ItemType = (typeof TYPES)[number]["id"];

export const OWNERS = ["Faris", "Herlina", "Tim"] as const;
export const CHANNELS = ["Instagram", "TikTok", "LinkedIn", "Blog", "WhatsApp", "Website", "-"] as const;

export type Project = {
  id: string;
  name: string;
  description: string;
  archived: boolean;
};

export type Item = {
  id: string;
  projectId: string;
  title: string;
  type: ItemType;
  status: Status;
  owner: string;
  channel: string;
  start: string; // YYYY-MM-DD
  end: string; // inclusive
  progress: number; // 0-100
  description: string;
};

export type StudioData = { projects: Project[]; items: Item[] };

/* ---------- date helpers (UTC day math, timezone-safe) ---------- */

const DAY = 86400000;
export const toDay = (iso: string) => Math.floor(Date.parse(iso + "T00:00:00Z") / DAY);
export const fromDay = (n: number) => new Date(n * DAY).toISOString().slice(0, 10);
export const addDays = (iso: string, n: number) => fromDay(toDay(iso) + n);
export const diffDays = (a: string, b: string) => toDay(b) - toDay(a);
export const todayISO = () => {
  const d = new Date();
  return fromDay(Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / DAY));
};
export const dow = (iso: string) => new Date(iso + "T00:00:00Z").getUTCDay(); // 0 = Sunday

export const newId = () => crypto.randomUUID();

/* ---------- project summary ---------- */

export function summarize(items: Item[], today: string) {
  const n = items.length;
  const done = items.filter((i) => i.status === "done").length;
  return {
    /** every item is "Selesai": the project may be archived */
    finished: n > 0 && done === n,
    n,
    done: items.filter((i) => i.status === "done").length,
    late: items.filter((i) => i.end < today && i.status !== "done").length,
    progress: n ? Math.round(items.reduce((s, i) => s + i.progress, 0) / n) : 0,
    start: n ? items.reduce((m, i) => (i.start < m ? i.start : m), items[0].start) : null,
    end: n ? items.reduce((m, i) => (i.end > m ? i.end : m), items[0].end) : null,
  };
}

/* ---------- old browser data (v1 kept items in localStorage, grouped by a free-text `group`) ---------- */

export const LEGACY_KEY = "deepa-studio:v1";
type LegacyItem = Omit<Item, "projectId"> & { group?: string; notes?: string };

/** Turns an exported/stored v1 array into projects + items; a group whose name already exists reuses that project. */
export function fromLegacy(raw: unknown, existing: Project[]): StudioData {
  if (!Array.isArray(raw)) throw new Error("not an array");
  const byName = new Map(existing.map((p) => [p.name, p.id]));
  const projects: Project[] = [];
  const items = (raw as LegacyItem[]).map(({ group, notes, ...i }) => {
    const name = (group ?? "").trim() || "Umum";
    let projectId = byName.get(name);
    if (!projectId) {
      projectId = newId();
      byName.set(name, projectId);
      projects.push({ id: projectId, name, description: "", archived: false });
    }
    return { ...i, projectId, description: i.description ?? notes ?? "" } as Item;
  });
  return { projects, items };
}

/* ---------- sample data ---------- */

export function sampleData(t: string): StudioData {
  const p = (name: string, description: string): Project => ({ id: newId(), name, description, archived: false });
  const q1 = p("Kampanye Q1", "Kampanye konten kuartal pertama: before/after brand UMKM.");
  const kopi = p("Klien: Kopi Senja", "Website dan brand kit untuk kedai Kopi Senja.");
  const internal = p("Internal", "Pekerjaan rumah studio.");
  const mk = (
    project: Project,
    title: string,
    type: ItemType,
    status: Status,
    owner: string,
    channel: string,
    off: number,
    len: number,
    progress: number,
    description = "",
  ): Item => ({
    id: newId(),
    projectId: project.id,
    title,
    type,
    status,
    owner,
    channel,
    start: addDays(t, off),
    end: addDays(t, off + len - 1),
    progress,
    description,
  });
  return {
    projects: [q1, kopi, internal],
    items: [
      mk(q1, "Riset kompetitor & audiens", "marketing", "done", "Herlina", "-", -9, 4, 100, "Petakan 5 kompetitor lokal: gaya visual, frekuensi posting, dan celah yang bisa kita isi."),
      mk(q1, "Kalender konten 1 bulan", "marketing", "doing", "Herlina", "-", -3, 6, 60, "Tema bulan ini: before/after brand UMKM.\nTarget 12 posting: 6 Reels, 4 carousel, 2 artikel."),
      mk(q1, "Reels: proses bikin logo", "content", "planned", "Herlina", "Instagram", 4, 2, 0, "Video 30–45 detik: dari sketsa kasar sampai logo final. Musik santai, teks singkat."),
      mk(q1, "Carousel: 5 tanda website perlu redesign", "content", "idea", "Faris", "Instagram", 7, 3, 0),
      mk(q1, "Artikel blog: kenapa UMKM butuh landing page", "content", "planned", "Faris", "Blog", 9, 4, 0),
      mk(kopi, "Discovery & wireframe", "project", "done", "Faris", "-", -8, 5, 100, "Workshop kebutuhan, sitemap, dan wireframe halaman utama disetujui klien."),
      mk(kopi, "Desain UI & brand kit", "project", "doing", "Herlina", "-", -2, 7, 45),
      mk(kopi, "Development & integrasi", "project", "planned", "Faris", "-", 5, 9, 0),
      mk(kopi, "Review & rilis", "project", "idea", "Tim", "-", 14, 3, 0),
      mk(internal, "Rapikan portfolio studio", "internal", "review", "Tim", "Website", -1, 5, 80, "Tambah 3 studi kasus terbaru dan perbarui foto tim."),
      mk(internal, "Template proposal & invoice", "internal", "planned", "Tim", "-", 3, 4, 0),
    ],
  };
}
