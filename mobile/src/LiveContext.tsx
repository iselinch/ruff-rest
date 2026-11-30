import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useState,
  type ReactNode,
} from "react";

import { hasUrl, subscribeLive } from "./api";
import { initialFeed, readingsInPhoneTime, reduceFeed } from "./liveFeed";
import { dotStatus, type Dot } from "./status";
import type { PiLiveSession, Reading } from "./types";

interface Live {
  now: number;
  dot: Dot;
  /** In phone time, oldest first. */
  readings: Reading[];
  /** The session running on the Pi, in phone time. Undefined before the first update. */
  piSession: PiLiveSession | null | undefined;
}

const LiveContext = createContext<Live | null>(null);

export function LiveProvider({ children }: { children: ReactNode }) {
  const [now, setNow] = useState(() => Date.now());
  const [feed, dispatch] = useReducer(reduceFeed, now, initialFeed);

  useEffect(
    () =>
      subscribeLive({
        onOpen: () => dispatch({ type: "open", at: Date.now() }),
        onClose: () => dispatch({ type: "close", at: Date.now() }),
        onSnapshot: (snapshot) => dispatch({ type: "snapshot", at: Date.now(), snapshot }),
      }),
    [],
  );

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const time = Math.max(now, feed.lastEventAt);
  const lastEventAgeMs = time - feed.lastEventAt;
  const dot = dotStatus({
    hasUrl: hasUrl(),
    streamOpen: feed.streamOpen,
    sinceChangeMs: time - feed.changedAt,
    lastEventAgeMs,
    snapshot: feed.snapshot,
  });

  const readings = useMemo(() => readingsInPhoneTime(feed), [feed]);
  const { snapshot, offset } = feed;
  const piSession = useMemo(() => {
    const session = snapshot?.session;
    return session ? { ...session, startedAt: session.startedAt + (offset ?? 0) } : session;
  }, [snapshot, offset]);
  return <LiveContext value={{ now: time, dot, readings, piSession }}>{children}</LiveContext>;
}

export function useLive(): Live {
  const live = useContext(LiveContext);
  if (!live) throw new Error("useLive needs a LiveProvider above it");
  return live;
}
