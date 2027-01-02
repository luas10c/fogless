import { AnimatePresence, motion } from 'motion/react'
import { useState, type SubmitEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { ReactComponent as CircleNotchIcon } from '#/assets/circle-notch.svg'
import { ReactComponent as ThumbsDownFillIcon } from '#/assets/thumbs-down-fill.svg'
import { ReactComponent as ThumbsDownIcon } from '#/assets/thumbs-down.svg'
import { ReactComponent as ThumbsUpFillIcon } from '#/assets/thumbs-up-fill.svg'
import { ReactComponent as ThumbsUpIcon } from '#/assets/thumbs-up.svg'
import { ReactComponent as WarningCircleIcon } from '#/assets/warning-circle.svg'
import { cn } from '#/lib/cn'
import { Separator } from '../primitives/Separator'
import { Textarea } from '../primitives/Textarea'

export type FeedbackSentiment = 'good' | 'bad'

export interface FeedbackPayload {
  sentiment: FeedbackSentiment
  content: string
}

export interface FeedbackResult {
  githubUrl?: string
}

export interface FeedbackLabels {
  title: string
  good: string
  bad: string
  placeholder: string
  submit: string
  thanks: string
  viewOnGithub: string
  submitAgain: string
  error: string
  lastUpdatedOn: string
}

export interface FeedbackProps {
  url?: string
  lastUpdated?: Date | string
  onSubmit?: (payload: FeedbackPayload) => Promise<FeedbackResult | void> | FeedbackResult | void
  labels?: FeedbackLabels
  className?: string
}

const DEFAULT_LABELS: FeedbackLabels = {
  title: 'How is this guide?',
  good: 'Good',
  bad: 'Bad',
  placeholder: 'Leave your feedback…',
  submit: 'Submit',
  thanks: 'Thank you for your feedback!',
  viewOnGithub: 'View on GitHub',
  submitAgain: 'Submit Again',
  error: 'Could not send feedback. Please try again.',
  lastUpdatedOn: 'Last updated on'
}

function formatDateBr(value: Date | string): string {
  const date = typeof value === 'string' ? new Date(value) : value
  if (Number.isNaN(date.getTime())) return String(value)
  const dd = String(date.getDate()).padStart(2, '0')
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  const yyyy = String(date.getFullYear())
  return `${dd}/${mm}/${yyyy}`
}

export function Feedback({
  url,
  lastUpdated,
  onSubmit,
  labels: labelsProp,
  className = ''
}: FeedbackProps) {
  const { t } = useTranslation()
  const labels: FeedbackLabels = labelsProp ?? {
    title: t('feedbackTitle', DEFAULT_LABELS.title),
    good: t('feedbackGood', DEFAULT_LABELS.good),
    bad: t('feedbackBad', DEFAULT_LABELS.bad),
    placeholder: t('feedbackPlaceholder', DEFAULT_LABELS.placeholder),
    submit: t('feedbackSubmit', DEFAULT_LABELS.submit),
    thanks: t('feedbackThanks', DEFAULT_LABELS.thanks),
    viewOnGithub: t('feedbackViewOnGithub', DEFAULT_LABELS.viewOnGithub),
    submitAgain: t('feedbackSubmitAgain', DEFAULT_LABELS.submitAgain),
    error: t('feedbackError', DEFAULT_LABELS.error),
    lastUpdatedOn: t('lastUpdatedOn', DEFAULT_LABELS.lastUpdatedOn)
  }
  const [opinion, setOpinion] = useState<FeedbackSentiment | null>(null)
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [status, setStatus] = useState<'idle' | 'optimistic' | 'success' | 'error'>('idle')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [githubUrl, setGithubUrl] = useState<string | null>(null)

  const [defaultDate] = useState(() => new Date())
  const formattedDate = formatDateBr(lastUpdated ?? defaultDate)

  async function submitFeedback() {
    if (!opinion || submitting) return

    setSubmitting(true)
    setErrorMessage(null)
    // Optimistic UI: immediately show confirmation state while sending
    setStatus('optimistic')

    try {
      if (!url || !onSubmit) {
        await new Promise((resolve) => window.setTimeout(resolve, 250))
        throw new Error('Feedback endpoint is not configured')
      }
      const payload: FeedbackPayload = {
        sentiment: opinion,
        content: message.trim()
      }
      const result = await onSubmit(payload)
      setGithubUrl(result?.githubUrl ?? null)
      setStatus('success')
    } catch (err) {
      const detail = err instanceof Error && err.message ? ` (${err.message})` : ''
      setErrorMessage(`${labels.error}${detail}`)
      setStatus('error')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    await submitFeedback()
  }

  function handleReset() {
    setOpinion(null)
    setMessage('')
    setGithubUrl(null)
    setErrorMessage(null)
    setStatus('idle')
  }

  return (
    <section className={cn('mt-10 w-full', className)}>
      <Separator />
      <div className="py-3">
        <AnimatePresence mode="wait" initial={false}>
          {status === 'optimistic' || status === 'success'
            ? (
                <motion.div
                  key="page-feedback-success"
                  role="status"
                  aria-live="polite"
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.98 }}
                  transition={{ duration: 0.2, ease: 'easeOut' }}
                  className="flex min-h-[114px] w-full flex-col items-center justify-center rounded-[12px] border border-border bg-card px-4 py-5"
                >
                  <div className="flex items-center gap-2 font-sans text-[14px] leading-5 font-normal text-muted">
                    {status === 'optimistic'
                      ? (
                          <CircleNotchIcon
                            width={15}
                            height={15}
                            aria-hidden="true"
                            focusable="false"
                            className="shrink-0 animate-spin text-primary"
                          />
                        )
                      : null}
                    <span>{status === 'optimistic' ? t('feedbackSending', 'Sending feedback…') : labels.thanks}</span>
                  </div>

                  {status === 'success'
                    ? (
                        <div className="mt-[13px] flex items-center justify-center gap-2">
                          {githubUrl
                            ? (
                                <a
                                  href={githubUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex h-8 w-[102px] shrink-0 items-center justify-center rounded-[6px] bg-primary font-sans text-[12px] leading-none font-medium whitespace-nowrap text-primary-foreground transition-opacity outline-none hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring"
                                >
                                  {labels.viewOnGithub}
                                </a>
                              )
                            : (
                                <span
                                  aria-disabled="true"
                                  title="Configure onSubmit returning githubUrl"
                                  className="inline-flex h-8 w-[102px] shrink-0 items-center justify-center rounded-[6px] bg-primary font-sans text-[12px] leading-none font-medium whitespace-nowrap text-primary-foreground opacity-60"
                                >
                                  {labels.viewOnGithub}
                                </span>
                              )}

                          <button
                            type="button"
                            onClick={handleReset}
                            className="inline-flex h-8 w-[93px] shrink-0 cursor-pointer items-center justify-center rounded-[6px] border border-border bg-card-elevated font-sans text-[12px] leading-none font-medium whitespace-nowrap text-foreground transition-colors outline-none hover:border-border-strong hover:bg-card focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            {labels.submitAgain}
                          </button>
                        </div>
                      )
                    : null}
                </motion.div>
              )
            : status === 'error'
              ? (
                  <motion.div
                    key="page-feedback-error"
                    role="alert"
                    aria-live="assertive"
                    initial={{ opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.98 }}
                    transition={{ duration: 0.2, ease: 'easeOut' }}
                    className="flex min-h-[114px] w-full flex-col items-center justify-center rounded-[12px] border border-border bg-card px-4 py-5"
                  >
                    <div className="flex items-center gap-2 font-sans text-[14px] leading-5 font-normal text-muted">
                      <WarningCircleIcon
                        width={15}
                        height={15}
                        aria-hidden="true"
                        focusable="false"
                        className="shrink-0 text-danger"
                      />
                      <span>{errorMessage ?? labels.error}</span>
                    </div>

                    <div className="mt-[13px] flex items-center justify-center gap-2">
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => void submitFeedback()}
                        className="inline-flex h-8 shrink-0 cursor-pointer items-center justify-center rounded-[6px] bg-primary px-3 font-sans text-[12px] leading-none font-medium whitespace-nowrap text-primary-foreground transition-opacity outline-none hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
                      >
                        {t('feedbackTryAgain', 'Try again')}
                      </button>

                      <button
                        type="button"
                        onClick={() => setStatus('idle')}
                        className="inline-flex h-8 shrink-0 cursor-pointer items-center justify-center rounded-[6px] border border-border bg-card-elevated px-3 font-sans text-[12px] leading-none font-medium whitespace-nowrap text-foreground transition-colors outline-none hover:border-border-strong hover:bg-card focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {t('feedbackEdit', 'Edit feedback')}
                      </button>
                    </div>
                  </motion.div>
                )
              : (
                  <motion.div
                    key="page-feedback-active"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.16, ease: 'easeOut' }}
                  >
                    <div className="flex flex-wrap items-center gap-4">
                      <span className="font-sans text-[14px] leading-5 font-medium text-foreground">
                        {labels.title}
                      </span>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          aria-pressed={opinion === 'good'}
                          onClick={() => {
                            setOpinion((prev) => (prev === 'good' ? null : 'good'))
                            setStatus('idle')
                          }}
                          className={cn(
                            'inline-flex h-[38px] w-21 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full border font-sans text-[14px] leading-none font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
                            opinion === 'good'
                              ? 'border-border-strong bg-secondary text-foreground'
                              : 'border-border bg-transparent text-muted hover:border-border-strong hover:text-foreground'
                          )}
                        >
                          {opinion === 'good'
                            ? <ThumbsUpFillIcon width={16} height={16} aria-hidden="true" focusable="false" className="shrink-0" />
                            : <ThumbsUpIcon width={16} height={16} aria-hidden="true" focusable="false" className="shrink-0" />}
                          <span>{labels.good}</span>
                        </button>

                        <button
                          type="button"
                          aria-pressed={opinion === 'bad'}
                          onClick={() => {
                            setOpinion((prev) => (prev === 'bad' ? null : 'bad'))
                            setStatus('idle')
                          }}
                          className={cn(
                            'inline-flex h-[38px] w-19 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full border font-sans text-[14px] leading-none font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
                            opinion === 'bad'
                              ? 'border-border-strong bg-secondary text-foreground'
                              : 'border-border bg-transparent text-muted hover:border-border-strong hover:text-foreground'
                          )}
                        >
                          {opinion === 'bad'
                            ? <ThumbsDownFillIcon width={16} height={16} aria-hidden="true" focusable="false" className="shrink-0" />
                            : <ThumbsDownIcon width={16} height={16} aria-hidden="true" focusable="false" className="shrink-0" />}
                          <span>{labels.bad}</span>
                        </button>
                      </div>
                    </div>

                    <AnimatePresence initial={false}>
                      {opinion !== null
                        ? (
                            <motion.form
                              key="page-feedback-form"
                              onSubmit={handleSubmit}
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: 'auto' }}
                              exit={{ opacity: 0, height: 0 }}
                              transition={{ duration: 0.2, ease: 'easeOut' }}
                              className="overflow-hidden"
                            >
                              <div className="flex flex-col gap-3 pt-3 pb-1">
                                <Textarea
                                  aria-label={labels.placeholder}
                                  value={message}
                                  onChange={(event) => setMessage(event.target.value)}
                                  placeholder={labels.placeholder}
                                  rows={2}
                                />

                                <div className="flex flex-wrap items-center gap-3">
                                  <button
                                    type="submit"
                                    disabled={submitting}
                                    className="inline-flex h-[38px] w-18 shrink-0 cursor-pointer items-center justify-center rounded-[6px] border border-border bg-transparent font-sans text-[14px] leading-none font-medium text-foreground transition-colors outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                                  >
                                    {labels.submit}
                                  </button>
                                </div>
                              </div>
                            </motion.form>
                          )
                        : null}
                    </AnimatePresence>
                  </motion.div>
                )}
        </AnimatePresence>
      </div>

      <Separator />
      <div className="pt-4">
        <p className="m-0 font-sans text-[14px] leading-5 text-muted">
          {`${labels.lastUpdatedOn} ${formattedDate}`}
        </p>
      </div>
    </section>
  )
}
