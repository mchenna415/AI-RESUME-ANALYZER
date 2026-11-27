export const MAX_UPLOAD_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export const RESUME_ACCEPTED_EXTENSIONS = ['.pdf', '.docx'] as const;
export const JOB_DESC_ACCEPTED_EXTENSIONS = ['.pdf', '.docx', '.txt'] as const;

export function getFileExtension(fileName: string): string {
  const lastDot = fileName.lastIndexOf('.');
  if (lastDot === -1) return '';
  return fileName.slice(lastDot).toLowerCase();
}

export function validateUploadedFile(
  file: File,
  allowedExtensions: readonly string[],
  label: string
): string | null {
  const ext = getFileExtension(file.name);
  if (!allowedExtensions.includes(ext)) {
    const formattedExts = allowedExtensions
      .map((item) => item.replace('.', '').toUpperCase())
      .join(', ');
    return `${label} must be in ${formattedExts} format.`;
  }

  if (file.size === 0) {
    return `${label} file appears to be empty. Please select a valid file.`;
  }

  if (file.size > MAX_UPLOAD_SIZE_BYTES) {
    return `${label} exceeds the 10 MB size limit.`;
  }

  return null;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(2)} MB`;
}

export function getFileTypeLabel(fileName: string): string {
  const ext = getFileExtension(fileName);
  if (ext === '.pdf') return 'PDF Document';
  if (ext === '.docx') return 'Word Document';
  if (ext === '.txt') return 'Plain Text';
  return 'Document';
}
