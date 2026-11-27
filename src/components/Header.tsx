import {RotateCcw} from 'lucide-react';

interface HeaderProps {
  hasContent: boolean;
  onReset: () => void;
}

export function Header({hasContent, onReset}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-6 px-4 py-3.5 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <a
            href="#top"
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 rounded-lg"
          >
            <span
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-600 to-violet-600 text-white shadow-sm"
              aria-hidden="true"
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
                <line x1="9" y1="15" x2="15" y2="15" />
                <line x1="9" y1="11" x2="11" y2="11" />
              </svg>
            </span>
            <span className="font-display text-base font-bold tracking-tight text-slate-900 sm:text-lg">
              AI Resume Optimizer
            </span>
          </a>

          <span
            className="hidden h-4 w-px bg-slate-200 md:inline-block"
            aria-hidden="true"
          />
          <p className="hidden truncate text-xs font-medium text-slate-500 md:block">
            Build a Resume That Gets Noticed.
          </p>
        </div>

        <nav className="flex items-center gap-6 shrink-0" aria-label="Primary">
          <a
            href="#optimizer-form"
            className="hidden text-sm font-medium text-slate-600 transition-colors duration-150 hover:text-slate-900 whitespace-nowrap shrink-0 sm:inline-block"
          >
            Optimizer
          </a>
          {hasContent ? (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Start Over</span>
            </button>
          ) : (
            <a
              href="#optimizer-form"
              className="inline-flex items-center rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white transition-colors duration-150 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 whitespace-nowrap shrink-0"
            >
              Get Started
            </a>
          )}
        </nav>
      </div>
    </header>
  );
}
