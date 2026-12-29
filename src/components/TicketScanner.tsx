"use client";

import React, { useState, useRef, useEffect } from "react";
import { Customer } from "@/lib/types";
import { parseTicketText, ParsedTicketResult } from "@/lib/ticket-parser";
import {
  ScanLine,
  Upload,
  FileText,
  Image as ImageIcon,
  ClipboardPaste,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Sparkles,
} from "lucide-react";

interface TicketScannerProps {
  customers: Customer[];
  onExtracted: (result: ParsedTicketResult) => void;
}

export default function TicketScanner({ customers, onExtracted }: TicketScannerProps) {
  const [scanning, setScanning] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [progress, setProgress] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<ParsedTicketResult | null>(null);
  const [showTextMode, setShowTextMode] = useState(false);
  const [pastedText, setPastedText] = useState("");
  const [showRawPreview, setShowRawPreview] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const runParser = (rawText: string) => {
    const parsed = parseTicketText(rawText, customers);
    setLastResult(parsed);
    onExtracted(parsed);
  };

  const extractPdfTextOrOcr = async (file: File): Promise<string> => {
    setStatusMsg("Reading PDF ticket...");
    setProgress(15);

    const pdfjs = await import("pdfjs-dist");
    pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjs.getDocument({ data: arrayBuffer }).promise;
    const maxPages = Math.min(pdf.numPages, 3);
    let combinedText = "";

    for (let pageNum = 1; pageNum <= maxPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const content = await page.getTextContent();

      // Reconstruct readable lines based on Y position (6pt bucket for minor alignment offsets)
      const lineMap = new Map<number, Array<{ x: number; width: number; str: string }>>();
      for (const item of content.items as Array<{ str?: string; transform?: number[]; width?: number }>) {
        if (!item.str || !item.str.trim()) continue;
        const y = Math.round((item.transform?.[5] ?? 0) / 6) * 6;
        const x = item.transform?.[4] ?? 0;
        const width = item.width ?? 0;
        if (!lineMap.has(y)) lineMap.set(y, []);
        lineMap.get(y)!.push({ x, width, str: item.str });
      }

      const sortedYs = Array.from(lineMap.keys()).sort((a, b) => b - a);
      const pageLines = sortedYs.map((y) => {
        const items = lineMap.get(y)!.sort((a, b) => a.x - b.x);
        let line = "";
        let prevEnd = 0;
        let prevHasWidth = false;
        for (const item of items) {
          if (!line) {
            line = item.str;
          } else {
            const gap = item.x - prevEnd;
            line += (prevHasWidth && gap > 20 ? " | " : " ") + item.str;
          }
          prevHasWidth = item.width > 0;
          prevEnd = Math.max(prevEnd, item.x + item.width);
        }
        return line;
      });
      combinedText += pageLines.join("\n") + "\n";
    }

    if (combinedText.trim().length >= 30) {
      setProgress(100);
      return combinedText;
    }

    // Fallback for scanned image-only PDF: render page 1 to canvas (~2.0x A4 keeps thin airline font & digits crisp for OCR)
    setStatusMsg("Scanned PDF detected — running OCR...");
    const page = await pdf.getPage(1);
    const baseViewport = page.getViewport({ scale: 1.0 });
    const ocrScale = Math.min(2.15, Math.max(1.8, 1750 / Math.max(baseViewport.width, baseViewport.height)));
    const viewport = page.getViewport({ scale: ocrScale });
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not initialize canvas for PDF OCR.");

    canvas.width = viewport.width;
    canvas.height = viewport.height;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport, canvas } as never).promise;

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) throw new Error("Failed to render scanned PDF page.");
    return await runImageOcr(blob);
  };

  const runImageOcr = async (input: Blob | File): Promise<string> => {
    setStatusMsg("Scanning ticket image (offline OCR)...");
    setProgress(10);

    const { createWorker } = await import("tesseract.js");
    const worker = await createWorker("eng", undefined, {
      logger: (m) => {
        if (m.status === "recognizing text" && typeof m.progress === "number") {
          setProgress(Math.max(15, Math.round(m.progress * 100)));
        } else if (m.status) {
          setStatusMsg(m.status.replace(/\b\w/g, (c) => c.toUpperCase()) + "...");
        }
      },
    });

    try {
      const resPrimary = await worker.recognize(input);
      const primaryText = resPrimary.data.text || "";

      // If key fields (especially card/badge times or origin/dest) are missing in default block mode,
      // run a fast sparse-text pass (PSM 11) on the already-loaded worker to capture badge/icon text.
      const quickCheck = parseTicketText(primaryText, customers);
      if (
        !quickCheck.departureTime ||
        !quickCheck.arrivalTime ||
        !quickCheck.sector ||
        !quickCheck.pnr ||
        !quickCheck.primaryLeadName ||
        !quickCheck.flightNo
      ) {
        setStatusMsg("Extracting card & badge details...");
        await worker.setParameters({ tessedit_pageseg_mode: "11" as never });
        const resSparse = await worker.recognize(input);
        const sparseText = resSparse.data.text || "";
        return `${sparseText}\n${primaryText}`;
      }

      return primaryText;
    } finally {
      await worker.terminate();
    }
  };

  const processFile = async (file: File) => {
    setError(null);
    setScanning(true);
    setProgress(5);
    setLastResult(null);

    try {
      const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
      const isImage =
        file.type.startsWith("image/") || /\.(png|jpe?g|webp|bmp|gif)$/i.test(file.name);

      if (!isPdf && !isImage) {
        throw new Error("Please upload a Ticket Image (PNG/JPG/WEBP) or PDF file.");
      }

      const extractedText = isPdf ? await extractPdfTextOrOcr(file) : await runImageOcr(file);
      if (!extractedText.trim()) {
        throw new Error("No readable text found in the uploaded file. Try a clearer screenshot or paste the text directly.");
      }

      runParser(extractedText);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to scan ticket file.");
    } finally {
      setScanning(false);
      setStatusMsg("");
      setProgress(0);
    }
  };

  // Support Ctrl+V / Cmd+V screenshot pasting while modal is open
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const activeTag = document.activeElement?.tagName.toLowerCase();
      // Do not hijack text pasting inside inputs/textareas unless clipboard contains an image file
      const items = e.clipboardData?.items;
      if (!items) return;

      for (const item of Array.from(items)) {
        if (item.type.startsWith("image/")) {
          const blob = item.getAsFile();
          if (blob) {
            e.preventDefault();
            processFile(blob);
            return;
          }
        }
      }

      if (activeTag === "input" || activeTag === "textarea" || activeTag === "select") {
        return;
      }
    };

    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  });

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processFile(file);
  };

  const detectedSummary = lastResult
    ? [
        lastResult.matchedCustomerName
          ? `Customer: ${lastResult.matchedCustomerName}`
          : lastResult.primaryLeadName
          ? `New Pax: ${lastResult.primaryLeadName}`
          : null,
        lastResult.pnr ? `PNR: ${lastResult.pnr}` : null,
        lastResult.flightNo ? `Flight: ${lastResult.flightNo}` : null,
        lastResult.sector ? `Sector: ${lastResult.sector}` : null,
        lastResult.travelDate ? `Date: ${lastResult.travelDate}` : null,
        lastResult.departureTime ? `Dep: ${lastResult.departureTime}` : null,
        lastResult.arrivalTime ? `Arr: ${lastResult.arrivalTime}` : null,
        lastResult.travelType ? `${lastResult.travelType}` : null,
        lastResult.baggage ? `Bag: ${lastResult.baggage}` : null,
      ].filter(Boolean)
    : [];

  return (
    <div className="p-3.5 rounded-xl border border-indigo-200 dark:border-indigo-900/60 bg-gradient-to-br from-indigo-50/70 via-sky-50/50 to-white dark:from-indigo-950/30 dark:via-slate-900 dark:to-slate-900 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-indigo-600 text-white flex items-center justify-center shadow-xs">
            <Sparkles size={14} />
          </div>
          <div>
            <span className="font-bold text-indigo-950 dark:text-indigo-200 text-xs uppercase tracking-wider flex items-center gap-1.5">
              Smart Ticket Auto-Fill
              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 normal-case">
                100% Free Offline
              </span>
            </span>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Upload ticket PDF / screenshot, press Ctrl+V to paste image, or paste ticket text
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowTextMode((v) => !v)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition"
        >
          <ClipboardPaste size={13} className="text-indigo-500" />
          <span>{showTextMode ? "Upload File" : "Paste Text"}</span>
        </button>
      </div>

      {!showTextMode ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          onClick={() => !scanning && fileInputRef.current?.click()}
          className={`relative border-2 border-dashed rounded-xl p-3 text-center cursor-pointer transition ${
            isDragging
              ? "border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/50"
              : "border-indigo-200 dark:border-slate-700 hover:border-indigo-400 bg-white/80 dark:bg-slate-900/60"
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,application/pdf,.pdf"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) processFile(f);
              e.target.value = "";
            }}
          />

          {scanning ? (
            <div className="py-1.5 space-y-2">
              <div className="flex items-center justify-center gap-2 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                <Loader2 size={15} className="animate-spin" />
                <span>{statusMsg || "Scanning ticket..."}</span>
                {progress > 0 && <span className="font-mono">{progress}%</span>}
              </div>
              <div className="w-full max-w-xs mx-auto h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                <div
                  className="h-full bg-indigo-600 transition-all duration-200"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-center gap-3 py-1 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-indigo-700 dark:text-indigo-300">
                <Upload size={14} />
                Click or Drop Ticket (PDF / Image)
              </span>
              <span className="text-slate-400 dark:text-slate-500 text-[11px] flex items-center gap-2">
                <span className="inline-flex items-center gap-0.5"><FileText size={12} /> PDF</span>
                <span className="inline-flex items-center gap-0.5"><ImageIcon size={12} /> PNG/JPG</span>
                <span className="inline-flex items-center gap-0.5"><ScanLine size={12} /> Ctrl+V Paste</span>
              </span>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          <textarea
            rows={3}
            value={pastedText}
            onChange={(e) => setPastedText(e.target.value)}
            placeholder="Paste ticket confirmation text from email, WhatsApp, Alhind, Akbar, or airline portal..."
            className="w-full p-2.5 bg-white dark:bg-slate-900 border border-indigo-200 dark:border-slate-700 rounded-xl text-xs font-mono text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500"
          />
          <div className="flex justify-end">
            <button
              type="button"
              disabled={!pastedText.trim()}
              onClick={() => runParser(pastedText)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold disabled:opacity-50 transition"
            >
              <Sparkles size={13} />
              <span>Extract &amp; Auto-Fill Fields</span>
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-[11px] flex items-center gap-1.5">
          <AlertCircle size={14} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {lastResult && (
        <div className="p-2.5 rounded-lg bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1">
              <CheckCircle2 size={13} className="shrink-0" />
              {detectedSummary.length > 0
                ? `Auto-filled ${detectedSummary.length} detected details (please verify before saving):`
                : "Scan finished — could not auto-detect standard ticket fields. Please verify raw text below."}
            </span>
            <button
              type="button"
              onClick={() => setShowRawPreview((v) => !v)}
              className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline flex items-center gap-0.5 shrink-0"
            >
              <span>{showRawPreview ? "Hide Text" : "Raw Text"}</span>
              {showRawPreview ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
            </button>
          </div>

          {detectedSummary.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {detectedSummary.map((item, i) => (
                <span
                  key={i}
                  className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 text-[10px] font-semibold text-slate-700 dark:text-slate-200"
                >
                  {item}
                </span>
              ))}
            </div>
          )}

          {showRawPreview && (
            <pre className="p-2 rounded bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-[10px] font-mono text-slate-600 dark:text-slate-400 max-h-28 overflow-y-auto whitespace-pre-wrap">
              {lastResult.rawText}
            </pre>
          )}
        </div>
      )}
    </div>
  );
}
