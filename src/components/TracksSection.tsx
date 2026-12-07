import { Cpu, Terminal } from 'lucide-react';
import { useState } from 'react';
import { CHALLENGE_TRACKS, type ChallengeTrack } from '../data/hackathonData';

function TrackCard({ track }: { track: ChallengeTrack }) {
  const [imgError, setImgError] = useState(false);

  if (track.featured && track.image) {
    return (
      <article className="lg:col-span-2 overflow-hidden rounded-xl border border-white/10 bg-[#111318]">
        <div className="grid h-full grid-cols-1 items-stretch md:grid-cols-12">
          <div className="flex flex-col justify-between p-6 sm:p-8 md:col-span-7">
            <div>
              <p className="text-xs font-medium text-[#9CA3AF]">
                {track.sponsorLine}
              </p>
              <h3 className="mt-3 font-display text-xl font-semibold tracking-tight text-[#F4F5F7] sm:text-2xl">
                {track.number}. {track.title}
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-[#A1A7B3] sm:text-base">
                {track.description}
              </p>
            </div>

            <ul className="mt-6 space-y-2 border-t border-white/10 pt-5 text-sm text-[#D1D5DB]">
              {track.deliverables.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-[#F59E0B]" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="relative aspect-4/3 bg-[#171A21] md:col-span-5 md:aspect-auto">
            {!imgError ? (
              <img
                src={track.image}
                alt={track.imageAlt || track.title}
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full min-h-[220px] flex-col items-center justify-center bg-gradient-to-br from-[#171A21] to-[#0D0F14] p-6 text-center">
                {track.id === 'robotics' ? (
                  <Cpu className="h-8 w-8 text-[#F59E0B]" aria-hidden="true" />
                ) : (
                  <Terminal className="h-8 w-8 text-[#F59E0B]" aria-hidden="true" />
                )}
                <span className="mt-3 text-sm font-medium text-[#D1D5DB]">{track.title}</span>
              </div>
            )}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#111318]/60 via-transparent to-transparent md:bg-gradient-to-r md:from-[#111318]/50 md:via-transparent md:to-transparent"
            />
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#111318] p-6 sm:p-8 lg:col-span-1">
      <div>
        <p className="text-xs font-medium text-[#9CA3AF]">{track.sponsorLine}</p>
        <h3 className="mt-3 font-display text-xl font-semibold tracking-tight text-[#F4F5F7]">
          {track.number}. {track.title}
        </h3>
        <p className="mt-3 text-sm leading-relaxed text-[#A1A7B3]">{track.description}</p>
      </div>

      <ul className="mt-6 space-y-2 border-t border-white/10 pt-5 text-sm text-[#D1D5DB]">
        {track.deliverables.map((item) => (
          <li key={item} className="flex items-start gap-2.5">
            <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-[#F59E0B]" aria-hidden="true" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </article>
  );
}

export function TracksSection() {
  return (
    <section id="tracks" className="border-b border-white/10 bg-[#0A0B0E] py-16 sm:py-20 lg:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#F4F5F7] sm:text-3xl text-balance">
              Four engineering tracks built around real constraints
            </h2>
            <p className="mt-3 text-base leading-relaxed text-[#A1A7B3]">
              Every project is judged on working execution, technical rigor, and clarity of its live
              Sunday morning demonstration.
            </p>
          </div>
          <p className="font-mono text-sm tabular-nums text-[#FBBF24] whitespace-nowrap shrink-0">
            $24,000 Total Awards
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-3">
          {CHALLENGE_TRACKS.map((track) => (
            <TrackCard key={track.id} track={track} />
          ))}
        </div>
      </div>
    </section>
  );
}
