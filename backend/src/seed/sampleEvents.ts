import { EventCategory, NewEvent } from "../domain/event";

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

interface SampleEvent extends Omit<NewEvent, "startsAt"> {
  daysFromToday: number;
  startHourUtc: number;
}

// The SEED- prefix marks these as demo data and makes their codes stable,
// which is what lets the seed run repeatedly without duplicates.
const SAMPLES: readonly SampleEvent[] = [
  sample("SEED-ROCK-01", "Rock Revival Night", "Grand Arena", "concert", 45, 500, 3, 19),
  sample("SEED-JAZZ-01", "Blue Note Jazz Evening", "Blue Note Club", "concert", 25, 120, 6, 20),
  sample("SEED-DERBY-01", "City Derby", "Grand Stadium", "sports", 30, 2000, 5, 16),
  sample("SEED-RUN-01", "Riverside Charity Run", "Riverside Park", "sports", 15, 1000, 21, 8),
  sample("SEED-PLAY-01", "Hamlet", "Old Theatre", "theatre", 40, 150, 8, 19),
  sample("SEED-MUSICAL-01", "The Lantern Maker", "Royal Playhouse", "theatre", 55, 200, 14, 18),
  sample("SEED-CLOUD-01", "Cloud and Code Summit", "Convention Centre", "conference", 149.99, 300, 10, 9),
  sample("SEED-AI-01", "Applied AI Workshop Day", "Innovation Hub", "conference", 89, 80, 17, 10),
];

function sample(
  code: string,
  name: string,
  venue: string,
  category: EventCategory,
  ticketPrice: number,
  seatsAvailable: number,
  daysFromToday: number,
  startHourUtc: number,
): SampleEvent {
  return { code, name, venue, category, ticketPrice, seatsAvailable, daysFromToday, startHourUtc };
}

function startOfUtcDay(instant: Date): number {
  return Math.floor(instant.getTime() / DAY_MS) * DAY_MS;
}

// Whole days from the start of today (UTC) keep every start time on a tidy
// hour, and daysFromToday >= 1 guarantees every event is upcoming.
export function buildSampleEvents(now: Date): NewEvent[] {
  return SAMPLES.map(({ daysFromToday, startHourUtc, ...event }) => ({
    ...event,
    startsAt: new Date(startOfUtcDay(now) + daysFromToday * DAY_MS + startHourUtc * HOUR_MS),
  }));
}