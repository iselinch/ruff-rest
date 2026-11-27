# MQTT contract: collar accelerometer messages

This format is **fixed**. The ESP32 firmware already sends it, and the test page and replay tool send
the same thing. Change it only if the whole group agrees, and update this file first.

## Broker and topic

| | |
|---|---|
| Broker (TCP) | `broker.hivemq.com:1883` |
| Broker (WebSocket) | `wss://broker.hivemq.com:8884/mqtt` |
| Topic | `ntnu-wot-dog/podengo-7k3q/collar/accel` |

## Message

One message per second:

```json
{
  "device": "collar-1",
  "source": "esp32",
  "t0": 1795443706183,
  "hz": 10,
  "unit": "mg",
  "samples": [[30, 71, -996], [30, 72, -993]]
}
```

| Field | Meaning |
|---|---|
| `device` | Which unit sent it |
| `source` | `esp32`, `serial`, `ble` or `sim` |
| `t0` | Time of the first sample, ms since 1970 (UTC) |
| `hz` | Samples per second (10 from the ESP32) |
| `unit` | Always milli-g. 1000 mg = gravity |
| `samples` | `[x, y, z]` per sample, oldest first |

Sample `i` was taken at `t0 + i * 1000 / hz`.

## Observed behaviour (24–25 November 2026)

- 10 samples per second, one message per second, 2–5 s behind real time.
- At rest: total acceleration ~1000 mg (gravity), activity ~1–2 mg.
- Handled: activity 50–220 mg.

## Limitation

The public broker is readable by anyone who knows the topic. Acceptable for the prototype because no
personal data is sent. A real product would use a private broker with TLS and a login
(for example HiveMQ Cloud's free tier).
