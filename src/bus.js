// "Επόμενο λεωφορείο": next KTEL departures from the timetable rows (times are departures from the origin).

export function dayType(iso, holiday = false) {
  if (holiday) return "sunday";
  const wd = new Date(`${iso}T12:00:00Z`).getUTCDay();
  return wd === 0 ? "sunday" : wd === 6 ? "saturday" : "weekdays";
}

const mins = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

// rows: [{origin, destination, times: ["HH:MM"]}] already limited to today's day type.
export function nextDepartures(rows, hhmm, { origin, destination = "" }, limit = 8) {
  const now = mins(hhmm);
  const seen = new Set();
  return rows.filter((r) => r.origin === origin && (!destination || r.destination === destination))
    .flatMap((r) => r.times.filter((t) => mins(t) >= now).map((t) => ({ time: t, minutes: mins(t) - now, origin: r.origin, destination: r.destination })))
    .filter((d) => { const k = `${d.time}|${d.destination}`; if (seen.has(k)) return false; seen.add(k); return true; })
    .sort((a, b) => a.minutes - b.minutes || a.destination.localeCompare(b.destination, "el"))
    .slice(0, limit);
}
