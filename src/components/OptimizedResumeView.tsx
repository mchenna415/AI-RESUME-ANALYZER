import {Check, Copy, Download, ExternalLink, FileCheck2, Printer, RotateCcw} from 'lucide-react';
import {useMemo, useState} from 'react';
import type {ReactNode} from 'react';
import type {OptimizedResumeResult} from '../types';

interface OptimizedResumeViewProps {
  result: OptimizedResumeResult;
  onStartOver: () => void;
}

function renderInlineBold(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={index} className="font-semibold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={index}>{part}</span>;
  });
}

function FormattedResumeContent({content}: {content: string}) {
  const blocks = useMemo(() => {
    const lines = content.split(/\r?\n/);
    const elements: ReactNode[] = [];
    let listItems: string[] = [];

    const flushList = (keyPrefix: string) => {
      if (listItems.length === 0) return;
      elements.push(
        <ul
          key={`${keyPrefix}-list`}
          className="my-2.5 space-y-1.5 pl-5 text-sm leading-relaxed text-slate-700 list-disc marker:text-blue-500"
        >
          {listItems.map((item, idx) => (
            <li key={idx}>{renderInlineBold(item)}</li>
          ))}
        </ul>
      );
      listItems = [];
    };

    lines.forEach((rawLine, index) => {
      const line = rawLine.trim();

      if (!line) {
        flushList(`empty-${index}`);
        return;
      }

      if (/^[-*•]\s+/.test(line)) {
        listItems.push(line.replace(/^[-*•]\s+/, ''));
        return;
      }

      flushList(`line-${index}`);

      if (line.startsWith('### ')) {
        elements.push(
          <h4
            key={index}
            className="mt-5 mb-1.5 font-display text-sm font-semibold text-slate-900"
          >
            {renderInlineBold(line.slice(4))}
          </h4>
        );
        return;
      }

      if (line.startsWith('## ')) {
        elements.push(
          <h3
            key={index}
            className="mt-6 mb-2 border-b border-slate-200/80 pb-1.5 font-display text-base font-bold text-slate-900"
          >
            {renderInlineBold(line.slice(3))}
          </h3>
        );
        return;
      }

      if (line.startsWith('# ')) {
        elements.push(
          <h2
            key={index}
            className="mt-2 mb-3 font-display text-xl font-bold tracking-tight text-slate-900"
          >
            {renderInlineBold(line.slice(2))}
          </h2>
        );
        return;
      }

      if (/^---+$/.test(line)) {
        elements.push(
          <hr key={index} className="my-5 border-slate-200" />
        );
        return;
      }

      elements.push(
        <p key={index} className="my-2 text-sm leading-relaxed text-slate-700">
          {renderInlineBold(line)}
        </p>
      );
    });

    flushList('end');
    return elements;
  }, [content]);

  return <div className="space-y-1">{blocks}</div>;
}

export function OptimizedResumeView({
  result,
  onStartOver,
}: OptimizedResumeViewProps) {
  const [copied, setCopied] = useState(false);

  const formattedTimestamp = useMemo(() => {
    try {
      return new Intl.DateTimeFormat(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(result.generatedAt));
    } catch {
      return '';
    }
  }, [result.generatedAt]);

  const handleCopy = async () => {
    if (!result.content) return;
    try {
      await navigator.clipboard.writeText(result.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleDownload = () => {
    if (result.kind === 'file' && result.base64Data) {
      const binaryString = window.atob(result.base64Data);
      const bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i += 1) {
        bytes[i] = binaryString.charCodeAt(i);
      }
      const blob = new Blob([bytes], {
        type: result.mimeType || 'application/octet-stream',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = result.fileName || 'optimized-resume.pdf';
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      return;
    }

    const blob = new Blob([result.content], {type: 'text/plain;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const safeSlug = result.candidateName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    link.href = url;
    link.download = `${safeSlug || 'candidate'}-optimized-resume.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <section
      id="optimized-resume-result"
      aria-labelledby="optimized-resume-heading"
      className="mx-auto mt-10 max-w-4xl"
    >
      <div className="print-only-container rounded-2xl border border-slate-200/90 bg-white shadow-[0_12px_40px_rgb(15,23,42,0.06)]">
        <div className="no-print flex flex-col gap-4 border-b border-slate-200/80 px-6 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-medium text-emerald-700">
              <FileCheck2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Optimization complete</span>
            </div>
            <h2
              id="optimized-resume-heading"
              className="mt-1 font-display text-lg font-bold text-slate-900 sm:text-xl"
            >
              {result.candidateName} — Optimized Resume
            </h2>
            <p className="mt-1 truncate text-xs text-slate-500">
              Tailored from {result.resumeFileName} for {result.jobDescriptionFileName}
              {formattedTimestamp ? ` · ${formattedTimestamp}` : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {result.content && (
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copy Text</span>
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Download</span>
            </button>

            {result.kind === 'text' && (
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Print / PDF</span>
              </button>
            )}

            <button
              type="button"
              onClick={onStartOver}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white transition-colors duration-150 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Optimize Another</span>
            </button>
          </div>
        </div>

        <div className="px-6 py-7 sm:px-8 sm:py-8">
          {result.downloadUrl && (
            <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-100 bg-blue-50/50 px-4 py-3">
              <p className="text-sm font-medium text-slate-800">
                A formatted resume file is ready for download.
              </p>
              <a
                href={result.downloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0"
              >
                <span>Open Resume File</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          )}

          {result.kind === 'pending' ? (
            <div className="rounded-xl border border-blue-100 bg-blue-50/40 p-6">
              <p className="font-display text-base font-semibold text-slate-900">
                Submitted to Workflow ({result.content})
              </p>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Your name and uploaded files (<span className="font-medium text-slate-800">{result.resumeFileName}</span> and{' '}
                <span className="font-medium text-slate-800">{result.jobDescriptionFileName}</span>) were delivered to the webhook, and the workflow responded immediately with{' '}
                <span className="font-mono text-xs text-slate-800">"{result.content}"</span>.
              </p>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                To display the completed resume directly on this page, configure your n8n Webhook node to respond using a <span className="font-medium text-slate-800">Respond to Webhook</span> node with the generated resume text, JSON, or file.
              </p>
            </div>
          ) : result.kind === 'file' && result.base64Data ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-6 text-center">
              <p className="font-display text-base font-semibold text-slate-900">
                {result.fileName || 'Optimized Resume Document'}
              </p>
              <p className="mt-1.5 text-sm text-slate-600">
                Your tailored resume file has been generated and is ready to download.
              </p>
              <button
                type="button"
                onClick={handleDownload}
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md cursor-pointer"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Download {result.fileName || 'Optimized Resume'}</span>
              </button>
            </div>
          ) : (
            <div className="mx-auto max-w-3xl">
              <FormattedResumeContent content={result.content} />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
