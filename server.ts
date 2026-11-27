import 'dotenv/config';
import express from 'express';
import type {NextFunction, Request, Response} from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import {fileURLToPath} from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DEFAULT_WEBHOOK_URL =
  'https://chenna15.app.n8n.cloud/webhook/d0d37718-3925-43a7-8060-76561f20b728';

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB per file
const WEBHOOK_TIMEOUT_MS = 240_000; // 4 minutes (safely below proxy 300s read timeout)

const RESUME_ALLOWED_EXTS = new Set(['.pdf', '.docx']);
const JOB_DESC_ALLOWED_EXTS = new Set(['.pdf', '.docx', '.txt']);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: 2,
  },
});

function getConfiguredWebhookUrl(): URL {
  const rawUrl = (process.env.RESUME_WEBHOOK_URL ?? '').trim() || DEFAULT_WEBHOOK_URL;
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('Server webhook configuration is invalid.');
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Server webhook protocol must be HTTP or HTTPS.');
  }

  const host = parsed.hostname.toLowerCase();
  const isBlockedMetadataOrPrivate =
    host === '169.254.169.254' ||
    host === 'metadata.google.internal' ||
    host === '0.0.0.0';

  if (isBlockedMetadataOrPrivate) {
    throw new Error('Server webhook host is not permitted.');
  }

  return parsed;
}

function getFileExtension(filename: string): string {
  return path.extname(filename || '').toLowerCase();
}

function sanitizeDownloadFilename(name: string, fallbackExt: string): string {
  const base = (name || 'optimized-resume')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (!base) {
    return `optimized-resume${fallbackExt}`;
  }
  return path.extname(base) ? base : `${base}${fallbackExt}`;
}

function htmlToReadableText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<(br|hr)\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|section|article|h1|h2|h3|h4|h5|h6|tr)>/gi, '\n\n')
    .replace(/<li[^>]*>/gi, '\n- ')
    .replace(/<\/li>/gi, '')
    .replace(/<h1[^>]*>/gi, '# ')
    .replace(/<h2[^>]*>/gi, '## ')
    .replace(/<h3[^>]*>/gi, '### ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function validateExternalUrl(value: unknown): string | undefined {
  if (typeof value !== 'string' || !value.trim()) {
    return undefined;
  }
  try {
    const parsed = new URL(value.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return undefined;
  }
  return undefined;
}

function extractTextFromJsonPayload(payload: unknown): {
  content: string;
  downloadUrl?: string;
} {
  if (typeof payload === 'string') {
    return {content: payload.trim()};
  }

  if (Array.isArray(payload)) {
    for (const item of payload) {
      const extracted = extractTextFromJsonPayload(item);
      if (extracted.content || extracted.downloadUrl) {
        return extracted;
      }
    }
    return {content: ''};
  }

  if (payload && typeof payload === 'object') {
    const record = payload as Record<string, unknown>;
    const downloadUrl =
      validateExternalUrl(record.downloadUrl) ??
      validateExternalUrl(record.fileUrl) ??
      validateExternalUrl(record.pdfUrl) ??
      validateExternalUrl(record.url);

    const priorityKeys = [
      'optimizedResume',
      'optimized_resume',
      'resume',
      'markdown',
      'content',
      'output',
      'text',
      'result',
      'body',
      'message',
      'response',
    ];

    for (const key of priorityKeys) {
      const val = record[key];
      if (typeof val === 'string' && val.trim()) {
        return {content: val.trim(), downloadUrl};
      }
      if (val && typeof val === 'object') {
        const nested = extractTextFromJsonPayload(val);
        if (nested.content || nested.downloadUrl) {
          return {
            content: nested.content,
            downloadUrl: nested.downloadUrl ?? downloadUrl,
          };
        }
      }
    }

    if (typeof record.html === 'string' && record.html.trim()) {
      return {
        content: htmlToReadableText(record.html),
        downloadUrl,
      };
    }

    if (record.data !== undefined) {
      const nestedData = extractTextFromJsonPayload(record.data);
      if (nestedData.content || nestedData.downloadUrl) {
        return {
          content: nestedData.content,
          downloadUrl: nestedData.downloadUrl ?? downloadUrl,
        };
      }
    }

    const formattedPairs = Object.entries(record)
      .filter(([, value]) => typeof value === 'string' || typeof value === 'number')
      .map(([key, value]) => `${key}: ${String(value)}`)
      .join('\n');

    return {
      content: formattedPairs.trim(),
      downloadUrl,
    };
  }

  return {content: ''};
}

function parseFilenameFromContentDisposition(header: string | null): string | undefined {
  if (!header) return undefined;
  const utf8Match = header.match(/filename\*=UTF-8''([^;\n]+)/i);
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1].trim());
    } catch {
      return utf8Match[1].trim();
    }
  }
  const plainMatch = header.match(/filename="?([^";\n]+)"?/i);
  return plainMatch?.[1]?.trim();
}

