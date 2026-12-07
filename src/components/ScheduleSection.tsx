import { CalendarPlus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { SCHEDULE_DAYS, type ScheduleCategory, type ScheduleDay } from '../data/hackathonData';

const CATEGORIES: ScheduleCategory[] = ['All', 'Milestones', 'Workshops', 'Meals & Social'];

function formatIcsTimestamp(isoDate: string, hhmm: string): string {
  const dateCompact = isoDate.replaceAll('-', '');
  const [hours, minutes] = hhmm.split(':');
  return `${dateCompact}T${hours}${minutes}00`;
}

function downloadDayCalendar(day: ScheduleDay) {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Northgate Hack 2026//Schedule//EN',
  ];

  day.items.forEach((item) => {
    const start = formatIcsTimestamp(day.isoDate, item.time);
    const end = formatIcsTimestamp(day.isoDate, item.endTime);
    lines.push(
      'BEGIN:VEVENT',
      `UID:${item.id}@northgatehack.edu`,
      `DTSTART:${start}`,
      `DTEND:${end}`,
      `SUMMARY:${item.title} — Northgate Hack`,
      `LOCATION:${item.location}`,
      `DESCRIPTION:${item.description}`,
      'END:VEVENT',
    );
  });

  lines.push('END:VCALENDAR');
  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `northgate-hack-${day.id}.ics`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function ScheduleSection() {
  const [selectedDayId, setSelectedDayId] = useState<ScheduleDay['id']>('day1');
  const [selectedCategory, setSelectedCategory] = useState<ScheduleCategory>('All');

  const activeDay = useMemo(
    () => SCHEDULE_DAYS.find((day) => day.id === selectedDayId) ?? SCHEDULE_DAYS[0],
    [selectedDayId],
  );

  const visibleItems = useMemo(() => {
    if (selectedCategory === 'All') {
      return activeDay.items;
    }
    return activeDay.items.filter((item) => item.category === selectedCategory);
  }, [activeDay, selectedCategory]);

  return (
    <section
      id="schedule"
      className="border-b border-white/10 bg-[#0D0F14] py-16 sm:py-20 lg:py-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#F4F5F7] sm:text-3xl text-balance">
              Weekend schedule & build milestones
            </h2>
            <p className="mt-3 text-base leading-relaxed text-[#A1A7B3]">
              {activeDay.summary}
            </p>
          </div>

          <button
            type="button"
            onClick={() => downloadDayCalendar(activeDay)}
            className="inline-flex min-h-[40px] items-center justify-center gap-2 self-start rounded-lg border border-white/15 bg-[#14171F] px-4 py-2 text-xs font-medium text-[#E5E7EB] hover:border-white/30 hover:bg-[#1B1F2A] transition-colors duration-150 whitespace-nowrap shrink-0 lg:self-auto"
          >
            <CalendarPlus className="h-4 w-4 text-[#F59E0B]" aria-hidden="true" />
            <span>Export {activeDay.label} (.ics)</span>
          </button>
        </div>

        {/* Interactive Day & Category Controls */}
        <div className="mt-8 flex flex-col gap-4 border-b border-white/10 pb-6 md:flex-row md:items-center md:justify-between">
          <div
            role="tablist"
            aria-label="Event days"
            className="inline-flex flex-wrap gap-1 rounded-lg border border-white/10 bg-[#111318] p-1"
          >
            {SCHEDULE_DAYS.map((day) => {
              const isSelected = day.id === activeDay.id;
              return (
                <button
                  key={day.id}
                  role="tab"
                  type="button"
                  aria-selected={isSelected}
                  onClick={() => setSelectedDayId(day.id)}
                  className={`min-h-[40px] rounded-md px-4 py-2 text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 ${
                    isSelected
                      ? 'bg-[#F59E0B] text-[#0A0B0E] font-semibold'
                      : 'text-[#A1A7B3] hover:text-[#F4F5F7] hover:bg-white/5'
                  }`}
                >
                  {day.label} · {day.dateLabel}
                </button>
              );
            })}
          </div>

          <div
            role="group"
            aria-label="Filter schedule by category"
            className="inline-flex flex-wrap gap-1 rounded-lg border border-white/10 bg-[#111318] p-1"
          >
            {CATEGORIES.map((category) => {
              const isSelected = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setSelectedCategory(category)}
                  className={`min-h-[36px] rounded-md px-3 py-1.5 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 ${
                    isSelected
                      ? 'bg-white/12 text-[#F4F5F7]'
                      : 'text-[#8E95A3] hover:text-[#D1D5DB]'
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>
        </div>

        {/* Chronological Schedule Rows */}
        {visibleItems.length > 0 ? (
          <div className="divide-y divide-white/10">
            {visibleItems.map((item) => (
              <div
                key={item.id}
                className="grid grid-cols-1 gap-3 py-5 sm:grid-cols-12 sm:items-baseline sm:gap-6"
              >
                <div className="sm:col-span-3 lg:col-span-2">
                  <span className="font-mono text-sm font-medium tabular-nums text-[#FBBF24]">
                    {item.time} – {item.endTime}
                  </span>
                </div>

                <div className="sm:col-span-6 lg:col-span-7">
                  <h3 className="text-base font-semibold text-[#F4F5F7]">{item.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-[#9CA3AF]">
                    {item.description}
                  </p>
                </div>

                <div className="sm:col-span-3 sm:text-right">
                  <p className="text-xs font-medium text-[#D1D5DB]">{item.location}</p>
                  <p className="mt-0.5 text-xs text-[#8E95A3]">{item.category}</p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="py-12 text-center">
            <p className="text-sm text-[#A1A7B3]">
              No {selectedCategory.toLowerCase()} sessions scheduled on {activeDay.dateLabel}.
            </p>
            <button
              type="button"
              onClick={() => setSelectedCategory('All')}
              className="mt-4 inline-flex min-h-[40px] items-center rounded-lg border border-white/15 px-4 py-2 text-xs font-medium text-[#F4F5F7] hover:bg-white/5"
            >
              Show All Sessions
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
