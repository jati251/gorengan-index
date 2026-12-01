"use client";
import { useEffect, useState } from "react";
import { useFilingWatchStore } from "../stores/filingWatchStore";
import { useTranslation } from "@/features/i18n";
import { SourceStatus } from "@/features/whale/components/SourceStatus";
import { LoadingStatus, Skeleton } from "@/components/ui/skeleton";
import { OwnershipContext } from "./OwnershipContext";
import { filingContext, importFilingXml } from "../utils/context";
import { type InsiderFiling, type parseOwnershipXml } from "../utils/filings";
import {
  useInsiderFilingDetailQuery,
  useInsiderFilingsQuery,
} from "../api/useInsiderFilingsQuery";

function FilingDetailsSkeleton({ id }: { id: boolean }) {
  return (
    <div className="p-3 rounded border border-white/[0.06] bg-[#14161c]/70 space-y-2.5" role="status" aria-busy="true">
      <LoadingStatus label={id ? "Mengurai XML kepemilikan SEC…" : "Parsing SEC ownership XML…"} />
      <Skeleton className="h-4 w-44" />
      <Skeleton className="h-3 w-64 max-w-full" />
      <Skeleton className="h-16 w-full" />
    </div>
  );
}

function FilingsSkeleton({ id }: { id: boolean }) {
  return (
    <div className="space-y-2.5" role="status" aria-busy="true" aria-label={id ? "Memuat filing..." : "Loading filings..."}>
      <LoadingStatus label={id ? "Mengambil filing terbaru SEC EDGAR…" : "Loading latest SEC EDGAR filings…"} />
      <div className="grid gap-2 lg:grid-cols-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="border border-white/[0.06] rounded bg-[#14161c]/70 p-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Skeleton className="h-4 w-48 max-w-[75%]" />
              <Skeleton className="h-4 w-12 shrink-0" />
            </div>
            <Skeleton className="h-3 w-44" />
            <div className="flex gap-2 pt-0.5">
              <Skeleton className="h-6 w-20" />
              <Skeleton className="h-6 w-24" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function FilingDetails({ filing }: { filing: InsiderFiling }) {
  const id = useTranslation().locale === "id";
  const [imported, setImported] = useState<{ name: string; detail: ReturnType<typeof parseOwnershipXml> } | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const { data, isPending, error } = useInsiderFilingDetailQuery(filing);
  if (isPending) return <FilingDetailsSkeleton id={id} />;
  const detail = imported?.detail ?? data?.data;
  async function importXml(file: File | undefined) {
    if (!file) return;
    setImportError(null);
    setImported(null);
    try {
      if (file.size > 2_000_000) throw new Error(id ? "XML maksimal 2 MB." : "XML must be at most 2 MB.");
      const parsed = importFilingXml(await file.text(), filing);
      setImported({ name: file.name, detail: parsed });
    } catch (cause) { setImportError(cause instanceof Error ? cause.message : "Invalid XML"); }
  }
  return <div className="space-y-3 mt-3 text-sm">
    {error && <p role="alert">{error.message}</p>}
    {data && <SourceStatus source={data} />}
    {!data?.data && <label className="block text-xs space-y-2">
      <span>{id ? "Analisis XML SEC yang sudah kamu unduh (diproses lokal)" : "Analyze a SEC XML file you downloaded (processed locally)"}</span>
      <input type="file" accept=".xml,text/xml,application/xml" onChange={(event) => void importXml(event.target.files?.[0])} className="block w-full" />
      <span className="block text-zinc-400">{id ? "CIK emiten, periode, dan jenis amendemen diperiksa. Cocokkan accession dengan tautan dokumen asli sebelum memakai hasilnya." : "Issuer CIK, report period and amendment type are checked. Match the accession against the original document link before using the result."}</span>
    </label>}
    {importError && <p role="alert">{importError}</p>}
    {imported && <p role="status">{id ? "XML lokal" : "Local XML"}: {imported.name}</p>}
    {detail && <><h4 className="font-bold">{detail.ticker} · {detail.issuer}</h4><p>{detail.owners.map((o) => `${o.name} (${o.role || (o.director ? "Director" : "Reporting owner")})`).join("; ")}</p>
      <p>{detail.amended ? "Amendment · " : ""}10b5-1 checkbox: {detail.planned10b51 === null ? (id ? "Tidak tersedia pada XML" : "Not available in XML") : detail.planned10b51 ? "Yes" : "Not checked"}</p>
      <OwnershipContext detail={detail} />
      <p className="text-xs text-zinc-400">{id ? "P/S: pembelian/penjualan terbuka atau privat; A: award; M: exercise; F: pemotongan pajak; G: hibah. Baris derivatif dipisahkan. Laporan bersama, amendemen, dan footnote perlu ditinjau sebelum menjumlahkan transaksi." : "P/S: open-market or private purchase/sale; A: award; M: exercise; F: tax withholding; G: gift. Derivative rows are marked. Review joint owners, amendments and footnotes before aggregating."}</p>
      {detail.footnotes.map((note, i) => <p key={i} className="text-xs text-zinc-400">{note}</p>)}
    </>}
  </div>;
}
export function InsiderFilingsView() {
  const id = useTranslation().locale === "id";
  const [input, setInput] = useState("");
  const [search, setSearch] = useState("");
  const [days, setDays] = useState(30);
  const [offset, setOffset] = useState(0);
  const baselines = useFilingWatchStore((state) => state.baselines);
  const markSeen = useFilingWatchStore((state) => state.markSeen);
  const stopWatch = useFilingWatchStore((state) => state.stop);
  useEffect(() => { void useFilingWatchStore.persist.rehydrate(); }, []);
  const watchKey = `${days}:${search}`;
  const baseline = baselines[watchKey];
  const [expanded, setExpanded] = useState<string | null>(null);
  const query = new URLSearchParams({ q: search, days: String(days), offset: String(offset) });
  const { data, isPending, isFetching, error, refetch } = useInsiderFilingsQuery(search, days, offset);
  return <div className="space-y-3">
    <form onSubmit={(e) => { e.preventDefault(); setSearch(input.trim()); setOffset(0); setExpanded(null); }} className="flex flex-col md:flex-row items-stretch md:items-end gap-2">
      <label className="text-xs flex-1 min-w-0">
        <span className="text-zinc-400">{id ? "Cari emiten / insider / ticker (SEC Form 4)" : "Search issuer / insider / ticker (SEC Form 4)"}</span>
        <input maxLength={80} className="block rounded-md bg-slate-950 border border-slate-700/80 px-2.5 py-1.5 mt-1 w-full text-slate-100 font-mono text-xs focus:border-amber-400/80 focus:outline-hidden" value={input} onChange={(e) => setInput(e.target.value)} placeholder="Apple, NVIDIA, BlackRock, AAPL…" />
      </label>
      <label className="text-xs w-full md:w-32 shrink-0">
        <span className="text-slate-400">{id ? "Periode" : "Window"}</span>
        <select className="block rounded-md bg-slate-950 border border-slate-700/80 px-2 py-1.5 mt-1 w-full text-slate-100 font-mono text-xs focus:border-amber-400/80 focus:outline-hidden" value={days} onChange={(e) => { setDays(Number(e.target.value)); setOffset(0); }}>
          {[7, 30, 90].map((d) => <option value={d} key={d}>{d} {id ? "hari" : "days"}</option>)}
        </select>
      </label>
      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
        <button type="submit" className="desk-button text-xs">{id ? "Cari" : "Search"}</button>
        <button type="button" className="desk-button text-xs" disabled={isFetching} onClick={() => void refetch()}>{id ? "Segarkan" : "Refresh"}</button>
        <a
          className={`desk-button text-xs ${!data?.filings.length ? "pointer-events-none opacity-50" : ""}`}
          aria-disabled={!data?.filings.length}
          tabIndex={!data?.filings.length ? -1 : undefined}
          href={data?.filings.length ? `/api/insider-filings?${query}&format=csv` : undefined}
          download
        >
          CSV
        </a>
      </div>
    </form>

    {Object.keys(baselines).length > 0 && (
      <div className="flex items-center gap-1.5 flex-wrap text-xs">
        <span className="text-zinc-400">{id ? "Tersimpan:" : "Saved:"}</span>
        {Object.keys(baselines).map((key) => {
          const split = key.indexOf(":"), savedDays = Number(key.slice(0, split)), keywords = key.slice(split + 1);
          return <button key={key} type="button" className="desk-button text-xs" aria-pressed={watchKey === key} onClick={() => { setInput(keywords); setSearch(keywords); setDays(savedDays); setOffset(0); setExpanded(null); }}>{keywords || (id ? "Semua" : "All")} · {savedDays}d</button>;
        })}
      </div>
    )}

    {data && (
      <div className="px-2.5 py-2 rounded-md bg-slate-950/70 border border-slate-700/80 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 flex-wrap">
          <button type="button" className="desk-button text-xs" disabled={offset !== 0 || !data.filings.length || data.source.status === "stale" || data.source.status === "unavailable"} onClick={() => markSeen(watchKey, data.filings.map((f) => f.accession))}>
            {baseline ? (id ? "Tandai sudah dilihat" : "Mark seen") : (id ? "Pantau" : "Watch")}
          </button>
          {baseline && (
            <>
              <button type="button" className="desk-button text-xs" onClick={() => stopWatch(watchKey)}>
                {id ? "Berhenti" : "Stop"}
              </button>
              <span role="status" className="font-mono text-amber-400">
                {data.filings.filter((f) => !baseline.includes(f.accession)).length} {id ? "baru" : "unseen"}
              </span>
            </>
          )}
          <span className="text-zinc-400 font-mono">
            {data.total.toLocaleString()}{data.totalIsLowerBound ? "+" : ""} · {offset + 1}–{offset + data.filings.length}
          </span>
        </div>
        <SourceStatus source={data.source} />
      </div>
    )}

    {isPending && <FilingsSkeleton id={id} />}
    {error && <p role="alert" className="text-xs text-rose-300 p-2.5 bg-rose-500/10 border border-rose-500/30">{error.message}</p>}
    {data && <>
      {!data.filings.length && <p role="status" className="text-xs text-zinc-400">{data.source.status === "unavailable" ? (id ? "Sumber SEC tidak tersedia." : "SEC unavailable.") : (id ? "Tidak ada filing cocok." : "No matching filings in this window.")}</p>}
      <div className="grid gap-2 lg:grid-cols-2">
        {data.filings.map((filing) => {
          const context = filingContext(filing);
          const isOpen = expanded === filing.accession;
          return <article
            className={`rounded-md border border-slate-700/80 bg-slate-950/70 p-2.5 space-y-1.5 ${isOpen ? "lg:col-span-2 border-amber-400/70" : "hover:border-amber-400/50"} transition-colors`}
            key={filing.accession}
          >
            <div className="flex items-start justify-between gap-2">
              <strong className="text-xs sm:text-sm font-semibold text-slate-100 break-words leading-snug">{filing.names.join(" · ")}</strong>
              <span className="text-[11px] font-mono font-semibold px-1.5 py-0.5 rounded bg-slate-900 text-amber-300 border border-slate-700/80 shrink-0">
                {filing.form}{baseline && !baseline.includes(filing.accession) ? " · NEW" : ""}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 font-mono">
              Filed {filing.filedAt} · Period {filing.period ?? "—"}
              {context.periodGapDays !== null ? ` (${context.periodGapDays}d gap)` : ""}
              {context.amended ? " · Amended" : ""}
            </p>
            <div className="flex flex-wrap items-center gap-2 text-xs pt-0.5">
              <a className="underline text-amber-300 hover:text-amber-200" href={filing.url} target="_blank" rel="noopener noreferrer">{id ? "Dokumen SEC ↗" : "SEC Doc ↗"}</a>
              <button type="button" className="desk-button text-xs" aria-expanded={isOpen} onClick={() => setExpanded(isOpen ? null : filing.accession)}>
                {isOpen ? (id ? "Tutup detail" : "Hide details") : (id ? "Detail transaksi" : "Details")}
              </button>
            </div>
            {isOpen && (
              <div className="ui-fade-in pt-1.5 border-t border-slate-700/70">
                <FilingDetails filing={filing} />
              </div>
            )}
          </article>;
        })}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex gap-2">
          <button type="button" className="desk-button text-xs" disabled={offset === 0 || isFetching} onClick={() => setOffset(offset - 100)}>{id ? "Sebelumnya" : "Previous"}</button>
          <button type="button" className="desk-button text-xs" disabled={isFetching || offset >= 900 || offset + 100 >= data.total} onClick={() => setOffset(offset + 100)}>{id ? "Berikutnya" : "Next"}</button>
        </div>
        <a href="https://www.idx.co.id/id/perusahaan-tercatat/keterbukaan-informasi/" target="_blank" rel="noopener noreferrer" className="underline text-amber-300">{id ? "Keterbukaan IDX ↗" : "IDX Disclosures ↗"}</a>
      </div>
    </>}
  </div>;
}