async function createServer() {
  const app = express();
  app.set('trust proxy', 1);

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ok: true});
  });

  app.post(
    '/api/optimize-resume',
    (req: Request, res: Response, next: NextFunction) => {
      upload.fields([
        {name: 'resume', maxCount: 1},
        {name: 'jobDescription', maxCount: 1},
      ])(req, res, (err: unknown) => {
        if (err instanceof multer.MulterError) {
          if (err.code === 'LIMIT_FILE_SIZE') {
            res.status(400).json({
              error: 'Each uploaded file must be 10 MB or smaller.',
            });
            return;
          }
          res.status(400).json({
            error: 'Invalid file upload request. Please reselect your files and try again.',
          });
          return;
        }
        if (err) {
          res.status(400).json({
            error: 'Unable to process uploaded files.',
          });
          return;
        }
        next();
      });
    },
    async (req: Request, res: Response) => {
      try {
        const rawFullName =
          typeof req.body?.fullName === 'string' ? req.body.fullName : '';
        const fullName = rawFullName.trim();

        if (!fullName || fullName.length > 120) {
          res.status(400).json({
            error: 'Please enter your full name (1 to 120 characters).',
          });
          return;
        }

        const files = req.files as
          | Record<string, Express.Multer.File[]>
          | undefined;
        const resumeFile = files?.resume?.[0];
        const jobDescFile = files?.jobDescription?.[0];

        if (!resumeFile) {
          res.status(400).json({
            error: 'Please upload your current resume in PDF or DOCX format.',
          });
          return;
        }

        if (!jobDescFile) {
          res.status(400).json({
            error: 'Please upload the job description in PDF, DOCX, or TXT format.',
          });
          return;
        }

        const resumeExt = getFileExtension(resumeFile.originalname);
        const jobDescExt = getFileExtension(jobDescFile.originalname);

        if (!RESUME_ALLOWED_EXTS.has(resumeExt)) {
          res.status(400).json({
            error: 'Resume must be a PDF (.pdf) or Word (.docx) file.',
          });
          return;
        }

        if (!JOB_DESC_ALLOWED_EXTS.has(jobDescExt)) {
          res.status(400).json({
            error: 'Job description must be a PDF (.pdf), Word (.docx), or Text (.txt) file.',
          });
          return;
        }

        if (resumeFile.size === 0 || jobDescFile.size === 0) {
          res.status(400).json({
            error: 'Uploaded files cannot be empty.',
          });
          return;
        }

        const webhookUrl = getConfiguredWebhookUrl();

        const outgoingForm = new FormData();
        outgoingForm.append('fullName', fullName);
        outgoingForm.append('name', fullName);
        outgoingForm.append('submittedAt', new Date().toISOString());

        outgoingForm.append('resumeFileName', resumeFile.originalname);
        outgoingForm.append('resumeFileSize', String(resumeFile.size));
        outgoingForm.append(
          'resumeMimeType',
          resumeFile.mimetype || 'application/octet-stream'
        );

        outgoingForm.append('jobDescriptionFileName', jobDescFile.originalname);
        outgoingForm.append('jobDescriptionFileSize', String(jobDescFile.size));
        outgoingForm.append(
          'jobDescriptionMimeType',
          jobDescFile.mimetype || 'application/octet-stream'
        );

        outgoingForm.append(
          'resume',
          new Blob([new Uint8Array(resumeFile.buffer)], {
            type: resumeFile.mimetype || 'application/octet-stream',
          }),
          resumeFile.originalname
        );

        outgoingForm.append(
          'jobDescription',
          new Blob([new Uint8Array(jobDescFile.buffer)], {
            type: jobDescFile.mimetype || 'application/octet-stream',
          }),
          jobDescFile.originalname
        );

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), WEBHOOK_TIMEOUT_MS);

        let webhookResponse: globalThis.Response;
        try {
          webhookResponse = await fetch(webhookUrl.toString(), {
            method: 'POST',
            body: outgoingForm,
            signal: controller.signal,
          });
        } finally {
          clearTimeout(timeoutId);
        }

        if (!webhookResponse.ok) {
          const rawErrText = await webhookResponse.text().catch(() => '');
          console.error(
            `Webhook responded with status ${webhookResponse.status}:`,
            rawErrText.slice(0, 500)
          );

          let webhookDetail = '';
          try {
            const parsedErr: unknown = JSON.parse(rawErrText);
            if (parsedErr && typeof parsedErr === 'object') {
              const rec = parsedErr as Record<string, unknown>;
              const msg = rec.message ?? rec.error ?? rec.detail;
              if (typeof msg === 'string' && msg.trim()) {
                webhookDetail = msg.trim().slice(0, 220);
              }
            }
          } catch {
            const plain = rawErrText.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
            if (plain) {
              webhookDetail = plain.slice(0, 220);
            }
          }

          // Use 422 instead of 502 so the reverse proxy does not intercept 502 with an HTML warmup page
          res.status(422).json({
            error: webhookDetail
              ? `Webhook returned HTTP ${webhookResponse.status}: ${webhookDetail}`
              : `The resume optimization webhook returned HTTP ${webhookResponse.status}. Please check that the workflow is active and try again.`,
          });
          return;
        }

        const contentType = (
          webhookResponse.headers.get('content-type') ?? ''
        ).toLowerCase();
        const contentDisposition = webhookResponse.headers.get('content-disposition');

        const isBinaryDoc =
          contentType.includes('application/pdf') ||
          contentType.includes('application/vnd.openxmlformats-officedocument') ||
          contentType.includes('application/msword') ||
          contentType.includes('application/octet-stream') ||
          Boolean(contentDisposition && contentDisposition.includes('attachment'));

        if (isBinaryDoc) {
          const arrayBuffer = await webhookResponse.arrayBuffer();
          const buffer = Buffer.from(arrayBuffer);
          const fallbackExt = contentType.includes('pdf')
            ? '.pdf'
            : contentType.includes('wordprocessingml')
              ? '.docx'
              : '.pdf';
          const parsedName =
            parseFilenameFromContentDisposition(contentDisposition) ??
            `${fullName.toLowerCase().replace(/\s+/g, '-')}-optimized-resume${fallbackExt}`;

          res.json({
            kind: 'file',
            candidateName: fullName,
            resumeFileName: resumeFile.originalname,
            jobDescriptionFileName: jobDescFile.originalname,
            generatedAt: new Date().toISOString(),
            fileName: sanitizeDownloadFilename(parsedName, fallbackExt),
            mimeType: contentType.split(';')[0] || 'application/pdf',
            base64Data: buffer.toString('base64'),
            content: '',
          });
          return;
        }

        const rawResponseText = await webhookResponse.text();
        let extractedContent = '';
        let downloadUrl: string | undefined;

        if (contentType.includes('application/json')) {
          try {
            const parsedJson: unknown = JSON.parse(rawResponseText);
            const extracted = extractTextFromJsonPayload(parsedJson);
            extractedContent = extracted.content;
            downloadUrl = extracted.downloadUrl;
          } catch {
            extractedContent = rawResponseText.trim();
          }
        } else if (contentType.includes('text/html')) {
          extractedContent = htmlToReadableText(rawResponseText);
        } else {
          // Try JSON parse just in case server omitted application/json header
          const trimmed = rawResponseText.trim();
          if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
            try {
              const parsedJson: unknown = JSON.parse(trimmed);
              const extracted = extractTextFromJsonPayload(parsedJson);
              extractedContent = extracted.content;
              downloadUrl = extracted.downloadUrl;
            } catch {
              extractedContent = trimmed;
            }
          } else {
            extractedContent = trimmed;
          }
        }

        const normalizedTrimmed = extractedContent.trim();
        const isAsyncWorkflowStarted =
          /^workflow was started\.?$/i.test(normalizedTrimmed);

        if (!normalizedTrimmed && !downloadUrl) {
          extractedContent =
            'Your resume optimization request was processed successfully by the workflow, but no formatted text body was returned in the webhook response.';
        }

        res.json({
          kind: isAsyncWorkflowStarted ? 'pending' : 'text',
          candidateName: fullName,
          resumeFileName: resumeFile.originalname,
          jobDescriptionFileName: jobDescFile.originalname,
          generatedAt: new Date().toISOString(),
          content: extractedContent,
          downloadUrl,
        });
      } catch (err: unknown) {
        if (err instanceof Error && err.name === 'AbortError') {
          // Use 408 instead of 504 so the reverse proxy does not intercept 504 with an HTML warmup page
          res.status(408).json({
            error:
              'Resume optimization timed out while waiting for the workflow response. Please try again.',
          });
          return;
        }

        console.error('Error optimizing resume:', err);
        res.status(500).json({
          error:
            err instanceof Error
              ? err.message
              : 'An unexpected error occurred while optimizing your resume.',
        });
      }
    }
  );

  const distDir = path.resolve(__dirname, 'dist');
  const isProdMode =
    process.env.NODE_ENV === 'production' ||
    ((process.env.npm_lifecycle_event === 'start' ||
      process.env.npm_lifecycle_event === 'preview') &&
      fs.existsSync(distDir));

  if (!isProdMode) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`AI Resume Optimizer server listening on http://0.0.0.0:${port}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
