import { useState, useEffect, useCallback } from "react";
import { pdfjs } from "react-pdf";
import {
  getStoredAccessToken,
  isProtectedUploadUrl,
  resolveMediaUrl,
} from "@/lib/mediaUrl";

pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

export type PdfLoadMode = "loading" | "pdfjs" | "iframe" | "error";

interface PdfLoadState {
  forUrl: string;
  data: Uint8Array | null;
  mode: PdfLoadMode;
}

const isPdfBytes = (bytes: Uint8Array): boolean => {
  if (bytes.length < 4) return false;
  // Allow leading whitespace before `%PDF`
  const maxOffset = Math.min(bytes.length - 4, 32);
  for (let i = 0; i <= maxOffset; i++) {
    if (
      bytes[i] === 0x25 &&
      bytes[i + 1] === 0x50 &&
      bytes[i + 2] === 0x44 &&
      bytes[i + 3] === 0x46
    ) {
      return true;
    }
  }
  return false;
};

/**
 * Fetches a PDF document using simple tokenized GET (avoiding CORS preflight on
 * `Range` / `Authorization` headers) and passes raw bytes to `react-pdf`.
 * Falls back cleanly to a direct `<iframe src>` viewer (matching instructor preview)
 * if CORS blocks `fetch()` or if PDF.js encounters a runtime/worker failure.
 */
export const useAuthenticatedPdf = (rawUrl?: string | null) => {
  const resolvedUrl = resolveMediaUrl(rawUrl, { withAuth: true });

  const [state, setState] = useState<PdfLoadState>({
    forUrl: resolvedUrl,
    data: null,
    mode: resolvedUrl ? "loading" : "error",
  });

  useEffect(() => {
    if (!resolvedUrl) {
      let active = true;
      void Promise.resolve().then(() => {
        if (active) {
          setState({ forUrl: "", data: null, mode: "error" });
        }
      });
      return () => {
        active = false;
      };
    }

    let cancelled = false;
    const controller = new AbortController();

    const loadPdf = async () => {
      try {
        let response = await fetch(resolvedUrl, {
          signal: controller.signal,
        });

        if (
          (response.status === 401 || response.status === 403) &&
          !/[?&]token=/.test(resolvedUrl) &&
          isProtectedUploadUrl(resolvedUrl)
        ) {
          const token = getStoredAccessToken();
          if (token) {
            response = await fetch(resolvedUrl, {
              headers: { Authorization: `Bearer ${token}` },
              signal: controller.signal,
            });
          }
        }

        if (cancelled) return;

        if (!response.ok) {
          setState({ forUrl: resolvedUrl, data: null, mode: "error" });
          return;
        }

        const buffer = await response.arrayBuffer();
        if (cancelled) return;

        const bytes = new Uint8Array(buffer);
        const contentType = (
          response.headers.get("content-type") || ""
        ).toLowerCase();

        if (
          isPdfBytes(bytes) ||
          contentType.includes("application/pdf") ||
          contentType.includes("octet-stream")
        ) {
          setState({ forUrl: resolvedUrl, data: bytes, mode: "pdfjs" });
        } else {
          // Server returned non-PDF content (e.g. HTML error or redirect page)
          setState({ forUrl: resolvedUrl, data: null, mode: "iframe" });
        }
      } catch {
        if (cancelled || controller.signal.aborted) return;
        // Fetch blocked by CORS/network while <iframe src> can render it directly
        setState({ forUrl: resolvedUrl, data: null, mode: "iframe" });
      }
    };

    void loadPdf();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [resolvedUrl]);

  const fallbackToIframe = useCallback(() => {
    if (!resolvedUrl) {
      setState({ forUrl: "", data: null, mode: "error" });
      return;
    }
    setState({ forUrl: resolvedUrl, data: null, mode: "iframe" });
  }, [resolvedUrl]);

  const effectiveMode: PdfLoadMode =
    state.forUrl !== resolvedUrl
      ? resolvedUrl
        ? "loading"
        : "error"
      : state.mode;

  const effectiveData =
    state.forUrl === resolvedUrl && state.mode === "pdfjs" ? state.data : null;

  return {
    resolvedUrl,
    data: effectiveData,
    mode: effectiveMode,
    fallbackToIframe,
  };
};

