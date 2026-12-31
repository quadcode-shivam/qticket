/** Turns CSV rows into records to create. Each one goes through the same API or database function as the on-screen form. */
import { api, supabase } from './supabase';
import { must } from './ui';
import type { CsvRow, Job } from './import';

export const eventColumns = ['title', 'category', 'venue', 'city', 'starts_at', 'tier', 'price_inr', 'rows', 'seats_per_row'];
export const eventExample = [
  ['Winter Jazz Night', 'Music', 'City Hall', 'Indore', '2027-02-14 19:30', 'Gold', '900', '3', '12'],
  ['Winter Jazz Night', 'Music', 'City Hall', 'Indore', '2027-02-14 19:30', 'Silver', '500', '5', '12'],
];

/** Rows with the same organiser, title and start time are one event with several tiers. */
export function eventJobs(rows: CsvRow[], organisers?: { id: string; name: string }[]): Job[] {
  const groups = new Map<string, CsvRow[]>();
  for (const r of rows) {
    const key = [r.organiser, r.title, r.starts_at].join('|');
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  return [...groups.values()].map((tiers) => {
    const first = tiers[0];
    const starts = new Date(`${first.starts_at.replace(' ', 'T')}+05:30`); // the file uses Indian time
    if (Number.isNaN(starts.getTime())) throw new Error(`${first.title}: starts_at must look like 2027-02-14 19:30`);
    const org = organisers?.find((o) => o.name.toLowerCase() === first.organiser?.toLowerCase());
    if (organisers && !org) throw new Error(`No approved organiser called "${first.organiser}".`);
    return {
      name: first.title,
      run: () => must(supabase.rpc('create_event', { p: {
        organiser_id: org?.id, title: first.title, category: first.category || 'Music', venue: first.venue, city: first.city, starts_at: starts.toISOString(),
        tiers: tiers.map((t) => ({ name: t.tier, price_paise: Math.round(Number(t.price_inr) * 100), row_count: Number(t.rows), seats_per_row: Number(t.seats_per_row) })),
      } })),
    };
  });
}

export const postJobs = (rows: CsvRow[], url: string, body: (r: CsvRow) => object): Job[] =>
  rows.map((r) => ({ name: r.email, run: () => api(url, body(r)) }));
