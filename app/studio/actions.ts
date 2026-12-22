"use server";

import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { STATUSES, TYPES, type Item, type Project, type StudioData } from "./model";

// Every signed-in user edits the same shared studio, so each action only checks the session.

const ID = /^[\w-]{1,64}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const str = (v: unknown, max: number) => (typeof v === "string" && v.length <= max ? v : null);

function bad(what: string): never {
  throw new Error(`Invalid ${what}`);
}

function cleanProject(p: Project): Project {
  const id = str(p?.id, 64);
  const name = str(p?.name, 200);
  const description = str(p?.description, 10_000);
  // older exports have no `archived`
  const archived = p?.archived ?? false;
  if (!id || !ID.test(id) || name === null || description === null || typeof archived !== "boolean") bad("project");
  return { id, name, description, archived };
}

function cleanItem(i: Item): Item {
  const out = {
    id: str(i?.id, 64),
    projectId: str(i?.projectId, 64),
    title: str(i?.title, 300),
    type: TYPES.some((t) => t.id === i?.type) ? i.type : null,
    status: STATUSES.some((s) => s.id === i?.status) ? i.status : null,
    owner: str(i?.owner, 100),
    channel: str(i?.channel, 100),
    start: str(i?.start, 10),
    end: str(i?.end, 10),
    progress: Number.isInteger(i?.progress) && i.progress >= 0 && i.progress <= 100 ? i.progress : null,
    description: str(i?.description, 10_000),
  };
  if (Object.values(out).some((v) => v === null)) bad("item");
  const item = out as Item;
  if (!ID.test(item.id) || !ID.test(item.projectId) || !DATE.test(item.start) || !DATE.test(item.end) || item.end < item.start) bad("item");
  return item;
}

export async function loadStudio(): Promise<StudioData> {
  await requireUser();
  const [projects, items] = await Promise.all([
    prisma.project.findMany({ orderBy: { createdAt: "asc" }, select: { id: true, name: true, description: true, archived: true } }),
    prisma.item.findMany({ orderBy: { createdAt: "asc" }, omit: { createdAt: true, updatedAt: true } }),
  ]);
  return { projects, items: items as Item[] };
}

export async function saveProject(p: Project) {
  await requireUser();
  const data = cleanProject(p);
  await prisma.project.upsert({ where: { id: data.id }, create: data, update: data });
}

/** Deletes the project and, through ON DELETE CASCADE, its items. */
export async function deleteProject(id: string) {
  await requireUser();
  await prisma.project.deleteMany({ where: { id: String(id) } });
}

export async function saveItem(i: Item) {
  await requireUser();
  const data = cleanItem(i);
  await prisma.item.upsert({ where: { id: data.id }, create: data, update: data });
}

export async function deleteItem(id: string) {
  await requireUser();
  await prisma.item.deleteMany({ where: { id: String(id) } });
}

/** Adds (or, with `replace`, swaps in) a whole data set, then returns what the database now holds. */
export async function importStudio(data: StudioData, replace: boolean): Promise<StudioData> {
  await requireUser();
  if (!Array.isArray(data?.projects) || !Array.isArray(data?.items) || data.projects.length > 1000 || data.items.length > 10_000) bad("data");
  const projects = data.projects.map(cleanProject);
  const items = data.items.map(cleanItem);
  await prisma.$transaction(async (tx) => {
    if (replace) {
      await tx.item.deleteMany();
      await tx.project.deleteMany();
    }
    for (const p of projects) await tx.project.upsert({ where: { id: p.id }, create: p, update: p });
    for (const i of items) await tx.item.upsert({ where: { id: i.id }, create: i, update: i });
  });
  return loadStudio();
}
