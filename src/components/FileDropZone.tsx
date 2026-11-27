import {AlertCircle, CheckCircle2, FileText, RefreshCw, Trash2, UploadCloud} from 'lucide-react';
import {useId, useRef, useState} from 'react';
import type {ChangeEvent, DragEvent} from 'react';
import {
  formatFileSize,
  getFileTypeLabel,
  validateUploadedFile,
} from '../utils/fileValidation';

interface FileDropZoneProps {
  sectionLabel: string;
  heading: string;
  description: string;
  acceptedExtensions: readonly string[];
  acceptAttribute: string;
  formatHint: string;
  file: File | null;
  error: string | null;
  disabled?: boolean;
  onFileSelect: (file: File | null, error: string | null) => void;
}

export function FileDropZone({
  sectionLabel,
  heading,
  description,
  acceptedExtensions,
  acceptAttribute,
  formatHint,
  file,
  error,
  disabled = false,
  onFileSelect,
}: FileDropZoneProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleCandidateFile = (candidate: File | undefined) => {
    if (!candidate || disabled) return;
    const validationError = validateUploadedFile(
      candidate,
      acceptedExtensions,
      heading
    );
    if (validationError) {
      onFileSelect(null, validationError);
      return;
    }
    onFileSelect(candidate, null);
  };

  const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const selected = event.target.files?.[0];
    handleCandidateFile(selected);
    // Reset input value so re-selecting the same file after removal still triggers onChange
    event.target.value = '';
  };

  const handleDragEnter = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (!disabled) {
      setIsDragging(true);
    }
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (!disabled && !isDragging) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) {
      return;
    }
    setIsDragging(false);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
    if (disabled) return;
    const droppedFile = event.dataTransfer.files?.[0];
    handleCandidateFile(droppedFile);
  };

  const triggerFilePicker = () => {
    if (disabled) return;
    inputRef.current?.click();
  };

  const handleRemove = () => {
    if (disabled) return;
    if (inputRef.current) {
      inputRef.current.value = '';
    }
    onFileSelect(null, null);
  };

  return (
    <div className="flex h-full flex-col">
      <div className="mb-2.5 flex items-baseline justify-between gap-2">
        <label
          htmlFor={inputId}
          className="font-display text-sm font-semibold text-slate-900"
        >
          {sectionLabel}
        </label>
        <span className="text-xs text-slate-500">{formatHint}</span>
      </div>

      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={acceptAttribute}
        onChange={handleInputChange}
        disabled={disabled}
        className="sr-only"
      />

      {!file ? (
        <div
          role="button"
          tabIndex={disabled ? -1 : 0}
          aria-label={`${heading}. ${description}`}
          onClick={triggerFilePicker}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              triggerFilePicker();
            }
          }}
          onDragEnter={handleDragEnter}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`group relative flex flex-1 flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-9 text-center transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 ${
            disabled
              ? 'cursor-not-allowed border-slate-200 bg-slate-50/70 opacity-60'
              : isDragging
                ? 'cursor-copy border-blue-500 bg-blue-50/60 shadow-sm'
                : error
                  ? 'cursor-pointer border-red-300 bg-red-50/30 hover:border-red-400 hover:bg-red-50/40'
                  : 'cursor-pointer border-slate-200 bg-slate-50/45 hover:border-blue-400 hover:bg-blue-50/30'
          }`}
        >
          <div
            className={`mb-4 flex h-12 w-12 items-center justify-center rounded-xl transition-transform duration-200 group-hover:-translate-y-0.5 ${
              isDragging
                ? 'bg-blue-600 text-white shadow-sm'
                : 'bg-white text-blue-600 shadow-xs ring-1 ring-slate-200/80'
            }`}
          >
            <UploadCloud className="h-6 w-6" aria-hidden="true" />
          </div>

          <h3 className="font-display text-base font-semibold text-slate-900">
            {heading}
          </h3>
          <p className="mt-1.5 max-w-xs text-sm leading-relaxed text-slate-500">
            {description}
          </p>

          <p className="mt-4 text-xs font-medium text-blue-600 group-hover:text-blue-700">
            {isDragging ? 'Drop file to upload' : 'Drag and drop file here, or click to browse'}
          </p>
        </div>
      ) : (
        <div
          onDragEnter={handleDragEnter}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`flex flex-1 flex-col justify-between rounded-xl border bg-white p-5 transition-colors duration-150 ${
            isDragging
              ? 'border-blue-500 bg-blue-50/40'
              : 'border-slate-200 shadow-xs'
          }`}
        >
          <div>
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-start gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-blue-50 to-violet-50 text-blue-600 ring-1 ring-blue-100">
                  <FileText className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>File ready</span>
                  </div>
                  <p
                    className="mt-1 truncate text-sm font-semibold text-slate-900"
                    title={file.name}
                  >
                    {file.name}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                    <span>{getFileTypeLabel(file.name)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {formatFileSize(file.size)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={triggerFilePicker}
              disabled={disabled}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Replace File</span>
            </button>
            <button
              type="button"
              onClick={handleRemove}
              disabled={disabled}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-transparent px-3 py-1.5 text-xs font-medium text-red-600 transition-colors duration-150 hover:bg-red-50 hover:text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Remove</span>
            </button>
          </div>
        </div>
      )}

      {error && (
        <p
          role="alert"
          className="mt-2 flex items-start gap-1.5 text-xs font-medium text-red-600"
        >
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}
