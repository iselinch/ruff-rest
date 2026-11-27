---
name: firmware-esp32
description: Use when editing, building or debugging the Arduino Nano ESP32 + MMA8451 harness firmware (firmware/esp32-collar), its wiring, power, or the i2c-check / mma-check diagnostic sketches.
---

# ESP32 harness firmware

## Setup

- Arduino IDE → Boards Manager → **Arduino ESP32 Boards** → board **Arduino Nano ESP32**.
- Library Manager → **PubSubClient** (Nick O'Leary). The sensor is read with plain `Wire`.
- Secrets: a human copies `arduino_secrets.example.h` to `arduino_secrets.h` and fills in Wi-Fi and topic.
  **Agents must never read, edit or print `arduino_secrets.h`** (a hook blocks it).
- Wi-Fi must be **2.4 GHz** (a phone hotspot is easiest). The ESP32 cannot join 5 GHz.

## Wiring

MMA8451 VIN → 3V3, GND → GND, SDA → A4, SCL → A5.

## What it sends

10 samples/s in milli-g, one MQTT message per second, in the format from the `mqtt-contract` skill.
Do not change the message format.

## Debugging

- Serial Monitor at **115200** baud: expect `MMA8451 found`, `connected`, `published 10 samples`.
- Built-in LED: slow blink = joining Wi-Fi, fast blink = sensor not found.
- Sensor missing or frozen values → run `firmware/diagnostics/i2c-check`, then `mma-check`.
  Known risk: **solder joints** on VIN, GND, SDA, SCL. Re-flow them before the unit goes on a moving dog.
- Upload fails → double-press reset for bootloader mode, upload again.

## Power and safety

- Final: 1-cell LiPo + TP4056 (with protection) + MT3608 boost at ~7 V → **VIN** (6–21 V).
  Early tests: 9 V battery on VIN. Unplug the battery before plugging in USB.
- Keep the unit under ~50–60 g. Never leave the dog alone with loose wires or an unenclosed LiPo.
- Battery life with Wi-Fi always on is unmeasured: do one timed run and quote the real number.
