import EventSource from "react-native-sse";

import { dateFromIso, isoFromDate } from "./format";
import { newestToday, pastFromPi, rangeFromPi, sessionFromPi, startOfDay } from "./piSessions";
import {
  sampleDog,
  sampleLastSession,
  sampleMilestones,
  sampleNotifications,
  sampleRange,
  sampleTip,
  sampleToday,
} from "./sampleData";
import type {
  AppNotification,
  Dog,
  DogInput,
  PastSession,
  PhotoInput,
  LongRange,
  Milestones,
  PastPage,
  PiProfile,
  PiSession,
  RangeHistory,
  Session,
  Snapshot,
  Tip,
} from "./types";

// The only file that knows the Pi's address. What the Pi cannot give yet comes from sampleData.ts;
// to make a part live, change its function here.

const BASE = (process.env.EXPO_PUBLIC_API_URL ?? "").trim().replace(/\/+$/, "");
const TIMEOUT_MS = 5000;
const RETRY_MS = 3000;
const STALL_MS = 10_000;
const IDLE_CHECK_MS = 30_000;

export const hasUrl = (): boolean => BASE !== "";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly body: { sessionId?: number; code?: string; field?: string },
  ) {
    super(`The Pi answered ${status}`);
  }
}

async function request<T>(
  path: string,
  method: "GET" | "POST" | "PUT" = "GET",
  body?: unknown,
  timeoutMs = TIMEOUT_MS,
): Promise<T> {
  if (!hasUrl()) throw new Error("EXPO_PUBLIC_API_URL is not set");
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), timeoutMs);
  try {
    const response = await fetch(`${BASE}${path}`, {
      method,
      signal: abort.signal,
      ...(body !== undefined && {
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }),
    });
    if (!response.ok) {
      throw new ApiError(response.status, await response.json().catch(() => ({})));
    }
    if (response.status === 204) return null as T;
    // Throws when it is not JSON, such as the web page of a tunnel that is down.
    return (await response.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

// ---------- live ----------

export interface LiveListener {
  onOpen: () => void;
  onClose: () => void;
  onSnapshot: (snapshot: Snapshot) => void;
}

/** Follows the Pi's live stream and reconnects on its own. Returns a function that stops it. */
export function subscribeLive(listener: LiveListener): () => void {
  if (!hasUrl()) return () => {};
  let online: boolean | null = null; // null until the Pi answers
  let lastEventAt = Date.now();
  let retry: ReturnType<typeof setTimeout> | undefined;
  let close = connect();

  function connect(): () => void {
    online = null;
    lastEventAt = Date.now();
    // The library only reconnects after a clean close, and never after a network error, so errors are
    // retried here. Its own retry is later than ours so that the two never overlap.
    const pollingInterval = RETRY_MS + 1000;
    const stream = new EventSource<"state">(`${BASE}/api/live`, { pollingInterval });
    stream.addEventListener("open", listener.onOpen);
    stream.addEventListener("error", () => {
      listener.onClose();
      retry ??= setTimeout(reconnect, RETRY_MS);
    });
    stream.addEventListener("state", (event) => {
      if (!event.data) return;
      try {
        const snapshot = JSON.parse(event.data) as Snapshot;
        online = snapshot.online;
        lastEventAt = Date.now();
        listener.onSnapshot(snapshot);
      } catch {
        // A cut-off message. The next one comes within a second.
      }
    });
    return () => {
      stream.removeAllEventListeners();
      stream.close();
    };
  }

  function reconnect() {
    clearTimeout(retry);
    retry = undefined;
    close();
    close = connect();
  }

  // A connection can die without an error when Wi-Fi drops. An online harness sends every second and the Pi
  // answers a new connection at once. An offline harness is silent, so that is only checked now and then.
  const watchdog = setInterval(() => {
    const limit = online === false ? IDLE_CHECK_MS : STALL_MS;
    if (Date.now() - lastEventAt < limit) return;
    if (online !== false) listener.onClose();
    reconnect();
  }, 1000);

  return () => {
    clearInterval(watchdog);
    clearTimeout(retry);
    close();
  };
}

// ---------- sessions ----------

/** Starts a session on the Pi and returns its id. One that already runs there is used as it is. */
export async function startSession(): Promise<number> {
  try {
    return (await request<PiSession>("/api/sessions/start", "POST")).id;
  } catch (error) {
    if (error instanceof ApiError && error.status === 409 && error.body.sessionId !== undefined) {
      return error.body.sessionId;
    }
    throw error;
  }
}

/** Ends a session on the Pi. Null when it had already ended there. */
export async function endSession(id: number): Promise<PiSession | null> {
  try {
    return await request<PiSession>(`/api/sessions/${id}/end`, "POST");
  } catch (error) {
    if (error instanceof ApiError && (error.status === 409 || error.status === 404)) return null;
    throw error;
  }
}

const withTimeline = async (s: PiSession): Promise<Session> =>
  sessionFromPi(await request<PiSession>(`/api/sessions/${s.id}`));

export async function getLastSession(now: number): Promise<Session> {
  try {
    const sessions = await request<PiSession[]>("/api/sessions");
    const last = sessions.find((s) => s.endedAt !== null);
    if (last) return await withTimeline(last);
  } catch {
    // The Pi is out of reach: show the sample.
  }
  return sampleLastSession(now);
}

export async function getToday(now: number): Promise<Session> {
  try {
    const last = newestToday(await request<PiSession[]>("/api/sessions"), now);
    if (last) return await withTimeline(last);
  } catch {
    // The Pi is out of reach: show the sample.
  }
  return sampleToday(now);
}

export async function getRange(range: LongRange, now: number): Promise<RangeHistory> {
  try {
    const history = rangeFromPi(await request<PiSession[]>("/api/sessions"), range, now);
    if (history) return history;
  } catch {
    // The Pi is out of reach: show the sample.
  }
  return sampleRange(range, now);
}

export const PAGE_SIZE = 10;

/**
 * Up to 10 ended sessions, newest first, that started before `before` (all when it is left out).
 * Null when the Pi cannot be reached. Asks for one more than it shows, to know if there are more.
 * An older Pi that ignores `limit` and `before` gives the same result, because they are applied here too.
 */
export async function getPastSessions(before?: number): Promise<PastPage | null> {
  const query = `?limit=${PAGE_SIZE + 1}${before === undefined ? "" : `&before=${before}`}`;
  try {
    const all = await request<PiSession[]>(`/api/sessions${query}`);
    const fitting = all.filter((s) => before === undefined || s.startedAt < before);
    const page = fitting.slice(0, PAGE_SIZE);
    return {
      sessions: pastFromPi(page),
      more: fitting.length > PAGE_SIZE,
      next: page.at(-1)?.startedAt ?? null,
    };
  } catch {
    return null;
  }
}

/** One session with its timeline. Null when the Pi cannot be reached or does not have it. */
export async function getSession(id: number): Promise<Session | null> {
  try {
    return sessionFromPi(await request<PiSession>(`/api/sessions/${id}`));
  } catch {
    return null;
  }
}

// ---------- the dog's profile ----------

const dogFromPi = (p: PiProfile): Dog => ({
  name: p.name,
  fullName: p.fullName || p.name,
  birthday: p.birthday ? dateFromIso(p.birthday) : "",
  breed: p.breed,
  motto: p.motto,
  // The time makes a new address after each change, so the phone does not show an old copy.
  photoUrl: p.photoUpdatedAt === null ? null : `${BASE}/api/profile/photo?v=${p.photoUpdatedAt}`,
  source: "live",
});

/** The profile saved on the Pi, or the sample before one is saved or when the Pi is out of reach. */
export async function getDog(): Promise<Dog> {
  try {
    return dogFromPi(await request<PiProfile>("/api/profile"));
  } catch {
    return sampleDog;
  }
}

/** Thrown by saveDog when the birthday is not a date, before anything is sent. */
export class InvalidBirthday extends Error {}

/** Saves the profile, and the new photo if one was picked, on the Pi. Returns the profile as stored there. */
export async function saveDog(input: DogInput, photo?: PhotoInput): Promise<Dog> {
  const typed = input.birthday.trim();
  const birthday = typed === "" ? null : isoFromDate(typed);
  if (birthday === null && typed !== "") throw new InvalidBirthday(typed);
  const saved = await request<PiProfile>("/api/profile", "PUT", { ...input, birthday });
  if (!photo) return dogFromPi(saved);
  await request<null>(
    "/api/profile/photo",
    "PUT",
    { type: photo.type, data: photo.base64 },
    30_000,
  );
  return dogFromPi(await request<PiProfile>("/api/profile"));
}

/** The sessions that ended today, newest first. Null when the Pi cannot be reached. */
export async function getTodaySessions(now: number): Promise<PastSession[] | null> {
  try {
    const all = await request<PiSession[]>("/api/sessions?limit=100");
    return pastFromPi(all.filter((s) => s.startedAt >= startOfDay(now)));
  } catch {
    return null;
  }
}

// ---------- personal bests ----------

/** The Pi's personal bests, or the sample when the Pi is out of reach. */
export async function getMilestones(): Promise<Milestones> {
  try {
    return { ...(await request<Omit<Milestones, "source">>("/api/milestones")), source: "live" };
  } catch {
    return sampleMilestones;
  }
}

// ---------- not on the Pi yet ----------

export const getTip = async (): Promise<Tip> => sampleTip;
export const getNotifications = async (): Promise<AppNotification[]> => sampleNotifications;
