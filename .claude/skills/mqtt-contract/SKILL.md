---
name: mqtt-contract
description: Use when writing or changing code that publishes, subscribes to, parses, validates or simulates the collar's MQTT accelerometer messages — the Pi app's MQTT subscriber, the ESP32 firmware publish code, the test page, or the replay tool.
---

# MQTT contract (fixed)

The full spec is `docs/mqtt-contract.md`. It is fixed: the ESP32, the test page and the replay tool
already send it. **Never change the format without the whole group agreeing**, and update
`docs/mqtt-contract.md` first if they do.

## Broker and topic

- Broker: `broker.hivemq.com`, port 1883 (TCP) or `wss://broker.hivemq.com:8884/mqtt` (WebSocket)
- Topic: `ntnu-wot-dog/podengo-7k3q/collar/accel` — read it from config (`MQTT_TOPIC`), don't hard-code it

## Message (one per second)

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

| Field | Type | Rule |
|---|---|---|
| `device` | string | non-empty |
| `source` | string | one of `esp32`, `serial`, `ble`, `sim` |
| `t0` | number | ms since 1970 UTC, time of the first sample |
| `hz` | number | > 0 (10 from the ESP32) |
| `unit` | string | always `"mg"` (1000 mg = gravity) |
| `samples` | array | `[x, y, z]` integers per sample, oldest first; length usually equals `hz` |

Sample `i` was taken at `t0 + i * 1000 / hz`.

## Rules for code that consumes it

- Validate every field. Drop and log bad messages; never crash the subscriber.
- Don't assume exactly `hz` samples per message; use the array length.
- Messages arrive 2–5 s behind real time. Don't treat that as the device being offline.
- No message for ~10 s → device offline (the watchdog in the app, not the parser).
- The public broker is readable by anyone. Never publish personal data on it.

## Checklist before finishing

- [ ] Tests feed a valid message and at least one invalid message (missing field, wrong unit, bad samples)
- [ ] Topic comes from config
- [ ] If anything in the format changed: the group agreed, and `docs/mqtt-contract.md` was updated first
