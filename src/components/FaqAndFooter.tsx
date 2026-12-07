import { ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { FAQ_ITEMS } from '../data/hackathonData';

export function FaqAndFooter({ onOpenOrganizer }: { onOpenOrganizer?: () => void }) {
  const [openId, setOpenId] = useState<string | null>(FAQ_ITEMS[0].id);

  return (
    <>
      <section
        id="faq"
        className="border-b border-white/10 bg-[#0D0F14] py-16 sm:py-20 lg:py-24"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <h2 className="font-display text-2xl font-bold tracking-tight text-[#F4F5F7] sm:text-3xl text-balance">
                Frequently asked questions
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#A1A7B3] sm:text-base">
                Logistics, hardware loaner rules, and travel stipend details for visiting builders.
              </p>
            </div>

            <div className="divide-y divide-white/10 border-t border-b border-white/10 lg:col-span-8">
              {FAQ_ITEMS.map((item) => {
                const isOpen = openId === item.id;
                return (
                  <div key={item.id}>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenId(isOpen ? null : item.id)}
                      className="flex min-h-[56px] w-full items-center justify-between gap-4 py-4 text-left text-base font-medium text-[#F4F5F7] hover:text-[#FBBF24] transition-colors duration-150"
                    >
                      <span>{item.question}</span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-[#9CA3AF] transition-transform duration-150 ${
                          isOpen ? 'rotate-180 text-[#F59E0B]' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                    {isOpen && (
                      <p className="pb-5 pr-8 text-sm leading-relaxed text-[#A1A7B3]">
                        {item.answer}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <footer className="bg-[#0A0B0E] py-10">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-6 px-4 text-sm text-[#8E95A3] sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div>
            <p className="font-display text-base font-semibold text-[#F4F5F7]">Northgate Hack</p>
            <p className="mt-1 text-xs">
              Gates Engineering Hall · 410 Campus Loop · November 13–15, 2026
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs">
            <a href="#tracks" className="hover:text-[#F4F5F7] transition-colors">
              Tracks
            </a>
            <a href="#schedule" className="hover:text-[#F4F5F7] transition-colors">
              Schedule
            </a>
            <a href="#register" className="hover:text-[#F4F5F7] transition-colors">
              Register
            </a>
            {onOpenOrganizer && (
              <button
                type="button"
                onClick={onOpenOrganizer}
                className="text-left hover:text-[#F4F5F7] transition-colors"
              >
                Organizer Portal
              </button>
            )}
            <a
              href="mailto:hello@northgatehack.edu"
              className="hover:text-[#F4F5F7] transition-colors"
            >
              hello@northgatehack.edu
            </a>
          </div>
        </div>
      </footer>
    </>
  );
}
