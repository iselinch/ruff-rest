import EventSource from "react-native-sse";

import type * as Api from "@/api";

jest.mock("react-native-sse");

/** api.ts reads its address when it is loaded. */
function load(url: string): typeof Api {
  process.env.EXPO_PUBLIC_API_URL = url;
  let api: typeof Api | undefined;
  jest.isolateModules(() => {
    api = require("@/api");
  });
  return api!;
}

const answer = (body: unknown, status = 200) =>
  Promise.resolve({ ok: status < 400, status, json: async () => body } as Response);

const NOW = new Date(2026, 10, 30, 18, 0).getTime();
const PI = "https://pi.example";
const fetchMock = jest.fn();

beforeEach(() => {
  fetchMock.mockReset();
  global.fetch = fetchMock;
});

test("without an address everything is sample and nothing is fetched", async () => {
  const api = load("");
  expect(api.hasUrl()).toBe(false);
  expect((await api.getLastSession(NOW)).source).toBe("sample");
  expect((await api.getRange("4w", NOW)).source).toBe("sample");
  expect(fetchMock).not.toHaveBeenCalled();
});

test("the Pi out of reach gives the sample", async () => {
  fetchMock.mockRejectedValue(new Error("no contact"));
  expect((await load(PI).getToday(NOW)).source).toBe("sample");
});

test("a Pi with no ended sessions gives the sample", async () => {
  fetchMock.mockReturnValue(answer([]));
  expect((await load(PI).getLastSession(NOW)).source).toBe("sample");
});

test("a session on the Pi is live, with its timeline, and a trailing slash is fine", async () => {
  const session = {
    id: 3,
    startedAt: NOW - 600_000,
    endedAt: NOW - 480_000,
    durationSeconds: 120,
    settleSeconds: null,
    restlessSeconds: 30,
    longestCalmSeconds: 60,
    offlineSeconds: 0,
    tip: "same",
    tipReason: "Reason.",
  };
  const timeline = [{ minuteStart: NOW - 600_000, restlessSeconds: 30, dataSeconds: 60 }];
  fetchMock.mockImplementation((url: string) =>
    answer(url.endsWith("/3") ? { ...session, timeline } : [session]),
  );
  const last = await load(`${PI}/`).getLastSession(NOW);
  expect(last.source).toBe("live");
  expect(last.segments.map((s) => s.state)).toEqual(["restless", "resting"]);
  expect(fetchMock.mock.calls[0][0]).toBe(`${PI}/api/sessions`);
});

test("starting while one runs uses the running session", async () => {
  fetchMock.mockReturnValue(answer({ error: "already running", sessionId: 12 }, 409));
  expect(await load(PI).startSession()).toBe(12);
});

test("ending one that has already ended is not an error", async () => {
  fetchMock.mockReturnValue(answer({ error: "already ended" }, 409));
  expect(await load(PI).endSession(12)).toBeNull();
});

test("a Pi error while ending is an error, so the stop is tried again", async () => {
  fetchMock.mockReturnValue(answer({ error: "oops" }, 500));
  await expect(load(PI).endSession(12)).rejects.toThrow("500");
});

test("a web page instead of an answer (tunnel down) is no contact, not an empty answer", async () => {
  const page = {
    ok: true,
    status: 200,
    json: async () => JSON.parse("<html>"),
  } as unknown as Response;
  fetchMock.mockResolvedValue(page);
  const api = load(PI);
  await expect(api.startSession()).rejects.toThrow();
  await expect(api.endSession(12)).rejects.toThrow();
  expect((await api.getLastSession(NOW)).source).toBe("sample");
});

test.each([null, {}, "text", [null], [{ id: 1 }]])(
  "an unexpected answer (%j) never throws",
  async (body) => {
    fetchMock.mockImplementation(() => answer(body));
    const api = load(PI);
    for (const load of [api.getLastSession, api.getToday]) {
      expect((await load(NOW)).segments).toEqual(expect.any(Array));
    }
    expect((await api.getRange("4w", NOW)).days).toEqual(expect.any(Array));
  },
);

