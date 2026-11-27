export interface OptimizedResumeResult {
  kind: 'text' | 'file' | 'pending';
  candidateName: string;
  resumeFileName: string;
  jobDescriptionFileName: string;
  generatedAt: string;
  content: string;
  downloadUrl?: string;
  fileName?: string;
  mimeType?: string;
  base64Data?: string;
}

export interface ApiErrorResponse {
  error: string;
}
