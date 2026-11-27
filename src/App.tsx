import {AlertCircle, ArrowRight, Loader2, User} from 'lucide-react';
import {motion} from 'motion/react';
import {useEffect, useRef, useState} from 'react';
import type {FormEvent} from 'react';
import {FileDropZone} from './components/FileDropZone';
import {Header} from './components/Header';
import {OptimizedResumeView} from './components/OptimizedResumeView';
import type {ApiErrorResponse, OptimizedResumeResult} from './types';
import {
  JOB_DESC_ACCEPTED_EXTENSIONS,
  RESUME_ACCEPTED_EXTENSIONS,
} from './utils/fileValidation';

export default function App() {
  const [fullName, setFullName] = useState('');
  const [nameTouched, setNameTouched] = useState(false);

  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [resumeError, setResumeError] = useState<string | null>(null);

  const [jobDescFile, setJobDescFile] = useState<File | null>(null);
  const [jobDescError, setJobDescError] = useState<string | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [result, setResult] = useState<OptimizedResumeResult | null>(null);

  const resultSectionRef = useRef<HTMLDivElement | null>(null);

  const trimmedName = fullName.trim();
  const nameValidationError =
    nameTouched && !trimmedName ? 'Please enter your full name.' : null;

  const isFormComplete =
    trimmedName.length > 0 &&
    resumeFile !== null &&
    jobDescFile !== null &&
    !resumeError &&
    !jobDescError;

  const hasAnyContent =
    fullName.length > 0 ||
    resumeFile !== null ||
    jobDescFile !== null ||
    result !== null;

  useEffect(() => {
    if (result && resultSectionRef.current) {
      resultSectionRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }
  }, [result]);

  const handleReset = () => {
    setFullName('');
    setNameTouched(false);
    setResumeFile(null);
    setResumeError(null);
    setJobDescFile(null);
    setJobDescError(null);
    setSubmitError(null);
    setResult(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setNameTouched(true);
    setSubmitError(null);

    if (!trimmedName) {
      setSubmitError('Please enter your full name before continuing.');
      return;
    }

    if (!resumeFile) {
      setResumeError('Please upload your current resume in PDF or DOCX format.');
      return;
    }

    if (!jobDescFile) {
      setJobDescError(
        'Please upload the job description in PDF, DOCX, or TXT format.'
      );
      return;
    }

    setIsSubmitting(true);
    setResult(null);

    try {
      const formData = new FormData();
      formData.append('fullName', trimmedName);
      formData.append('resume', resumeFile);
      formData.append('jobDescription', jobDescFile);

      const endpointUrl = new URL('api/optimize-resume', document.baseURI).toString();
      const response = await fetch(endpointUrl, {
        method: 'POST',
        body: formData,
      });

      const responseContentType = (
        response.headers.get('content-type') ?? ''
      ).toLowerCase();

      let payload: unknown = null;
      let rawText = '';

      if (responseContentType.includes('application/json')) {
        payload = await response.json().catch(() => null);
      } else {
        rawText = await response.text().catch(() => '');
        try {
          payload = JSON.parse(rawText);
        } catch {
          payload = null;
        }
      }

      if (!response.ok) {
        const apiError =
          payload &&
          typeof payload === 'object' &&
          'error' in payload &&
          typeof (payload as ApiErrorResponse).error === 'string'
            ? (payload as ApiErrorResponse).error
            : '';

        if (apiError) {
          throw new Error(apiError);
        }

        if (response.status === 404) {
          throw new Error(
            'The resume processing endpoint (/api/optimize-resume) returned 404. Please refresh or reopen the Development App URL where the backend server is active.'
          );
        }

        if (response.status === 502 || response.status === 503 || response.status === 504) {
          throw new Error(
            `The server was temporarily unavailable (HTTP ${response.status}). Please click Generate My Optimized Resume again.`
          );
        }

        throw new Error(
          `Request failed (HTTP ${response.status}). Please verify your files and try again.`
        );
      }

      if (!payload || typeof payload !== 'object') {
        throw new Error('Received an unexpected response format from the server.');
      }

      setResult(payload as OptimizedResumeResult);
    } catch (err: unknown) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'An unexpected error occurred. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div id="top" className="relative min-h-screen overflow-x-hidden bg-white text-slate-900">
      {/* Subtle light blue and soft purple ambient wash */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-0 h-[560px] bg-[radial-gradient(ellipse_70%_55%_at_20%_0%,rgba(59,130,246,0.09),transparent_70%),radial-gradient(ellipse_65%_50%_at_82%_4%,rgba(139,92,246,0.09),transparent_70%)]"
      />

      <Header hasContent={hasAnyContent} onReset={handleReset} />

      <main className="relative z-10 mx-auto max-w-6xl px-4 pt-12 pb-20 sm:px-6 sm:pt-16 lg:px-8">
        {/* Hero Section */}
        <section className="mx-auto max-w-3xl text-center">
          <h1
            style={{textWrap: 'balance'}}
            className="font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl sm:leading-[1.12]"
          >
            Make Your Resume Match Your Dream Job
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
            Upload your resume and job description. Let AI help you create a
            professional, job-targeted resume.
          </p>
        </section>

        {/* Three-Input Workspace */}
        <motion.section
          id="optimizer-form"
          initial={{opacity: 0, y: 12}}
          animate={{opacity: 1, y: 0}}
          transition={{duration: 0.28, ease: [0.16, 1, 0.3, 1]}}
          className="mx-auto mt-10 max-w-4xl sm:mt-12"
        >
          <form
            onSubmit={handleSubmit}
            noValidate
            className="rounded-2xl border border-slate-200/90 bg-white/95 p-6 shadow-[0_12px_40px_rgb(15,23,42,0.05)] backdrop-blur-sm sm:p-9"
          >
            {/* Input 1: Your Name */}
            <div>
              <div className="mb-2.5 flex items-baseline justify-between gap-2">
                <label
                  htmlFor="candidate-full-name"
                  className="font-display text-sm font-semibold text-slate-900"
                >
                  Enter Your Full Name
                </label>
                <span className="text-xs text-slate-500">Required</span>
              </div>

              <div className="relative">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-slate-400">
                  <User className="h-4.5 w-4.5" aria-hidden="true" />
                </div>
                <input
                  id="candidate-full-name"
                  name="fullName"
                  type="text"
                  autoComplete="name"
                  maxLength={120}
                  value={fullName}
                  disabled={isSubmitting}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    if (submitError) setSubmitError(null);
                  }}
                  onBlur={() => setNameTouched(true)}
                  placeholder="e.g. John Smith"
                  aria-invalid={Boolean(nameValidationError)}
                  className={`w-full rounded-xl border bg-white py-3.5 pr-4 pl-11 text-sm text-slate-900 placeholder:text-slate-400 transition-all duration-150 focus:outline-none focus:ring-4 disabled:cursor-not-allowed disabled:bg-slate-50 ${
                    nameValidationError
                      ? 'border-red-300 focus:border-red-500 focus:ring-red-500/10'
                      : 'border-slate-200 hover:border-slate-300 focus:border-blue-500 focus:ring-blue-500/10'
                  }`}
                />
              </div>

              {nameValidationError && (
                <p
                  role="alert"
                  className="mt-2 flex items-center gap-1.5 text-xs font-medium text-red-600"
                >
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{nameValidationError}</span>
                </p>
              )}
            </div>

            {/* Subtle hairline divider separating Name input from the 2 upload zones */}
            <div className="my-7 border-t border-slate-100" />

            {/* Input 2 & 3: Resume Upload & Job Description Upload side-by-side on desktop */}
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <FileDropZone
                sectionLabel="2. Your Resume"
                heading="Upload Your Current Resume"
                description="Upload your existing resume in PDF or DOCX format."
                acceptedExtensions={RESUME_ACCEPTED_EXTENSIONS}
                acceptAttribute=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                formatHint="PDF or DOCX · Max 10 MB"
                file={resumeFile}
                error={resumeError}
                disabled={isSubmitting}
                onFileSelect={(file, err) => {
                  setResumeFile(file);
                  setResumeError(err);
                  if (submitError) setSubmitError(null);
                }}
              />

              <FileDropZone
                sectionLabel="3. Job Description"
                heading="Upload Job Description"
                description="Upload the job description for the position you want to apply for."
                acceptedExtensions={JOB_DESC_ACCEPTED_EXTENSIONS}
                acceptAttribute=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
                formatHint="PDF, DOCX, or TXT · Max 10 MB"
                file={jobDescFile}
                error={jobDescError}
                disabled={isSubmitting}
                onFileSelect={(file, err) => {
                  setJobDescFile(file);
                  setJobDescError(err);
                  if (submitError) setSubmitError(null);
                }}
              />
            </div>

            {submitError && (
              <div
                role="alert"
                className="mt-6 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50/70 px-4 py-3.5 text-sm text-red-700"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{submitError}</span>
              </div>
            )}

            {/* Primary Action Button */}
            <div className="mt-8 flex flex-col items-center">
              <button
                type="submit"
                disabled={!isFormComplete || isSubmitting}
                className={`group inline-flex min-h-[50px] w-full items-center justify-center gap-2.5 rounded-xl px-7 py-3.5 font-display text-sm font-semibold text-white transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 sm:w-auto sm:min-w-[300px] ${
                  !isFormComplete || isSubmitting
                    ? 'cursor-not-allowed bg-slate-200 text-slate-400 shadow-none'
                    : 'cursor-pointer bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 shadow-[0_8px_24px_-4px_rgba(79,70,229,0.4)] hover:-translate-y-0.5 hover:shadow-[0_12px_28px_-4px_rgba(79,70,229,0.5)] active:translate-y-0'
                }`}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4.5 w-4.5 animate-spin" aria-hidden="true" />
                    <span>Optimizing Your Resume...</span>
                  </>
                ) : (
                  <>
                    <span>Generate My Optimized Resume</span>
                    <ArrowRight
                      className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </>
                )}
              </button>

              {!isFormComplete && !isSubmitting && (
                <p className="mt-3 text-center text-xs text-slate-500">
                  Enter your full name and upload both files to continue.
                </p>
              )}

              {isSubmitting && (
                <p
                  aria-live="polite"
                  className="mt-3 text-center text-xs text-slate-500"
                >
                  Analyzing your resume against the target job description. This may take a few moments.
                </p>
              )}
            </div>
          </form>
        </motion.section>

        {/* Generated Optimized Resume Output */}
        <div ref={resultSectionRef}>
          {result && (
            <OptimizedResumeView result={result} onStartOver={handleReset} />
          )}
        </div>
      </main>

      <footer className="relative z-10 border-t border-slate-100 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-6 text-xs text-slate-500 sm:flex-row sm:px-6 lg:px-8">
          <span>AI Resume Optimizer · Build a Resume That Gets Noticed.</span>
          <span>Supports PDF, DOCX, and TXT uploads up to 10 MB</span>
        </div>
      </footer>
    </div>
  );
}
