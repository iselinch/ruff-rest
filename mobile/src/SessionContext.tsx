import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { endSession, startSession } from "./api";
import { useLive } from "./LiveContext";
import { sessionFromPi } from "./piSessions";
import { buildSegments, summarize } from "./segments";
import type { ActiveWindow, Segment, Session } from "./types";

interface Running {
  windows: ActiveWindow[];
  /** Null until the Pi has answered, and when the Pi is out of reach. */
  piId: number | null;
  /** The Pi has shown this session in its live updates. */
  seenOnPi: boolean;
}

interface SessionValue {
  status: "idle" | "running" | "paused";
  segments: Segment[];
  startedAt: number | null;
  /** The Pi says the dog has settled. */
  settled: boolean;
  /** Ended while the app was open. Null otherwise. */
  lastSession: Session | null;
  play: () => void;
  pause: () => void;
  stop: () => void;
}

const SessionContext = createContext<SessionValue | null>(null);

const isPaused = (running: Running) => running.windows.at(-1)?.end !== null;

export function SessionProvider({ children }: { children: ReactNode }) {
  const { readings, piSession } = useLive();
  const [running, setRunning] = useState<Running | null>(null);
  const [lastSession, setLastSession] = useState<Session | null>(null);
  /** Sessions stopped here. They may still show up as running on the Pi for a moment. */
  const [ended, setEnded] = useState<number[]>([]);
  const starting = useRef<Promise<number | null>>(Promise.resolve(null));
  const ending = useRef(new Set<number>());
  const failed = useRef(new Set<number>());

  const segments = useMemo(
    () => (running ? buildSegments(readings, running.windows) : []),
    [readings, running],
  );

  /** Ends it on the Pi. If that fails, it is tried again while the Pi still shows it as running. */
  const endOnPi = useCallback(async (id: number, onReport?: (session: Session) => void) => {
    if (ending.current.has(id)) return;
    ending.current.add(id);
    failed.current.delete(id);
    setEnded((ids) => (ids.includes(id) ? ids : [...ids, id]));
    try {
      const report = await endSession(id);
      if (report && onReport) onReport(sessionFromPi(report));
    } catch {
      failed.current.add(id);
    } finally {
      ending.current.delete(id);
    }
  }, []);

  const finish = useCallback((): Session | null => {
    if (!running) return null;
    const totals = summarize(segments);
    setRunning(null);
    if (totals.totalMs === 0) return null;
    const session: Session = {
      start: running.windows[0].start,
      end: Date.now(),
      segments,
      exactTimes: true,
      totals,
      settledAt: null,
      pattern: "usual",
      source: "live",
      tip: null,
    };
    setLastSession(session);
    return session;
  }, [running, segments]);

  const play = () => {
    const now = Date.now();
    if (running) {
      if (!isPaused(running)) return;
      setRunning({ ...running, windows: [...running.windows, { start: now, end: null }] });
      return;
    }
    setRunning({ windows: [{ start: now, end: null }], piId: null, seenOnPi: false });
    starting.current = startSession().then(
      (id) => {
        setRunning((r) => (r && r.piId === null ? { ...r, piId: id } : r));
        return id;
      },
      () => null,
    );
  };

  const pause = () => {
    if (!running || isPaused(running)) return;
    const windows = [...running.windows];
    windows[windows.length - 1] = { ...windows[windows.length - 1], end: Date.now() };
    setRunning({ ...running, windows });
  };

  const stop = () => {
    if (!running) return;
    const wasPaused = running.windows.length > 1 || isPaused(running);
    const session = finish();
    // The Pi kept counting during a pause, so its numbers and tip do not fit a paused session.
    const applyReport = (report: Session) => {
      if (!session || wasPaused) return;
      const { totals, settledAt, tip, newBests } = report;
      setLastSession((last) =>
        last === session ? { ...session, totals, settledAt, tip, newBests } : last,
      );
    };
    if (running.piId !== null) endOnPi(running.piId, applyReport);
    else
      starting.current.then((id) => {
        if (id !== null) endOnPi(id, applyReport);
      });
  };

  // Follow what the Pi says is running.
  const piId = piSession?.id ?? null;
  const piStartedAt = piSession?.startedAt ?? null;
  useEffect(() => {
    if (piSession === undefined) return;
    if (piId !== null && ended.includes(piId)) {
      // Stopped here, but the Pi does not know yet.
      if (failed.current.has(piId)) endOnPi(piId);
    } else if (running?.seenOnPi && piId !== running.piId) {
      // Ended on the other phone. The Pi is the outside system this effect follows.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      finish();
    } else if (piId !== null && piStartedAt !== null) {
      if (!running) {
        const windows = [{ start: piStartedAt, end: null }];
        setRunning({ windows, piId, seenOnPi: true });
      } else if (!running.seenOnPi) {
        setRunning({ ...running, piId, seenOnPi: true });
      }
    }
  }, [piSession, piId, piStartedAt, running, ended, endOnPi, finish]);

  const value: SessionValue = {
    status: !running ? "idle" : isPaused(running) ? "paused" : "running",
    segments,
    startedAt: running?.windows[0].start ?? null,
    settled: !!running && piSession?.id === running.piId && !!piSession?.settled,
    lastSession,
    play,
    pause,
    stop,
  };
  return <SessionContext value={value}>{children}</SessionContext>;
}

export function useSession(): SessionValue {
  const session = useContext(SessionContext);
  if (!session) throw new Error("useSession needs a SessionProvider above it");
  return session;
}