describe("the live stream", () => {
  const Stream = jest.requireMock("react-native-sse").default as jest.MockedClass<
    typeof EventSource
  >;
  const listener = { onOpen: jest.fn(), onClose: jest.fn(), onSnapshot: jest.fn() };
  let stop: () => void;

  /** Sends an event on the newest connection. */
  const send = (name: string, event: unknown = {}) => {
    const { mock } = Stream.mock.instances.at(-1)!.addEventListener as jest.Mock;
    mock.calls.find(([event]) => event === name)![1](event);
  };
  const snapshot = (online: boolean) => send("state", { data: JSON.stringify({ online }) });

  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    let api: typeof Api | undefined;
    process.env.EXPO_PUBLIC_API_URL = PI;
    jest.isolateModules(() => {
      jest.doMock("react-native-sse", () => ({ __esModule: true, default: Stream }));
      api = require("@/api");
    });
    stop = api!.subscribeLive(listener);
  });

  afterEach(() => {
    stop();
    jest.useRealTimers();
  });

  test("a network error is tried again, for as long as it takes", () => {
    for (let attempt = 1; attempt <= 5; attempt++) {
      expect(Stream).toHaveBeenCalledTimes(attempt);
      send("error");
      jest.advanceTimersByTime(3_000);
    }
    send("open");
    snapshot(true);
    expect(listener.onSnapshot).toHaveBeenCalledWith({ online: true });
  });

  test("several errors on one connection give one new connection, and the old one is closed", () => {
    const first = Stream.mock.instances[0];
    send("error");
    send("error");
    jest.advanceTimersByTime(3_500);
    expect(Stream).toHaveBeenCalledTimes(2);
    expect(first.close).toHaveBeenCalledTimes(1);
  });

  test("silence from an online harness is a lost connection", () => {
    snapshot(true);
    jest.advanceTimersByTime(9_000);
    expect(Stream).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(2_000);
    expect(Stream).toHaveBeenCalledTimes(2);
    expect(listener.onClose).toHaveBeenCalledTimes(1);
  });

  test("a connection that never answers is given up", () => {
    jest.advanceTimersByTime(11_000);
    expect(Stream).toHaveBeenCalledTimes(2);
  });

  test("silence from an offline harness is normal, but is checked now and then", () => {
    snapshot(false);
    jest.advanceTimersByTime(25_000);
    expect(Stream).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(10_000);
    expect(Stream).toHaveBeenCalledTimes(2);
    expect(listener.onClose).not.toHaveBeenCalled();
  });

  test("a cut-off message is skipped", () => {
    send("state", { data: "{cut off" });
    expect(listener.onSnapshot).not.toHaveBeenCalled();
  });

  test("stopping also stops a waiting retry", () => {
    send("error");
    stop();
    jest.advanceTimersByTime(60_000);
    expect(Stream).toHaveBeenCalledTimes(1);
  });
});

