/** Bangladesh has one zone and no summer time. The team plans in campus time, also from a computer set to another one. */
const OFFSET = "+06:00";
const AHEAD = 6 * 3600_000;

/** What an `<input type="datetime-local">` shows, "2027-01-01T10:00", for a moment. */
export const toCampus = (iso: string | number | Date) => new Date(new Date(iso).getTime() + AHEAD).toISOString().slice(0, 16);

/** The moment behind it, or null while the field is not filled in. */
export function fromCampus(local: string): string | null {
  const date = new Date(`${local}:00${OFFSET}`);
  return local && !Number.isNaN(date.getTime()) ? date.toISOString() : null;
}
