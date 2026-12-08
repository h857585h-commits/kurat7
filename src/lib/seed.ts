export function dateKey(date = new Date()) { 
  return new Date(date.getTime() + 3 * 3600000).toISOString().slice(0, 10); 
}
export function shiftDate(days: number) { 
  const d = new Date(); 
  d.setDate(d.getDate() + days); 
  return dateKey(d); 
}
export function seedEnabled() { return false; }

// Imports are performed explicitly, never during page loads.
export async function ensureSeeded() {}
