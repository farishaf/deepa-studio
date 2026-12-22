import { Suspense } from "react";
import { loadStudio } from "../../actions";
import { ProjectPage } from "../../ProjectPage";

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<main className="grid min-h-screen place-items-center font-mono text-sm text-faint">Memuat project…</main>}>
      <Gate params={params} />
    </Suspense>
  );
}

async function Gate({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // also checks the session. An unknown id is handled by the client: a project created a moment
  // ago may not be saved yet, and one that doesn't exist sends the user back to /studio.
  const data = await loadStudio();
  return <ProjectPage id={id} initial={data} />;
}
