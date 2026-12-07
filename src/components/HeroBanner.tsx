import { ArrowRight, Cpu } from 'lucide-react';
import { useState } from 'react';
import { KEY_METRICS } from '../data/hackathonData';

export interface EventStats {
  capacity: number;
  registeredCount: number;
  remainingSeats: number;
  trackCounts: Record<string, number>;
}

export function HeroBanner({ stats }: { stats?: EventStats | null }) {
  const [heroImageError, setHeroImageError] = useState(false);

  return (
    <section id="top" className="relative border-b border-white/10 bg-[#0A0B0E]">
      {/* Hero Visual & Headline Container */}
      <div className="relative overflow-hidden">
        <div className="mx-auto max-w-6xl px-4 pt-10 pb-12 sm:px-6 sm:pt-14 sm:pb-16 lg:px-8 lg:pt-16 lg:pb-20">
          <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12 lg:gap-10">
            {/* Left Copy Column */}
            <div className="flex flex-col justify-between lg:col-span-6">
              <div>
                <p className="text-sm font-medium text-[#D1D5DB]">
                  Northgate University
                  <span className="mx-2 text-[#6B7280]" aria-hidden="true">
                    ·
                  </span>
                  Nov 13–15, 2026
                  <span className="mx-2 text-[#6B7280]" aria-hidden="true">
                    ·
                  </span>
                  Gates Engineering Atrium
                </p>

                <h1 className="mt-5 font-display text-[clamp(2.4rem,4.4vw,3.75rem)] font-bold leading-[1.06] tracking-tight text-[#F4F5F7] text-balance">
                  Build working systems in 36 hours.
                </h1>

                <p className="mt-5 max-w-[54ch] text-base leading-relaxed text-[#A1A7B3] sm:text-lg">
                  450 student engineers, designers, and researchers gather at Northgate University
                  for a weekend of rapid hardware prototyping, applied software, and live
                  technical demos.
                </p>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-5">
                <a
                  href="#register"
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#F59E0B] px-6 py-3 text-sm font-semibold text-[#0A0B0E] hover:bg-[#FBBF24] transition-colors duration-150 whitespace-nowrap shrink-0"
                >
                  <span>Register Your Team</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </a>

                <a
                  href="#schedule"
                  className="inline-flex min-h-[44px] items-center text-sm font-medium text-[#D1D5DB] hover:text-[#F4F5F7] underline underline-offset-4 decoration-white/25 hover:decoration-[#F59E0B] transition-colors duration-150 whitespace-nowrap shrink-0"
                >
                  View Weekend Schedule
                </a>
              </div>
            </div>

            {/* Right Hero Banner Frame (16:9 focal media) */}
            <div className="lg:col-span-6">
              <div className="relative aspect-16/9 w-full overflow-hidden rounded-xl border border-white/10 bg-[#111318] lg:h-full lg:aspect-auto lg:min-h-[380px]">
                {!heroImageError ? (
                  <img
                    src="/src/assets/images/hackathon_hero_atrium_1796659370704.jpg"
                    alt="College engineering students collaborating around laptops, oscilloscopes, and an autonomous rover inside the darkened Gates Engineering Atrium."
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImageError(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full min-h-[260px] flex-col items-center justify-center bg-gradient-to-br from-[#161922] via-[#111318] to-[#0A0B0E] p-8 text-center">
                    <Cpu className="h-10 w-10 text-[#F59E0B]" aria-hidden="true" />
                    <p className="mt-4 font-display text-lg font-semibold text-[#F4F5F7]">
                      Gates Engineering Atrium
                    </p>
                    <p className="mt-1 text-sm text-[#9CA3AF]">
                      36-Hour Collegiate Hardware & Software Hackathon
                    </p>
                  </div>
                )}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0A0B0E]/85 via-[#0A0B0E]/20 to-transparent"
                />
                <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-4 px-5 py-4 text-xs text-[#E5E7EB]">
                  <span>Applications close November 6, 2026</span>
                  <span className="font-mono tabular-nums text-[#FBBF24]">
                    {stats ? `${stats.remainingSeats} Seats Open` : 'Free Admission'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Full-Width 4-Column Key Metrics Strip */}
      <div className="border-t border-white/10 bg-[#0D0F14]">
        <div className="mx-auto grid max-w-6xl grid-cols-1 divide-y divide-white/10 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
          {KEY_METRICS.map((metric, idx) => {
            const isSeatMetric = idx === 1 && stats;
            return (
              <div key={metric.label} className="px-4 py-6 sm:px-6 lg:px-8">
                <div className="font-mono text-2xl font-medium tracking-tight tabular-nums text-[#F4F5F7] sm:text-3xl">
                  {isSeatMetric ? `${stats.remainingSeats} / ${stats.capacity}` : metric.value}
                </div>
                <div className="mt-1.5 text-sm font-medium text-[#D1D5DB]">
                  {isSeatMetric ? 'Remaining workbench seats' : metric.label}
                </div>
                <div className="mt-0.5 text-xs text-[#8E95A3]">
                  {isSeatMetric
                    ? `${stats.registeredCount} builders confirmed so far`
                    : metric.detail}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
