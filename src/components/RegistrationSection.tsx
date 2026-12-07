import { AlertCircle, Check, CheckCircle2, Copy, Search, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { CHALLENGE_TRACKS } from '../data/hackathonData';
import type { EventStats } from './HeroBanner';

type TeamMode = 'solo' | 'existing' | 'matching';
type PanelMode = 'apply' | 'lookup';

interface FormValues {
  fullName: string;
  email: string;
  university: string;
  graduationYear: string;
  discipline: string;
  teamMode: TeamMode;
  teamName: string;
  preferredTrack: string;
  tshirtSize: string;
  dietaryNotes: string;
  agreedToConduct: boolean;
}

interface FormErrors {
  fullName?: string;
  email?: string;
  university?: string;
  teamName?: string;
  agreedToConduct?: string;
  form?: string;
}

interface ConfirmedRegistration {
  passId: string;
  submittedAt: string;
  fullName: string;
  email: string;
  university: string;
  graduationYear: string;
  discipline: string;
  teamMode: TeamMode;
  teamName: string;
  preferredTrack: string;
  tshirtSize: string;
  dietaryNotes: string;
}

const INITIAL_VALUES: FormValues = {
  fullName: '',
  email: '',
  university: '',
  graduationYear: '2027',
  discipline: 'Software Engineering',
  teamMode: 'solo',
  teamName: '',
  preferredTrack: CHALLENGE_TRACKS[0].title,
  tshirtSize: 'M',
  dietaryNotes: '',
  agreedToConduct: false,
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function RegistrationSection({
  onStatsUpdated,
}: {
  onStatsUpdated?: (stats: EventStats) => void;
}) {
  const [panelMode, setPanelMode] = useState<PanelMode>('apply');
  const [values, setValues] = useState<FormValues>(INITIAL_VALUES);
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState<ConfirmedRegistration | null>(null);
  const [copiedPass, setCopiedPass] = useState(false);

  // Lookup state
  const [lookupPassId, setLookupPassId] = useState('');
  const [lookupEmail, setLookupEmail] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [confirmWithdraw, setConfirmWithdraw] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);
  const [withdrawnBanner, setWithdrawnBanner] = useState(false);

  function updateField<K extends keyof FormValues>(key: K, value: FormValues[K]) {
    setValues((prev) => ({ ...prev, [key]: value }));
    if (key in errors) {
      setErrors((prev) => ({ ...prev, [key]: undefined }));
    }
  }

  function validate(current: FormValues): FormErrors {
    const nextErrors: FormErrors = {};
    if (current.fullName.trim().length < 2) {
      nextErrors.fullName = 'Enter your full name as shown on your student ID.';
    }
    if (!EMAIL_PATTERN.test(current.email.trim())) {
      nextErrors.email = 'Enter a valid university or personal email address.';
    }
    if (current.university.trim().length < 2) {
      nextErrors.university = 'Enter your college or university name.';
    }
    if (current.teamMode === 'existing' && current.teamName.trim().length < 2) {
      nextErrors.teamName = 'Enter your existing team name or invite code.';
    }
    if (!current.agreedToConduct) {
      nextErrors.agreedToConduct = 'Confirm the participant code of conduct to register.';
    }
    return nextErrors;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validationErrors = validate(values);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    setSubmitting(true);
    setWithdrawnBanner(false);

    try {
      const response = await fetch('/api/registrations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });

      const data = await response.json();

      if (!response.ok) {
        setErrors({
          ...(data.fieldErrors || {}),
          form: data.error || 'Could not complete registration. Please check your details.',
        });
        return;
      }

      if (data.stats && onStatsUpdated) {
        onStatsUpdated(data.stats as EventStats);
      }

      setConfirmed(data.registration as ConfirmedRegistration);
      setConfirmWithdraw(false);
    } catch {
      setErrors({
        form: 'Unable to reach the registration server. Please try again in a moment.',
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLookupSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLookupError(null);
    setWithdrawnBanner(false);

    if (!lookupPassId.trim() || !EMAIL_PATTERN.test(lookupEmail.trim())) {
      setLookupError('Enter both your Pass ID and the email address used during registration.');
      return;
    }

    setLookupLoading(true);
    try {
      const params = new URLSearchParams({
        passId: lookupPassId.trim(),
        email: lookupEmail.trim(),
      });
      const response = await fetch(`/api/registrations/lookup?${params.toString()}`);
      const data = await response.json();

      if (!response.ok) {
        setLookupError(data.error || 'No matching pass was found.');
        return;
      }

      setConfirmed(data.registration as ConfirmedRegistration);
      setConfirmWithdraw(false);
    } catch {
      setLookupError('Unable to reach the registration server. Please try again.');
    } finally {
      setLookupLoading(false);
    }
  }

  async function handleWithdraw() {
    if (!confirmed) return;
    setWithdrawing(true);
    setLookupError(null);

    try {
      const params = new URLSearchParams({
        passId: confirmed.passId,
        email: confirmed.email,
      });
      const response = await fetch(`/api/registrations/lookup?${params.toString()}`, {
        method: 'DELETE',
      });
      const data = await response.json();

      if (!response.ok) {
        setLookupError(data.error || 'Could not withdraw this registration.');
        return;
      }

      if (data.stats && onStatsUpdated) {
        onStatsUpdated(data.stats as EventStats);
      }

      setConfirmed(null);
      setConfirmWithdraw(false);
      setWithdrawnBanner(true);
      setPanelMode('apply');
    } catch {
      setLookupError('Unable to reach the server to withdraw registration.');
    } finally {
      setWithdrawing(false);
    }
  }

  async function handleCopyPassId() {
    if (!confirmed) return;
    try {
      await navigator.clipboard.writeText(confirmed.passId);
      setCopiedPass(true);
      setTimeout(() => setCopiedPass(false), 2000);
    } catch {
      setCopiedPass(false);
    }
  }

  function handleResetRegistration() {
    setConfirmed(null);
    setValues(INITIAL_VALUES);
    setErrors({});
    setCopiedPass(false);
    setConfirmWithdraw(false);
    setWithdrawnBanner(false);
    setPanelMode('apply');
  }

  function switchPanel(mode: PanelMode) {
    setPanelMode(mode);
    setErrors({});
    setLookupError(null);
    setWithdrawnBanner(false);
    setConfirmed(null);
  }

  return (
    <section
      id="register"
      className="border-b border-white/10 bg-[#0A0B0E] py-16 sm:py-20 lg:py-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-12">
          {/* Left Context & Logistics Column */}
          <div className="lg:col-span-5">
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#F4F5F7] sm:text-3xl text-balance">
              Register for Northgate Hack 2026
            </h2>
            <p className="mt-4 text-base leading-relaxed text-[#A1A7B3]">
              Admission is free for all accepted college students. Applications are saved directly
              and assigned an instant pass reference until all 450 workbench seats are filled.
            </p>

            <div className="mt-8 border-t border-white/10 pt-6">
              <h3 className="text-sm font-semibold text-[#F4F5F7]">What registration includes</h3>
              <ul className="mt-4 space-y-3 text-sm text-[#A1A7B3]">
                <li className="flex items-start gap-2.5">
                  <span
                    className="mt-2 h-1 w-1 shrink-0 rounded-full bg-[#F59E0B]"
                    aria-hidden="true"
                  />
                  <span>36-hour access to Gates Engineering Atrium and Maker Annex 204</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span
                    className="mt-2 h-1 w-1 shrink-0 rounded-full bg-[#F59E0B]"
                    aria-hidden="true"
                  />
                  <span>Five full meals, midnight ramen, and continuous espresso bar</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span
                    className="mt-2 h-1 w-1 shrink-0 rounded-full bg-[#F59E0B]"
                    aria-hidden="true"
                  />
                  <span>Loaner robotics hardware kits and $500 H100 compute credits per team</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span
                    className="mt-2 h-1 w-1 shrink-0 rounded-full bg-[#F59E0B]"
                    aria-hidden="true"
                  />
                  <span>Travel micro-grants up to $120 for students arriving 80+ miles away</span>
                </li>
              </ul>
            </div>

            <div className="mt-8 border-t border-white/10 pt-6 text-xs leading-relaxed text-[#8E95A3]">
              Valid university photo ID is required at badge pickup on Friday, November 13. Teams
              are capped at 4 builders; solo applicants can match on Friday evening.
            </div>
          </div>

          {/* Right Interactive Registration Form / Pass Lookup */}
          <div className="lg:col-span-7">
            <div className="rounded-xl border border-white/10 bg-[#111318] p-6 sm:p-8">
              {/* Mode Switcher */}
              {!confirmed && (
                <div
                  role="tablist"
                  aria-label="Registration actions"
                  className="mb-6 grid grid-cols-2 gap-1 rounded-lg border border-white/10 bg-[#0A0B0E] p-1"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={panelMode === 'apply'}
                    onClick={() => switchPanel('apply')}
                    className={`min-h-[40px] rounded-md px-3 py-2 text-xs font-medium transition-colors duration-150 whitespace-nowrap ${
                      panelMode === 'apply'
                        ? 'bg-[#F59E0B] font-semibold text-[#0A0B0E]'
                        : 'text-[#A1A7B3] hover:text-[#F4F5F7]'
                    }`}
                  >
                    New Application
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={panelMode === 'lookup'}
                    onClick={() => switchPanel('lookup')}
                    className={`min-h-[40px] rounded-md px-3 py-2 text-xs font-medium transition-colors duration-150 whitespace-nowrap ${
                      panelMode === 'lookup'
                        ? 'bg-[#F59E0B] font-semibold text-[#0A0B0E]'
                        : 'text-[#A1A7B3] hover:text-[#F4F5F7]'
                    }`}
                  >
                    Check Existing Pass
                  </button>
                </div>
              )}

              {withdrawnBanner && (
                <div
                  role="status"
                  className="mb-6 flex items-start gap-2.5 rounded-lg border border-white/15 bg-[#0A0B0E] p-4 text-xs text-[#D1D5DB]"
                >
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]"
                    aria-hidden="true"
                  />
                  <span>
                    Your registration was withdrawn and your workbench seat has been released.
                  </span>
                </div>
              )}

              {confirmed ? (
                <div className="space-y-6">
                  <div className="flex items-start gap-3">
                    <CheckCircle2
                      className="mt-0.5 h-6 w-6 shrink-0 text-[#F59E0B]"
                      aria-hidden="true"
                    />
                    <div>
                      <h3 className="font-display text-xl font-semibold text-[#F4F5F7]">
                        Registration confirmed
                      </h3>
                      <p className="mt-1 text-sm text-[#A1A7B3]">
                        Saved for {confirmed.email} on{' '}
                        {new Date(confirmed.submittedAt).toLocaleString([], {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                        .
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col justify-between gap-4 rounded-lg border border-white/10 bg-[#0A0B0E] p-5 sm:flex-row sm:items-center">
                    <div>
                      <p className="text-xs font-medium text-[#8E95A3]">Applicant Reference ID</p>
                      <p className="mt-1 font-mono text-2xl font-semibold tracking-tight tabular-nums text-[#FBBF24]">
                        {confirmed.passId}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyPassId}
                      className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg border border-white/15 bg-[#171A21] px-4 py-2 text-xs font-medium text-[#F4F5F7] hover:border-white/30 transition-colors duration-150 whitespace-nowrap shrink-0"
                    >
                      {copiedPass ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-[#F59E0B]" aria-hidden="true" />
                          <span>Copied ID</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5 text-[#9CA3AF]" aria-hidden="true" />
                          <span>Copy Pass ID</span>
                        </>
                      )}
                    </button>
                  </div>

                  <dl className="grid grid-cols-1 gap-4 border-t border-white/10 pt-5 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="text-xs text-[#8E95A3]">Builder</dt>
                      <dd className="mt-1 font-medium text-[#F4F5F7]">{confirmed.fullName}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-[#8E95A3]">Institution</dt>
                      <dd className="mt-1 font-medium text-[#F4F5F7]">
                        {confirmed.university} ({confirmed.graduationYear})
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-[#8E95A3]">Primary Track</dt>
                      <dd className="mt-1 font-medium text-[#F4F5F7]">
                        {confirmed.preferredTrack}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-[#8E95A3]">Team Status</dt>
                      <dd className="mt-1 font-medium text-[#F4F5F7]">
                        {confirmed.teamMode === 'solo' && 'Solo Builder'}
                        {confirmed.teamMode === 'matching' && 'Team Matching Requested'}
                        {confirmed.teamMode === 'existing' && `Team: ${confirmed.teamName}`}
                      </dd>
                    </div>
                  </dl>

                  {lookupError && (
                    <p className="flex items-center gap-2 text-xs text-[#FCA5A5]">
                      <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{lookupError}</span>
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-5">
                    <button
                      type="button"
                      onClick={handleResetRegistration}
                      className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-white/15 px-5 py-2.5 text-sm font-medium text-[#D1D5DB] hover:bg-white/5 hover:text-[#F4F5F7] transition-colors duration-150"
                    >
                      Register Another Teammate
                    </button>

                    {!confirmWithdraw ? (
                      <button
                        type="button"
                        onClick={() => setConfirmWithdraw(true)}
                        className="inline-flex min-h-[40px] items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-[#9CA3AF] hover:text-[#FCA5A5] transition-colors duration-150"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Withdraw Registration</span>
                      </button>
                    ) : (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={withdrawing}
                          onClick={handleWithdraw}
                          className="inline-flex min-h-[40px] items-center rounded-lg bg-[#991B1B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#B91C1C] disabled:opacity-50"
                        >
                          {withdrawing ? 'Withdrawing...' : 'Confirm Withdrawal'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmWithdraw(false)}
                          className="inline-flex min-h-[40px] items-center rounded-lg border border-white/15 px-3 py-2 text-xs font-medium text-[#D1D5DB] hover:bg-white/5"
                        >
                          Keep Seat
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ) : panelMode === 'lookup' ? (
                <form onSubmit={handleLookupSubmit} noValidate className="space-y-5">
                  <div>
                    <h3 className="font-display text-lg font-semibold text-[#F4F5F7]">
                      Verify or manage an existing pass
                    </h3>
                    <p className="mt-1 text-sm text-[#9CA3AF]">
                      Enter your Pass ID and the email address used on your application.
                    </p>
                  </div>

                  <div>
                    <label
                      htmlFor="lookup-pass-id"
                      className="block text-sm font-medium text-[#E5E7EB]"
                    >
                      Applicant Reference ID
                    </label>
                    <input
                      id="lookup-pass-id"
                      type="text"
                      placeholder="NGH-26-A3F9B1"
                      value={lookupPassId}
                      onChange={(e) => setLookupPassId(e.target.value)}
                      className="mt-2 block min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0A0B0E] px-3.5 py-2.5 font-mono text-sm uppercase text-[#F4F5F7] placeholder:normal-case placeholder:text-[#6B7280] focus:border-[#F59E0B] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="lookup-email"
                      className="block text-sm font-medium text-[#E5E7EB]"
                    >
                      Registered Email
                    </label>
                    <input
                      id="lookup-email"
                      type="email"
                      placeholder="mpatel@northgate.edu"
                      value={lookupEmail}
                      onChange={(e) => setLookupEmail(e.target.value)}
                      className="mt-2 block min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0A0B0E] px-3.5 py-2.5 text-sm text-[#F4F5F7] placeholder:text-[#6B7280] focus:border-[#F59E0B] focus:outline-none"
                    />
                  </div>

                  {lookupError && (
                    <p className="flex items-center gap-2 text-xs text-[#FCA5A5]">
                      <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{lookupError}</span>
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={lookupLoading}
                    className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-[#F59E0B] px-6 py-3 text-sm font-semibold text-[#0A0B0E] hover:bg-[#FBBF24] disabled:opacity-60 transition-colors duration-150"
                  >
                    <Search className="h-4 w-4" aria-hidden="true" />
                    <span>{lookupLoading ? 'Checking Pass...' : 'Find Registration'}</span>
                  </button>
                </form>
              ) : (
                <form onSubmit={handleSubmit} noValidate className="space-y-5">
                  {errors.form && (
                    <div
                      role="alert"
                      className="flex items-start gap-2.5 rounded-lg border border-[#F87171]/40 bg-[#450A0A]/40 p-3.5 text-xs text-[#FCA5A5]"
                    >
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{errors.form}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="reg-full-name"
                        className="block text-sm font-medium text-[#E5E7EB]"
                      >
                        Full Name
                      </label>
                      <input
                        id="reg-full-name"
                        name="fullName"
                        type="text"
                        autoComplete="name"
                        placeholder="Maya Patel"
                        value={values.fullName}
                        onChange={(e) => updateField('fullName', e.target.value)}
                        aria-invalid={Boolean(errors.fullName)}
                        aria-describedby={errors.fullName ? 'err-full-name' : undefined}
                        className="mt-2 block min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0A0B0E] px-3.5 py-2.5 text-sm text-[#F4F5F7] placeholder:text-[#6B7280] focus:border-[#F59E0B] focus:outline-none"
                      />
                      {errors.fullName && (
                        <p
                          id="err-full-name"
                          className="mt-1.5 flex items-center gap-1.5 text-xs text-[#FCA5A5]"
                        >
                          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{errors.fullName}</span>
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="reg-email"
                        className="block text-sm font-medium text-[#E5E7EB]"
                      >
                        University Email
                      </label>
                      <input
                        id="reg-email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        placeholder="mpatel@northgate.edu"
                        value={values.email}
                        onChange={(e) => updateField('email', e.target.value)}
                        aria-invalid={Boolean(errors.email)}
                        aria-describedby={errors.email ? 'err-email' : undefined}
                        className="mt-2 block min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0A0B0E] px-3.5 py-2.5 text-sm text-[#F4F5F7] placeholder:text-[#6B7280] focus:border-[#F59E0B] focus:outline-none"
                      />
                      {errors.email && (
                        <p
                          id="err-email"
                          className="mt-1.5 flex items-center gap-1.5 text-xs text-[#FCA5A5]"
                        >
                          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{errors.email}</span>
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-12">
                    <div className="sm:col-span-6">
                      <label
                        htmlFor="reg-university"
                        className="block text-sm font-medium text-[#E5E7EB]"
                      >
                        College / University
                      </label>
                      <input
                        id="reg-university"
                        name="university"
                        type="text"
                        placeholder="Northgate University"
                        value={values.university}
                        onChange={(e) => updateField('university', e.target.value)}
                        aria-invalid={Boolean(errors.university)}
                        aria-describedby={errors.university ? 'err-university' : undefined}
                        className="mt-2 block min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0A0B0E] px-3.5 py-2.5 text-sm text-[#F4F5F7] placeholder:text-[#6B7280] focus:border-[#F59E0B] focus:outline-none"
                      />
                      {errors.university && (
                        <p
                          id="err-university"
                          className="mt-1.5 flex items-center gap-1.5 text-xs text-[#FCA5A5]"
                        >
                          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{errors.university}</span>
                        </p>
                      )}
                    </div>

                    <div className="sm:col-span-3">
                      <label
                        htmlFor="reg-grad-year"
                        className="block text-sm font-medium text-[#E5E7EB]"
                      >
                        Grad Year
                      </label>
                      <select
                        id="reg-grad-year"
                        value={values.graduationYear}
                        onChange={(e) => updateField('graduationYear', e.target.value)}
                        className="mt-2 block min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0A0B0E] px-3 py-2.5 text-sm text-[#F4F5F7] focus:border-[#F59E0B] focus:outline-none"
                      >
                        <option value="2026">2026</option>
                        <option value="2027">2027</option>
                        <option value="2028">2028</option>
                        <option value="2029">2029</option>
                        <option value="2030">2030</option>
                        <option value="Graduate">Graduate / PhD</option>
                      </select>
                    </div>

                    <div className="sm:col-span-3">
                      <label
                        htmlFor="reg-shirt"
                        className="block text-sm font-medium text-[#E5E7EB]"
                      >
                        Shirt Size
                      </label>
                      <select
                        id="reg-shirt"
                        value={values.tshirtSize}
                        onChange={(e) => updateField('tshirtSize', e.target.value)}
                        className="mt-2 block min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0A0B0E] px-3 py-2.5 text-sm text-[#F4F5F7] focus:border-[#F59E0B] focus:outline-none"
                      >
                        <option value="XS">XS</option>
                        <option value="S">S</option>
                        <option value="M">M</option>
                        <option value="L">L</option>
                        <option value="XL">XL</option>
                        <option value="2XL">2XL</option>
                      </select>
                    </div>
                  </div>

                  {/* Team Formation Mode Segmented Control */}
                  <div>
                    <span className="block text-sm font-medium text-[#E5E7EB]">
                      Team Participation
                    </span>
                    <div
                      role="group"
                      aria-label="Team participation mode"
                      className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3"
                    >
                      {(
                        [
                          { id: 'solo', label: 'Solo Builder' },
                          { id: 'existing', label: 'Joining a Team' },
                          { id: 'matching', label: 'Need Team Match' },
                        ] as const
                      ).map((option) => {
                        const active = values.teamMode === option.id;
                        return (
                          <button
                            key={option.id}
                            type="button"
                            aria-pressed={active}
                            onClick={() => updateField('teamMode', option.id)}
                            className={`min-h-[42px] rounded-lg border px-3 py-2 text-xs font-medium transition-colors duration-150 whitespace-nowrap ${
                              active
                                ? 'border-[#F59E0B] bg-[#F59E0B]/15 text-[#FBBF24]'
                                : 'border-white/15 bg-[#0A0B0E] text-[#A1A7B3] hover:text-[#F4F5F7]'
                            }`}
                          >
                            {option.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {values.teamMode === 'existing' && (
                    <div>
                      <label
                        htmlFor="reg-team-name"
                        className="block text-sm font-medium text-[#E5E7EB]"
                      >
                        Team Name or Invite Code
                      </label>
                      <input
                        id="reg-team-name"
                        name="teamName"
                        type="text"
                        placeholder="e.g. Annex Rovers or TEAM-409"
                        value={values.teamName}
                        onChange={(e) => updateField('teamName', e.target.value)}
                        aria-invalid={Boolean(errors.teamName)}
                        aria-describedby={errors.teamName ? 'err-team-name' : undefined}
                        className="mt-2 block min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0A0B0E] px-3.5 py-2.5 text-sm text-[#F4F5F7] placeholder:text-[#6B7280] focus:border-[#F59E0B] focus:outline-none"
                      />
                      {errors.teamName && (
                        <p
                          id="err-team-name"
                          className="mt-1.5 flex items-center gap-1.5 text-xs text-[#FCA5A5]"
                        >
                          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{errors.teamName}</span>
                        </p>
                      )}
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="reg-track"
                        className="block text-sm font-medium text-[#E5E7EB]"
                      >
                        Preferred Track
                      </label>
                      <select
                        id="reg-track"
                        value={values.preferredTrack}
                        onChange={(e) => updateField('preferredTrack', e.target.value)}
                        className="mt-2 block min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0A0B0E] px-3 py-2.5 text-sm text-[#F4F5F7] focus:border-[#F59E0B] focus:outline-none"
                      >
                        {CHALLENGE_TRACKS.map((track) => (
                          <option key={track.id} value={track.title}>
                            {track.title}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="reg-discipline"
                        className="block text-sm font-medium text-[#E5E7EB]"
                      >
                        Primary Discipline
                      </label>
                      <select
                        id="reg-discipline"
                        value={values.discipline}
                        onChange={(e) => updateField('discipline', e.target.value)}
                        className="mt-2 block min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0A0B0E] px-3 py-2.5 text-sm text-[#F4F5F7] focus:border-[#F59E0B] focus:outline-none"
                      >
                        <option value="Software Engineering">Software Engineering</option>
                        <option value="Hardware & Embedded">Hardware & Embedded</option>
                        <option value="Machine Learning & Data">Machine Learning & Data</option>
                        <option value="Product & Interface Design">
                          Product & Interface Design
                        </option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="reg-dietary"
                      className="block text-sm font-medium text-[#E5E7EB]"
                    >
                      Dietary Restrictions or Hardware Requests{' '}
                      <span className="font-normal text-[#8E95A3]">(Optional)</span>
                    </label>
                    <input
                      id="reg-dietary"
                      name="dietaryNotes"
                      type="text"
                      placeholder="Vegetarian, nut allergy, or requesting an STM32 dev board"
                      value={values.dietaryNotes}
                      onChange={(e) => updateField('dietaryNotes', e.target.value)}
                      className="mt-2 block min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0A0B0E] px-3.5 py-2.5 text-sm text-[#F4F5F7] placeholder:text-[#6B7280] focus:border-[#F59E0B] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="flex cursor-pointer items-start gap-3">
                      <input
                        type="checkbox"
                        checked={values.agreedToConduct}
                        onChange={(e) => updateField('agreedToConduct', e.target.checked)}
                        aria-invalid={Boolean(errors.agreedToConduct)}
                        aria-describedby={errors.agreedToConduct ? 'err-conduct' : undefined}
                        className="mt-1 h-4 w-4 rounded border-white/25 bg-[#0A0B0E] accent-[#F59E0B]"
                      />
                      <span className="text-xs leading-relaxed text-[#A1A7B3]">
                        I confirm I am a currently enrolled student aged 18+ and agree to follow
                        the Northgate Hack safety guidelines and participant code of conduct.
                      </span>
                    </label>
                    {errors.agreedToConduct && (
                      <p
                        id="err-conduct"
                        className="mt-2 flex items-center gap-1.5 text-xs text-[#FCA5A5]"
                      >
                        <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{errors.agreedToConduct}</span>
                      </p>
                    )}
                  </div>

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex min-h-[46px] w-full items-center justify-center rounded-lg bg-[#F59E0B] px-6 py-3 text-sm font-semibold text-[#0A0B0E] hover:bg-[#FBBF24] disabled:opacity-60 transition-colors duration-150"
                    >
                      {submitting ? 'Submitting Application...' : 'Submit Application'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
