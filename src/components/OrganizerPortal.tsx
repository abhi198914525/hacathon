import {
  AlertCircle,
  ArrowLeft,
  Download,
  Lock,
  LogOut,
  RefreshCw,
  Search,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { CHALLENGE_TRACKS } from '../data/hackathonData';
import type { EventStats } from './HeroBanner';

type AuthMode = 'loading' | 'env' | 'claimed' | 'unclaimed';
type RosterView = 'teams' | 'submissions';

interface OrganizerRegistration {
  passId: string;
  fullName: string;
  email: string;
  university: string;
  graduationYear: string;
  discipline: string;
  teamMode: 'solo' | 'existing' | 'matching';
  teamName: string;
  preferredTrack: string;
  tshirtSize: string;
  dietaryNotes: string;
  submittedAt: string;
}

interface TeamGroup {
  key: string;
  name: string;
  kind: 'team' | 'matching' | 'solo';
  members: OrganizerRegistration[];
}

export function OrganizerPortal({
  onClose,
  onStatsUpdated,
}: {
  onClose: () => void;
  onStatsUpdated?: (stats: EventStats) => void;
}) {
  const [authMode, setAuthMode] = useState<AuthMode>('loading');
  const [token, setToken] = useState<string | null>(null);

  // Setup / Login form state
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Roster state
  const [rosterView, setRosterView] = useState<RosterView>('teams');
  const [registrations, setRegistrations] = useState<OrganizerRegistration[]>([]);
  const [stats, setStats] = useState<EventStats | null>(null);
  const [loadingRoster, setLoadingRoster] = useState(false);
  const [rosterError, setRosterError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [trackFilter, setTrackFilter] = useState('All');
  const [downloadingCsv, setDownloadingCsv] = useState(false);

  const checkAuthStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/organizer/status');
      const data = await res.json();
      setAuthMode((data.mode as AuthMode) || 'claimed');
    } catch {
      setAuthError('Unable to connect to the organizer server.');
      setAuthMode('claimed');
    }
  }, []);

  useEffect(() => {
    checkAuthStatus();
  }, [checkAuthStatus]);

  const fetchRoster = useCallback(
    async (bearerToken: string, search: string, track: string) => {
      setLoadingRoster(true);
      setRosterError(null);
      try {
        const params = new URLSearchParams();
        if (search.trim()) params.set('search', search.trim());
        if (track && track !== 'All') params.set('track', track);

        const res = await fetch(`/api/organizer/registrations?${params.toString()}`, {
          headers: {
            Authorization: `Bearer ${bearerToken}`,
          },
        });

        if (res.status === 401) {
          setToken(null);
          setAuthError('Your session expired. Sign in again to view registrations.');
          return;
        }

        const data = await res.json();
        if (!res.ok) {
          setRosterError(data.error || 'Failed to load registrations.');
          return;
        }

        setRegistrations(data.registrations as OrganizerRegistration[]);
        if (data.stats) {
          setStats(data.stats as EventStats);
          onStatsUpdated?.(data.stats as EventStats);
        }
      } catch {
        setRosterError('Unable to reach the server to load registrations.');
      } finally {
        setLoadingRoster(false);
      }
    },
    [onStatsUpdated],
  );

  useEffect(() => {
    if (token) {
      fetchRoster(token, searchQuery, trackFilter);
    }
  }, [token, searchQuery, trackFilter, fetchRoster]);

  const teamGroups = useMemo<TeamGroup[]>(() => {
    const namedMap = new Map<string, TeamGroup>();
    const matchingMembers: OrganizerRegistration[] = [];
    const soloMembers: OrganizerRegistration[] = [];

    for (const item of registrations) {
      if (item.teamMode === 'existing' && item.teamName.trim()) {
        const normalizedKey = item.teamName.trim().toLowerCase();
        const existingGroup = namedMap.get(normalizedKey);
        if (existingGroup) {
          existingGroup.members.push(item);
        } else {
          namedMap.set(normalizedKey, {
            key: `team:${normalizedKey}`,
            name: item.teamName.trim(),
            kind: 'team',
            members: [item],
          });
        }
      } else if (item.teamMode === 'matching') {
        matchingMembers.push(item);
      } else {
        soloMembers.push(item);
      }
    }

    const groups = Array.from(namedMap.values()).sort((a, b) =>
      a.name.localeCompare(b.name),
    );
    if (matchingMembers.length > 0) {
      groups.push({
        key: 'matching',
        name: 'Builders Seeking Team Match',
        kind: 'matching',
        members: matchingMembers,
      });
    }
    if (soloMembers.length > 0) {
      groups.push({
        key: 'solo',
        name: 'Solo Builders',
        kind: 'solo',
        members: soloMembers,
      });
    }
    return groups;
  }, [registrations]);

  const namedTeamCount = useMemo(
    () => teamGroups.filter((group) => group.kind === 'team').length,
    [teamGroups],
  );

  async function handleSetupSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAuthError(null);

    if (!passcode.trim()) {
      setAuthError('Enter an organizer passcode.');
      return;
    }
    if (passcode !== confirmPasscode) {
      setAuthError('Passcodes do not match.');
      return;
    }

    setAuthSubmitting(true);
    try {
      const res = await fetch('/api/organizer/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Could not save organizer passcode.');
        if (res.status === 409) {
          await checkAuthStatus();
        }
        return;
      }

      setToken(data.token as string);
      setPasscode('');
      setConfirmPasscode('');
      setAuthMode('claimed');
    } catch {
      setAuthError('Unable to reach the server.');
    } finally {
      setAuthSubmitting(false);
    }
  }

  async function handleLoginSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAuthError(null);

    if (!passcode.trim()) {
      setAuthError('Enter your organizer passcode.');
      return;
    }

    setAuthSubmitting(true);
    try {
      const res = await fetch('/api/organizer/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Sign-in failed.');
        return;
      }

      setToken(data.token as string);
      setPasscode('');
    } catch {
      setAuthError('Unable to reach the server.');
    } finally {
      setAuthSubmitting(false);
    }
  }

  async function handleDownloadCsv() {
    if (!token) return;
    setDownloadingCsv(true);
    setRosterError(null);
    try {
      const res = await fetch('/api/organizer/registrations.csv', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!res.ok) {
        setRosterError('Could not download CSV export.');
        return;
      }
      const csvText = await res.text();
      const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'northgate-hack-registrations.csv';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);
    } catch {
      setRosterError('Could not download CSV export.');
    } finally {
      setDownloadingCsv(false);
    }
  }

  function handleSignOut() {
    setToken(null);
    setRegistrations([]);
    setPasscode('');
    setAuthError(null);
  }

  return (
    <section className="min-h-[calc(100vh-4rem)] bg-[#0A0B0E] py-12 sm:py-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-6">
          <div>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-[36px] items-center gap-2 text-xs font-medium text-[#A1A7B3] hover:text-[#F4F5F7] transition-colors"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to Landing Page</span>
            </button>
            <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-[#F4F5F7] sm:text-3xl">
              Organizer Roster & Registered Teams
            </h1>
          </div>

          {token && (
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleDownloadCsv}
                disabled={downloadingCsv}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#F59E0B] px-4 py-2 text-xs font-semibold text-[#0A0B0E] hover:bg-[#FBBF24] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>{downloadingCsv ? 'Exporting...' : 'Download CSV'}</span>
              </button>
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-white/15 bg-[#111318] px-4 py-2 text-xs font-medium text-[#D1D5DB] hover:bg-white/5 whitespace-nowrap shrink-0"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            </div>
          )}
        </div>

        {!token ? (
          <div className="mx-auto mt-12 max-w-md rounded-xl border border-white/10 bg-[#111318] p-6 sm:p-8">
            <div className="flex items-center gap-3">
              <Lock className="h-5 w-5 text-[#F59E0B]" aria-hidden="true" />
              <h2 className="font-display text-xl font-semibold text-[#F4F5F7]">
                {authMode === 'unclaimed' ? 'First-time organizer setup' : 'Organizer sign in'}
              </h2>
            </div>

            {authMode === 'loading' ? (
              <p className="mt-4 text-sm text-[#9CA3AF]">Checking organizer access status...</p>
            ) : authMode === 'unclaimed' ? (
              <form onSubmit={handleSetupSubmit} noValidate className="mt-5 space-y-4">
                <p className="text-sm leading-relaxed text-[#A1A7B3]">
                  No organizer passcode has been set yet. Create a passcode below to claim
                  organizer access and view all registered teams.
                </p>

                <div>
                  <label
                    htmlFor="org-setup-pass"
                    className="block text-sm font-medium text-[#E5E7EB]"
                  >
                    Create Organizer Passcode
                  </label>
                  <input
                    id="org-setup-pass"
                    type="password"
                    autoComplete="new-password"
                    placeholder="Choose a strong passcode"
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    className="mt-2 block min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0A0B0E] px-3.5 py-2.5 text-sm text-[#F4F5F7] placeholder:text-[#6B7280] focus:border-[#F59E0B] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="org-setup-confirm"
                    className="block text-sm font-medium text-[#E5E7EB]"
                  >
                    Confirm Passcode
                  </label>
                  <input
                    id="org-setup-confirm"
                    type="password"
                    autoComplete="new-password"
                    placeholder="Re-enter your passcode"
                    value={confirmPasscode}
                    onChange={(e) => setConfirmPasscode(e.target.value)}
                    className="mt-2 block min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0A0B0E] px-3.5 py-2.5 text-sm text-[#F4F5F7] placeholder:text-[#6B7280] focus:border-[#F59E0B] focus:outline-none"
                  />
                </div>

                {authError && (
                  <p className="flex items-center gap-2 text-xs text-[#FCA5A5]">
                    <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{authError}</span>
                  </p>
                )}

                <button
                  type="submit"
                  disabled={authSubmitting}
                  className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg bg-[#F59E0B] px-5 py-2.5 text-sm font-semibold text-[#0A0B0E] hover:bg-[#FBBF24] disabled:opacity-60"
                >
                  {authSubmitting ? 'Saving Passcode...' : 'Set Passcode & Open Roster'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleLoginSubmit} noValidate className="mt-5 space-y-4">
                <p className="text-sm leading-relaxed text-[#A1A7B3]">
                  {authMode === 'env'
                    ? 'Enter the ORGANIZER_PASSCODE configured in your project secrets to open the roster.'
                    : 'Enter the organizer passcode created during first-time setup to view registered teams and export CSV.'}
                </p>

                <div>
                  <label
                    htmlFor="org-login-pass"
                    className="block text-sm font-medium text-[#E5E7EB]"
                  >
                    Organizer Passcode
                  </label>
                  <input
                    id="org-login-pass"
                    type="password"
                    autoComplete="current-password"
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    className="mt-2 block min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0A0B0E] px-3.5 py-2.5 text-sm text-[#F4F5F7] focus:border-[#F59E0B] focus:outline-none"
                  />
                </div>

                {authError && (
                  <p className="flex items-center gap-2 text-xs text-[#FCA5A5]">
                    <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{authError}</span>
                  </p>
                )}

                <button
                  type="submit"
                  disabled={authSubmitting}
                  className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg bg-[#F59E0B] px-5 py-2.5 text-sm font-semibold text-[#0A0B0E] hover:bg-[#FBBF24] disabled:opacity-60"
                >
                  {authSubmitting ? 'Verifying...' : 'Sign In as Organizer'}
                </button>
              </form>
            )}
          </div>
        ) : (
          <div className="mt-8 space-y-6">
            {/* Summary Strip */}
            {stats && (
              <div className="grid grid-cols-1 divide-y divide-white/10 rounded-xl border border-white/10 bg-[#111318] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                <div className="p-5">
                  <p className="text-xs text-[#8E95A3]">Submitted Builders</p>
                  <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#F4F5F7]">
                    {stats.registeredCount}
                  </p>
                </div>
                <div className="p-5">
                  <p className="text-xs text-[#8E95A3]">Named Teams Formed</p>
                  <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#FBBF24]">
                    {namedTeamCount}
                  </p>
                </div>
                <div className="p-5">
                  <p className="text-xs text-[#8E95A3]">Remaining Capacity</p>
                  <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#F4F5F7]">
                    {stats.remainingSeats} / {stats.capacity}
                  </p>
                </div>
              </div>
            )}

            {/* View Switcher & Filters */}
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div
                role="tablist"
                aria-label="Roster display mode"
                className="inline-flex rounded-lg border border-white/10 bg-[#111318] p-1 self-start"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={rosterView === 'teams'}
                  onClick={() => setRosterView('teams')}
                  className={`min-h-[38px] rounded-md px-4 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    rosterView === 'teams'
                      ? 'bg-[#F59E0B] font-semibold text-[#0A0B0E]'
                      : 'text-[#A1A7B3] hover:text-[#F4F5F7]'
                  }`}
                >
                  Registered Teams
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={rosterView === 'submissions'}
                  onClick={() => setRosterView('submissions')}
                  className={`min-h-[38px] rounded-md px-4 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    rosterView === 'submissions'
                      ? 'bg-[#F59E0B] font-semibold text-[#0A0B0E]'
                      : 'text-[#A1A7B3] hover:text-[#F4F5F7]'
                  }`}
                >
                  All Submissions
                </button>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="relative flex-1 sm:w-72">
                  <Search
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    aria-label="Search registrations"
                    placeholder="Search team, name, email, pass ID..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="block min-h-[42px] w-full rounded-lg border border-white/15 bg-[#111318] pl-10 pr-3.5 py-2 text-sm text-[#F4F5F7] placeholder:text-[#6B7280] focus:border-[#F59E0B] focus:outline-none"
                  />
                </div>

                <div className="flex items-center gap-3">
                  <select
                    aria-label="Filter by track"
                    value={trackFilter}
                    onChange={(e) => setTrackFilter(e.target.value)}
                    className="min-h-[42px] rounded-lg border border-white/15 bg-[#111318] px-3 py-2 text-sm text-[#F4F5F7] focus:border-[#F59E0B] focus:outline-none"
                  >
                    <option value="All">All Tracks</option>
                    {CHALLENGE_TRACKS.map((track) => (
                      <option key={track.id} value={track.title}>
                        {track.title}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => fetchRoster(token, searchQuery, trackFilter)}
                    disabled={loadingRoster}
                    aria-label="Refresh registrations"
                    className="inline-flex min-h-[42px] items-center justify-center rounded-lg border border-white/15 bg-[#111318] px-3 text-sm text-[#D1D5DB] hover:bg-white/5 disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`h-4 w-4 ${loadingRoster ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                  </button>
                </div>
              </div>
            </div>

            {rosterError && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-lg border border-[#F87171]/40 bg-[#450A0A]/40 p-4 text-xs text-[#FCA5A5]"
              >
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{rosterError}</span>
              </div>
            )}

            {loadingRoster && registrations.length === 0 ? (
              <div className="rounded-xl border border-white/10 bg-[#111318] p-10 text-center text-sm text-[#9CA3AF]">
                Loading submitted registrations...
              </div>
            ) : registrations.length === 0 ? (
              <div className="rounded-xl border border-white/10 bg-[#111318] p-10 text-center">
                <p className="text-sm text-[#A1A7B3]">
                  {searchQuery || trackFilter !== 'All'
                    ? 'No submitted registrations match your current filter.'
                    : 'No teams or builders have registered yet. Submit the registration form on the landing page to see entries appear here.'}
                </p>
                {(searchQuery || trackFilter !== 'All') && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setTrackFilter('All');
                    }}
                    className="mt-4 inline-flex min-h-[40px] items-center rounded-lg border border-white/15 px-4 py-2 text-xs font-medium text-[#F4F5F7] hover:bg-white/5"
                  >
                    Clear Filters
                  </button>
                )}
              </div>
            ) : rosterView === 'teams' ? (
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                {teamGroups.map((group) => (
                  <article
                    key={group.key}
                    className="rounded-xl border border-white/10 bg-[#111318] p-6"
                  >
                    <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
                      <div>
                        <p className="text-xs text-[#9CA3AF]">
                          {group.kind === 'team'
                            ? 'Registered Team'
                            : group.kind === 'matching'
                              ? 'Unassigned Pool'
                              : 'Individual Entries'}
                        </p>
                        <h3 className="mt-1 font-display text-lg font-semibold text-[#F4F5F7]">
                          {group.name}
                        </h3>
                      </div>
                      <span className="inline-flex items-center gap-1.5 font-mono text-xs tabular-nums text-[#FBBF24]">
                        <Users className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {group.members.length}{' '}
                          {group.members.length === 1 ? 'builder' : 'builders'}
                        </span>
                      </span>
                    </div>

                    <ul className="divide-y divide-white/10">
                      {group.members.map((member) => (
                        <li
                          key={member.passId}
                          className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center"
                        >
                          <div>
                            <p className="text-sm font-medium text-[#F4F5F7]">{member.fullName}</p>
                            <p className="text-xs text-[#9CA3AF]">
                              {member.email} · {member.university}
                            </p>
                          </div>
                          <div className="sm:text-right">
                            <p className="font-mono text-xs tabular-nums text-[#FBBF24]">
                              {member.passId}
                            </p>
                            <p className="text-xs text-[#8E95A3]">{member.preferredTrack}</p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </article>
                ))}
              </div>
            ) : (
              <div className="overflow-hidden rounded-xl border border-white/10 bg-[#111318]">
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-white/10 bg-[#0D0F14] text-xs font-medium text-[#9CA3AF]">
                        <th className="px-4 py-3 whitespace-nowrap">Pass ID</th>
                        <th className="px-4 py-3 whitespace-nowrap">Builder</th>
                        <th className="px-4 py-3 whitespace-nowrap">University</th>
                        <th className="px-4 py-3 whitespace-nowrap">Track & Role</th>
                        <th className="px-4 py-3 whitespace-nowrap">Team</th>
                        <th className="px-4 py-3 whitespace-nowrap">Shirt & Notes</th>
                        <th className="px-4 py-3 whitespace-nowrap text-right">Submitted</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10">
                      {registrations.map((row) => (
                        <tr key={row.passId} className="align-top hover:bg-white/[0.02]">
                          <td className="px-4 py-4 font-mono text-xs font-medium tabular-nums text-[#FBBF24] whitespace-nowrap">
                            {row.passId}
                          </td>
                          <td className="px-4 py-4">
                            <div className="font-medium text-[#F4F5F7]">{row.fullName}</div>
                            <div className="mt-0.5 text-xs text-[#9CA3AF]">{row.email}</div>
                          </td>
                          <td className="px-4 py-4">
                            <div className="text-[#E5E7EB]">{row.university}</div>
                            <div className="mt-0.5 font-mono text-xs tabular-nums text-[#8E95A3]">
                              Class of {row.graduationYear}
                            </div>
                          </td>
                          <td className="px-4 py-4">
                            <div className="text-[#E5E7EB]">{row.preferredTrack}</div>
                            <div className="mt-0.5 text-xs text-[#8E95A3]">{row.discipline}</div>
                          </td>
                          <td className="px-4 py-4 text-xs text-[#D1D5DB]">
                            {row.teamMode === 'solo' && 'Solo Builder'}
                            {row.teamMode === 'matching' && 'Needs Match'}
                            {row.teamMode === 'existing' && (row.teamName || 'Existing Team')}
                          </td>
                          <td className="px-4 py-4 text-xs text-[#9CA3AF]">
                            <span className="font-mono tabular-nums text-[#E5E7EB]">
                              {row.tshirtSize}
                            </span>
                            {row.dietaryNotes && (
                              <div className="mt-0.5 max-w-[200px] text-[#9CA3AF]">
                                {row.dietaryNotes}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-4 text-right font-mono text-xs tabular-nums text-[#8E95A3] whitespace-nowrap">
                            {new Date(row.submittedAt).toLocaleString([], {
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
