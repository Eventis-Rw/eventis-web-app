// Timing rules shared with the Eventis mobile presentation.
export type EventTiming = {
  kind: "live" | "today" | "upcoming" | "ended";
  label: string;
};
export function getEventTiming(
  event: {
    date: string;
    time: string;
    endTime?: string | null;
    endDate?: string | null;
  },
  now = new Date(),
): EventTiming {
  const start = parseEventDate(event.date, event.time);
  if (!start) return { kind: "upcoming", label: "Date to be confirmed" };

  const endDate = event.endDate || event.date;
  const suppliedEnd = event.endTime
    ? parseEventDate(endDate, event.endTime)
    : event.endDate
      ? parseEventDate(endDate, "00:00")
      : null;
  // Organizers can't enter an end time today, so an event with none stays visible
  // for the rest of its start day instead of vanishing a few hours after it begins.
  const end = suppliedEnd ?? endOfDay(start);
  if (event.endDate && !event.endTime && suppliedEnd)
    end.setDate(end.getDate() + 1);
  if (suppliedEnd && endDate === event.date && end < start)
    end.setDate(end.getDate() + 1);

  if (now >= start && now < end) {
    return { kind: "live", label: "Happening now" };
  }

  if (now >= end) {
    return { kind: "ended", label: `Ended · ${formatShortDate(start)}` };
  }

  if (isSameDay(now, start)) {
    return { kind: "today", label: `Today · ${event.time}` };
  }

  return { kind: "upcoming", label: `Upcoming · ${formatShortDate(start)}` };
}

function parseEventDate(date: string, time: string) {
  const value = new Date(`${date}T${normaliseTime(time)}:00`);
  return Number.isNaN(value.getTime()) ? null : value;
}

function normaliseTime(time: string) {
  const match = time.match(/^(\d{1,2}):(\d{2})/);
  if (!match) return "00:00";
  return `${match[1].padStart(2, "0")}:${match[2]}`;
}

function endOfDay(date: Date) {
  const end = new Date(date);
  end.setHours(23, 59, 59, 999);
  return end;
}

function isSameDay(first: Date, second: Date) {
  return (
    first.getFullYear() === second.getFullYear() &&
    first.getMonth() === second.getMonth() &&
    first.getDate() === second.getDate()
  );
}

function formatShortDate(date: Date) {
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}
