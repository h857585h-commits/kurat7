/** Date helpers shared by app logic; seed data is intentionally kept out of runtime. */
export function dateKey(date = new Date()) {
  return new Date(date.getTime() + 3 * 3600000).toISOString().slice(0, 10);
}

export function shiftDate(days: number) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return dateKey(date);
}

/** Records are imported explicitly by administrators; never seed production on page load. */
export function seedEnabled() {
  return false;
}

export async function ensureSeeded() {
  // Deliberate no-op: official source data lives in scripts/manar-2026.json.
}
