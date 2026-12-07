import { useEffect, useState } from 'react';
import { FaqAndFooter } from './components/FaqAndFooter';
import { HeroBanner, type EventStats } from './components/HeroBanner';
import { Navbar } from './components/Navbar';
import { OrganizerPortal } from './components/OrganizerPortal';
import { RegistrationSection } from './components/RegistrationSection';
import { ScheduleSection } from './components/ScheduleSection';
import { TracksSection } from './components/TracksSection';

function isOrganizerPath(): boolean {
  const path = window.location.pathname.toLowerCase();
  const hash = window.location.hash.toLowerCase();
  return (
    path === '/admin' ||
    path === '/roster' ||
    path === '/organizer' ||
    hash === '#organizer' ||
    hash === '#admin'
  );
}

export default function App() {
  const [eventStats, setEventStats] = useState<EventStats | null>(null);
  const [showOrganizerPortal, setShowOrganizerPortal] = useState<boolean>(() => isOrganizerPath());

  useEffect(() => {
    let cancelled = false;
    fetch('/api/event')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.stats) {
          setEventStats(data.stats as EventStats);
        }
      })
      .catch(() => {
        // Keep static capacity display if initial background fetch fails
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    function handlePopState() {
      setShowOrganizerPortal(isOrganizerPath());
    }
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  function handleOpenOrganizer() {
    if (!isOrganizerPath()) {
      window.history.pushState(null, '', '/admin');
    }
    setShowOrganizerPortal(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleNavigateHome(sectionHash?: string) {
    if (window.location.pathname !== '/') {
      window.history.pushState(null, '', '/' + (sectionHash || ''));
    }
    setShowOrganizerPortal(false);

    if (sectionHash) {
      requestAnimationFrame(() => {
        const targetId = sectionHash.replace('#', '');
        const el = document.getElementById(targetId);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth' });
        } else {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  return (
    <div className="min-h-screen bg-[#0A0B0E] text-[#F4F5F7]">
      <Navbar
        isOrganizerOpen={showOrganizerPortal}
        onOpenOrganizer={handleOpenOrganizer}
        onNavigateHome={handleNavigateHome}
      />
      <main>
        {showOrganizerPortal ? (
          <OrganizerPortal
            onClose={() => handleNavigateHome()}
            onStatsUpdated={setEventStats}
          />
        ) : (
          <>
            <HeroBanner stats={eventStats} />
            <TracksSection />
            <ScheduleSection />
            <RegistrationSection onStatsUpdated={setEventStats} />
            <FaqAndFooter onOpenOrganizer={handleOpenOrganizer} />
          </>
        )}
      </main>
    </div>
  );
}
