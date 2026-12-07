import { Menu, X } from 'lucide-react';
import { useState } from 'react';

const SECTION_LINKS = [
  { label: 'Tracks', href: '#tracks' },
  { label: 'Schedule', href: '#schedule' },
  { label: 'FAQ', href: '#faq' },
  { label: 'Register', href: '#register' },
];

export function Navbar({
  isOrganizerOpen,
  onOpenOrganizer,
  onNavigateHome,
}: {
  isOrganizerOpen: boolean;
  onOpenOrganizer: () => void;
  onNavigateHome: (sectionHash?: string) => void;
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  function handleSectionClick(e: React.MouseEvent<HTMLAnchorElement>, href: string) {
    if (isOrganizerOpen) {
      e.preventDefault();
      onNavigateHome(href);
    }
    setMobileMenuOpen(false);
  }

  function handleRosterClick(e: React.MouseEvent<HTMLAnchorElement>) {
    e.preventDefault();
    setMobileMenuOpen(false);
    onOpenOrganizer();
  }

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0A0B0E]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single text element wordmark */}
        <a
          href="#top"
          onClick={(e) => handleSectionClick(e, '#top')}
          className="font-display text-lg font-bold tracking-tight text-[#F4F5F7] whitespace-nowrap shrink-0"
        >
          Northgate Hack
        </a>

        {/* Zone 2: 5 single-line navigation links */}
        <nav aria-label="Primary" className="hidden md:flex items-center gap-7">
          {SECTION_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={(e) => handleSectionClick(e, item.href)}
              className="text-sm font-medium text-[#A1A7B3] hover:text-[#F4F5F7] underline-offset-4 hover:underline transition-colors duration-150 whitespace-nowrap shrink-0"
            >
              {item.label}
            </a>
          ))}
          <a
            href="/admin"
            onClick={handleRosterClick}
            aria-current={isOrganizerOpen ? 'page' : undefined}
            className={`text-sm font-medium underline-offset-4 hover:underline transition-colors duration-150 whitespace-nowrap shrink-0 ${
              isOrganizerOpen ? 'text-[#FBBF24] underline' : 'text-[#A1A7B3] hover:text-[#F4F5F7]'
            }`}
          >
            Roster
          </a>
        </nav>

        {/* Zone 3: 1 primary action (with mobile drawer trigger on small screens) */}
        <div className="flex items-center gap-3 shrink-0">
          <a
            href="#register"
            onClick={(e) => handleSectionClick(e, '#register')}
            className="inline-flex min-h-[40px] items-center justify-center rounded-lg bg-[#F59E0B] px-4 py-2 text-sm font-semibold text-[#0A0B0E] hover:bg-[#FBBF24] transition-colors duration-150 whitespace-nowrap shrink-0"
          >
            Apply Now
          </a>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 text-[#D1D5DB] hover:bg-white/5 md:hidden"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <nav
          aria-label="Mobile"
          className="border-t border-white/10 bg-[#0A0B0E] px-4 py-3 md:hidden"
        >
          <div className="flex flex-col gap-1">
            {SECTION_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={(e) => handleSectionClick(e, item.href)}
                className="flex min-h-[44px] items-center rounded-md px-3 text-sm font-medium text-[#D1D5DB] hover:bg-white/5 hover:text-[#F4F5F7]"
              >
                {item.label}
              </a>
            ))}
            <a
              href="/admin"
              onClick={handleRosterClick}
              className={`flex min-h-[44px] items-center rounded-md px-3 text-sm font-medium ${
                isOrganizerOpen
                  ? 'bg-white/5 text-[#FBBF24]'
                  : 'text-[#D1D5DB] hover:bg-white/5 hover:text-[#F4F5F7]'
              }`}
            >
              Roster
            </a>
          </div>
        </nav>
      )}
    </header>
  );
}
