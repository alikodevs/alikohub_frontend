import React, { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { Document, Page } from "react-pdf";
import { ChevronLeft, ChevronRight, Loader2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuthenticatedPdf } from "@/hooks/useAuthenticatedPdf";

import "react-pdf/dist/Page/AnnotationLayer.css";
import "react-pdf/dist/Page/TextLayer.css";

interface InlinePdfViewerProps {
  fileUrl: string;
  onPageChange?: (current: number, total: number) => void;
  onDocumentLoad?: (total: number) => void;
}

const InlinePdfViewerInner: React.FC<InlinePdfViewerProps> = ({
  fileUrl,
  onPageChange,
  onDocumentLoad,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState<number>(0);
  const [numPages, setNumPages] = useState<number | null>(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [isPageRendering, setIsPageRendering] = useState(true);
  const [iframeLoaded, setIframeLoaded] = useState(false);

  const { resolvedUrl, data, mode, fallbackToIframe } =
    useAuthenticatedPdf(fileUrl);

  const pdfFile = useMemo(
    () => (data ? { data: data.slice() } : null),
    [data],
  );

  // Measure container once, and on resize — pass a fixed width into <Page>
  // so react-pdf never has to render at native size first, then rescale.
  useEffect(() => {
    if (!containerRef.current) return;
    const el = containerRef.current;

    const measure = () => {
      const width = el.clientWidth;
      if (width > 0) setContainerWidth(Math.floor(width));
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const handleDocumentLoadSuccess = useCallback(
    ({ numPages: total }: { numPages: number }) => {
      setNumPages(total);
      onDocumentLoad?.(total);
      onPageChange?.(1, total);
    },
    [onDocumentLoad, onPageChange],
  );

  const handleDocumentLoadError = useCallback(() => {
    fallbackToIframe();
  }, [fallbackToIframe]);

  const handlePageRenderSuccess = useCallback(() => {
    setIsPageRendering(false);
  }, []);

  const handleIframeLoad = useCallback(() => {
    setIframeLoaded(true);
    setNumPages(1);
    onDocumentLoad?.(1);
    onPageChange?.(1, 1);
  }, [onDocumentLoad, onPageChange]);

  const changePage = useCallback(
    (offset: number) => {
      setPageNumber((prev) => {
        const next = Math.min(Math.max(1, prev + offset), numPages || 1);
        if (next !== prev) {
          setIsPageRendering(true);
          onPageChange?.(next, numPages || 1);
        }
        return next;
      });
    },
    [numPages, onPageChange],
  );

  if (mode === "error") {
    return (
      <div className="flex flex-col items-center justify-center flex-1 p-12 text-center bg-surface-container-lowest">
        <AlertCircle className="w-10 h-10 text-red-400 mb-4" />
        <p className="text-sm font-bold text-slate-700 mb-1">
          Couldn't load this document
        </p>
        <p className="text-xs text-slate-400">
          Try refreshing the page, or contact support if the issue continues.
        </p>
      </div>
    );
  }

  const showSpinner =
    mode === "loading" ||
    (mode === "pdfjs" && (isPageRendering && containerWidth > 0)) ||
    (mode === "iframe" && !iframeLoaded);

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <div
        ref={containerRef}
        className="relative flex-1 min-h-[60vh] overflow-auto bg-slate-100 flex items-start justify-center"
      >
        {showSpinner && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-100 z-10">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
            <p className="text-xs font-medium text-slate-400">
              Loading document…
            </p>
          </div>
        )}

        {mode === "pdfjs" && containerWidth > 0 && pdfFile && (
          <Document
            file={pdfFile}
            onLoadSuccess={handleDocumentLoadSuccess}
            onLoadError={handleDocumentLoadError}
            loading={null}
            error={null}
            className="py-6"
          >
            <Page
              key={pageNumber}
              pageNumber={pageNumber}
              width={containerWidth - 32}
              onRenderSuccess={handlePageRenderSuccess}
              loading={null}
              renderAnnotationLayer={true}
              renderTextLayer={true}
              className="shadow-md rounded-md overflow-hidden bg-white"
            />
          </Document>
        )}

        {mode === "iframe" && resolvedUrl && (
          <div className="w-full flex flex-col flex-1">
            <div className="sm:hidden flex items-center justify-between gap-2 px-3 py-2 bg-white border-b border-slate-200">
              <span className="text-xs text-slate-600">Viewing on mobile?</span>
              <a
                href={resolvedUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-semibold text-[#0A65A0] underline"
              >
                Open PDF
              </a>
            </div>
            <iframe
              src={`${resolvedUrl}#toolbar=0`}
              title="Course PDF Document"
              onLoad={handleIframeLoad}
              className="w-full h-full min-h-[65vh] border-0 bg-white flex-1"
            />
          </div>
        )}
      </div>

      {/* Pagination footer */}
      {mode === "pdfjs" && numPages && numPages > 1 && (
        <div className="flex items-center justify-center gap-4 py-3 border-t border-slate-200 bg-white shrink-0">
          <Button
            variant="ghost"
            size="icon"
            disabled={pageNumber <= 1}
            onClick={() => changePage(-1)}
            className="h-9 w-9 rounded-lg disabled:opacity-30"
          >
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <span className="text-sm font-semibold text-slate-700 tabular-nums">
            Page {pageNumber} of {numPages}
          </span>
          <Button
            variant="ghost"
            size="icon"
            disabled={pageNumber >= numPages}
            onClick={() => changePage(1)}
            className="h-9 w-9 rounded-lg disabled:opacity-30"
          >
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
      )}
    </div>
  );
};

const InlinePdfViewer: React.FC<InlinePdfViewerProps> = (props) => (
  <InlinePdfViewerInner key={props.fileUrl} {...props} />
);

export default InlinePdfViewer;