describe("the dog's profile", () => {
  const stored = {
    name: "Pip",
    fullName: "",
    birthday: "2026-02-13",
    breed: "Podengo",
    motto: "",
    updatedAt: 1,
    photoUpdatedAt: null as number | null,
  };

  test("comes from the Pi when one is saved there", async () => {
    fetchMock.mockReturnValue(answer(stored));
    expect(await load(PI).getDog()).toEqual({
      name: "Pip",
      fullName: "Pip",
      birthday: "13.02.2026",
      breed: "Podengo",
      motto: "",
      photoUrl: null,
      source: "live",
    });
    expect(fetchMock.mock.calls[0][0]).toBe(`${PI}/api/profile`);
  });

  test("a saved photo gets an address that changes with each new photo", async () => {
    fetchMock.mockReturnValue(answer({ ...stored, photoUpdatedAt: 42 }));
    expect((await load(PI).getDog()).photoUrl).toBe(`${PI}/api/profile/photo?v=42`);
  });

  test("a new photo is sent after the details, and the profile read again", async () => {
    fetchMock
      .mockReturnValueOnce(answer(stored))
      .mockReturnValueOnce(
        Promise.resolve({
          ok: true,
          status: 204,
          json: async () => {
            throw new Error("empty");
          },
        } as unknown as Response),
      )
      .mockReturnValueOnce(answer({ ...stored, photoUpdatedAt: 7 }));
    const input = { name: "Pip", fullName: "", birthday: "", breed: "", motto: "" };
    const dog = await load(PI).saveDog(input, { base64: "/9j/AAA", type: "image/jpeg" });
    expect(dog.photoUrl).toBe(`${PI}/api/profile/photo?v=7`);
    const [url, init] = fetchMock.mock.calls[1];
    expect(url).toBe(`${PI}/api/profile/photo`);
    expect(init.method).toBe("PUT");
    expect(JSON.parse(init.body)).toEqual({ type: "image/jpeg", data: "/9j/AAA" });
    expect(fetchMock.mock.calls[2][0]).toBe(`${PI}/api/profile`);
  });

  test("today's sessions are the ended ones that started today", async () => {
    const base = {
      durationSeconds: 60,
      settleSeconds: null,
      restlessSeconds: 0,
      longestCalmSeconds: 60,
      offlineSeconds: 0,
      tip: null,
      tipReason: null,
    };
    const today = new Date(2026, 10, 30, 9, 0).getTime();
    fetchMock.mockReturnValue(
      answer([
        { ...base, id: 3, startedAt: NOW - 60_000, endedAt: null },
        { ...base, id: 2, startedAt: today, endedAt: today + 60_000 },
        { ...base, id: 1, startedAt: today - 86_400_000, endedAt: today - 86_340_000 },
      ]),
    );
    expect((await load(PI).getTodaySessions(NOW))?.map((s) => s.id)).toEqual([2]);
    fetchMock.mockRejectedValue(new Error("no contact"));
    expect(await load(PI).getTodaySessions(NOW)).toBeNull();
  });

  test("is the sample before the first save or when the Pi is out of reach", async () => {
    fetchMock.mockReturnValueOnce(answer({ code: "PROFILE_NOT_SET" }, 404));
    expect((await load(PI).getDog()).source).toBe("sample");
    fetchMock.mockRejectedValueOnce(new Error("no contact"));
    expect((await load(PI).getDog()).source).toBe("sample");
  });

  test("is saved with PUT and the birthday as the Pi writes it", async () => {
    fetchMock.mockReturnValue(answer(stored));
    const api = load(PI);
    const input = { name: "Pip", fullName: "", birthday: "13.2.2026", breed: "Podengo", motto: "" };
    expect((await api.saveDog(input)).source).toBe("live");
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${PI}/api/profile`);
    expect(init.method).toBe("PUT");
    expect(JSON.parse(init.body)).toEqual({ ...input, birthday: "2026-02-13" });
  });

  test("a birthday that is not a date is refused before anything is sent", async () => {
    const api = load(PI);
    const input = { name: "Pip", fullName: "", birthday: "soon", breed: "", motto: "" };
    await expect(api.saveDog(input)).rejects.toBeInstanceOf(api.InvalidBirthday);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("a refusal from the Pi carries its code and field", async () => {
    fetchMock.mockReturnValue(answer({ code: "INVALID_PROFILE", field: "birthday" }, 400));
    const api = load(PI);
    const error = await api
      .saveDog({ name: "Pip", fullName: "", birthday: "01.01.2030", breed: "", motto: "" })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(api.ApiError);
    expect((error as InstanceType<typeof api.ApiError>).body.field).toBe("birthday");
  });
});

describe("past sessions", () => {
  const ended = {
    id: 4,
    startedAt: NOW - 600_000,
    endedAt: NOW - 300_000,
    durationSeconds: 300,
    settleSeconds: 60,
    restlessSeconds: 20,
    longestCalmSeconds: 200,
    offlineSeconds: 0,
    tip: "same",
    tipReason: "Reason.",
  };

  test("the list comes from the Pi without the running session, 10 at a time", async () => {
    fetchMock.mockReturnValue(answer([{ ...ended, id: 5, endedAt: null }, ended]));
    const page = await load(PI).getPastSessions();
    expect(fetchMock).toHaveBeenCalledWith(`${PI}/api/sessions?limit=11`, expect.anything());
    expect(page?.sessions.map((s) => s.id)).toEqual([4]);
    expect(page?.more).toBe(false);
  });

  test("the next page starts before the last one shown, also on a Pi that ignores the query", async () => {
    // 25 sessions one minute apart, newest first, all of them sent back as an older Pi does.
    const all = Array.from({ length: 25 }, (_, i) => ({
      ...ended,
      id: 25 - i,
      startedAt: NOW - (i + 1) * 60_000,
      endedAt: NOW - i * 60_000,
    }));
    fetchMock.mockReturnValue(answer(all));
    const api = load(PI);
    const first = await api.getPastSessions();
    expect(first?.sessions.map((s) => s.id)).toEqual([25, 24, 23, 22, 21, 20, 19, 18, 17, 16]);
    expect(first?.more).toBe(true);
    const second = await api.getPastSessions(first!.next!);
    expect(fetchMock).toHaveBeenLastCalledWith(
      `${PI}/api/sessions?limit=11&before=${all[9].startedAt}`,
      expect.anything(),
    );
    expect(second?.sessions[0].id).toBe(15);
    const third = await api.getPastSessions(second!.next!);
    expect(third?.sessions.map((s) => s.id)).toEqual([5, 4, 3, 2, 1]);
    expect(third?.more).toBe(false);
  });

  test("one session is fetched by its id", async () => {
    fetchMock.mockReturnValue(answer({ ...ended, timeline: [] }));
    const session = await load(PI).getSession(4);
    expect(fetchMock).toHaveBeenCalledWith(`${PI}/api/sessions/4`, expect.anything());
    expect(session?.source).toBe("live");
  });

  test("null when the Pi is out of reach or has no such session", async () => {
    fetchMock.mockRejectedValue(new Error("no contact"));
    expect(await load(PI).getPastSessions()).toBeNull();
    fetchMock.mockReturnValue(answer({ code: "SESSION_NOT_FOUND" }, 404));
    expect(await load(PI).getSession(99)).toBeNull();
  });
});
