"use client";

import { useState, type ComponentProps, type FormEvent } from "react";

const EMAIL = "halo@deepa.id";

const QUESTIONS = [
  {
    name: "Kebutuhan",
    title: "Kakak lagi butuh apa?",
    options: ["Website / landing page", "Aplikasi atau sistem (SaaS, ERP)", "Perbaikan / tambah fitur", "Logo & branding", "Desain saja (sosmed, kemasan, cetak)", "Lainnya / mau ngobrol dulu"],
  },
  {
    name: "Jadwal",
    title: "Mau mulai kapan?",
    options: ["Secepatnya (dalam 1 bulan)", "1–3 bulan lagi", "Di atas 3 bulan / belum pasti", "Masih cari-cari info"],
  },
  {
    name: "Budget",
    title: "Kira-kira budgetnya?",
    options: ["Di bawah Rp5 juta", "Rp5–20 juta", "Rp20–50 juta", "Di atas Rp50 juta", "Belum tahu / mau diskusi dulu"],
  },
];

const heading = "mb-5 p-0 text-[clamp(22px,2.6vw,30px)] font-extrabold tracking-[-0.02em]";
const control =
  "w-full rounded-xl border-2 border-ink/50 bg-white px-4 py-3 text-lg font-normal outline-none transition-[border-color,box-shadow] duration-200 hover:border-ink focus:border-ink focus:ring-4 focus:ring-sun";

const Num = ({ n }: { n: number }) => <span className="mr-2.5 font-hand text-[1.2em] font-normal">{n}.</span>;

function Field({ label, optional, ...props }: { label: string; optional?: boolean } & ComponentProps<"input">) {
  return (
    <label className="flex flex-col gap-2 font-bold">
      <span>
        {label} {optional ? <span className="font-normal text-ink/65">(opsional)</span> : <span aria-hidden>*</span>}
      </span>
      <input name={label} required={!optional} maxLength={120} className={control} {...props} />
    </label>
  );
}

export function ContactForm() {
  const [mailto, setMailto] = useState("");

  // ponytail: opens the visitor's own mail app with everything filled in, so no backend or API key.
  // Swap for a Server Action plus a mail provider when messages should be sent directly from the site.
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = [...new FormData(e.currentTarget)].filter(([, v]) => v);
    const brand = data.find(([k]) => k === "Nama bisnis / brand")?.[1];
    const body = data.map(([k, v]) => `${k}: ${v}`).join("\r\n");
    const url = `mailto:${EMAIL}?subject=${encodeURIComponent(`Konsultasi gratis: ${brand}`)}&body=${encodeURIComponent(body)}`;
    setMailto(url);
    location.href = url;
  };

  return (
    <form
      onSubmit={submit}
      onChange={() => setMailto("")}
      className="flex flex-col gap-12 rounded-[20px] [&_input]:scroll-mt-40 [&_textarea]:scroll-mt-40 border-[2.5px] border-ink bg-paper p-[clamp(20px,4vw,48px)] shadow-[6px_6px_0_#141312]"
    >
      {QUESTIONS.map((q, i) => (
        <fieldset key={q.name} className="m-0 min-w-0 border-0 p-0">
          <legend className={heading}>
            <Num n={i + 1} />
            {q.title}
          </legend>
          <div className="grid gap-x-5 gap-y-3 sm:grid-cols-2">
            {q.options.map((o) => (
              <label key={o} className="relative flex min-h-14 cursor-pointer items-center rounded-xl border-2 border-ink/20 px-7 py-3 text-lg transition-colors duration-200 hover:border-ink has-checked:border-ink has-checked:bg-orange has-checked:font-bold has-focus-visible:ring-4 has-focus-visible:ring-sun">
                <input type="radio" name={q.name} value={o} required className="absolute bottom-0 left-1/2 size-px appearance-none outline-none" />
                {o}
              </label>
            ))}
          </div>
        </fieldset>
      ))}

      <fieldset className="m-0 flex min-w-0 flex-col gap-6 border-0 p-0">
        <legend className={heading}>
          <Num n={4} />
          Kenalan dulu, yuk
        </legend>
        <Field label="Nama bisnis / brand" autoComplete="organization" />
        <Field label="Nama Kakak" autoComplete="name" />
        <div className="grid gap-6 sm:grid-cols-2">
          <Field label="Email" type="email" autoComplete="email" />
          <Field label="No. WhatsApp" type="tel" autoComplete="tel" optional />
        </div>
        <label className="flex flex-col gap-2 font-bold">
          <span>
            Cerita soal proyeknya <span aria-hidden>*</span>
          </span>
          {/* capped: mail apps start cutting off very long mailto links */}
          <textarea name="Cerita" required rows={6} maxLength={1200} placeholder="Bisnisnya apa, masalahnya di mana, pengennya jadi kayak gimana..." className={`${control} resize-y placeholder:text-ink/60`} />
        </label>

        <div className="flex flex-col gap-2">
          <label className="flex cursor-pointer items-start gap-3 text-lg">
            <input type="checkbox" required className="mt-1 size-5 shrink-0 cursor-pointer accent-ink" />
            Saya setuju data ini dipakai untuk membalas konsultasi saya.
          </label>
          <details className="pl-8">
            <summary className="cursor-pointer underline underline-offset-4">Datanya dipakai buat apa?</summary>
            <p className="m-0 mt-2 max-w-[60ch] leading-normal">
              Isi form ini masuk ke email yang Kakak kirim sendiri ke {EMAIL}. Website ini tidak menyimpannya.
            </p>
          </details>
        </div>
      </fieldset>

      <div className="flex flex-col items-start gap-4">
        <button type="submit" className="cursor-pointer rounded-full bg-ink px-[30px] py-[18px] text-lg font-extrabold text-paper transition-transform duration-200 hover:-rotate-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink active:scale-95">
          Lanjut kirim via email
        </button>
        <p role="status" className="m-0 max-w-[60ch] leading-normal">
          {mailto && (
            <>
              Emailnya sudah kami siapkan, tinggal tekan kirim di aplikasi email Kakak. Nggak kebuka?{" "}
              <a href={mailto} className="font-bold underline underline-offset-4">Coba lagi</a> atau tulis langsung ke <b>{EMAIL}</b>.
            </>
          )}
        </p>
      </div>
    </form>
  );
}
