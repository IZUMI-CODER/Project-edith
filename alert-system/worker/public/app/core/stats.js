// Works the numbers out from past alerts. Tests don't count, and an alert to three maids is
// one alert, though each of them is judged on it.
const DAY = 86_400_000;

const middle = (sorted) => (sorted.length ? sorted[Math.floor((sorted.length - 1) / 2)] : null);
const midnight = (at) => new Date(at).setHours(0, 0, 0, 0);

// rows: one for each phone an alert went to. phone: only that one, or null for all.
export function readStats(rows, phone, now) {
  const mine = rows.filter((r) => !phone || r.phone === phone);
  const alerts = [...new Map(mine.map((r) => [r.alert, r])).values()];
  const today = midnight(now);
  // Counting days by date, not by 24 hours, so a clock change doesn't lose one.
  const daysAgo = (at) => Math.round((today - midnight(at)) / DAY);
  const days = Array.from({ length: 14 }, (_, i) => ({ at: new Date(today).setDate(new Date(today).getDate() - 13 + i), n: 0 }));
  const hours = Array(24).fill(0);
  const said = new Map();
  for (const a of alerts) {
    const ago = daysAgo(a.at);
    if (ago >= 0 && ago < 14) days[13 - ago].n++;
    hours[new Date(a.at).getHours()]++;
    if (a.message) said.set(a.message, (said.get(a.message) || 0) + 1);
  }
  // The old app can't say it was answered, and a cancelled alert was never a fair chance.
  const judged = mine.filter((r) => r.confirms && (r.answered || !r.stopped) && (r.answered || now - r.at > 10 * 60_000));
  const waits = judged.filter((r) => r.answered).map((r) => Math.max(0, r.answered - r.at)).sort((a, b) => a - b);
  const top = [...said].sort((a, b) => b[1] - a[1])[0];
  const most = Math.max(...hours);
  return {
    total: alerts.length,
    today: days[13].n,
    week: alerts.filter((a) => daysAgo(a.at) < 7).length,
    days, hours,
    busiest: most ? hours.indexOf(most) : null,
    usual: middle(waits), fastest: waits[0] ?? null, slowest: waits.at(-1) ?? null,
    answered: judged.length ? Math.round((waits.length / judged.length) * 100) : null,
    message: top ? { text: top[0], n: top[1] } : null,
  };
}
