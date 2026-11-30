// Publishes fake collar data in the exact device format (HANDOFF section 5), one message per second.
// Use it while the ESP32 is off. By default it alternates 30 s resting / 15 s restless.
//
//   npm run simulate                                   # to HiveMQ, the real collar topic
//   npm run simulate -- --broker mqtt://localhost:1883 # to a local broker (npm run broker)
//   npm run simulate -- --pattern rest                 # rest | restless | alternate | settle
//   npm run simulate -- --pattern settle --restless 60 # restless for 60 s, then rests for good
//   npm run simulate -- --rest 60 --restless 20        # seconds per phase for 'alternate'
//
// Note: anything published to the public broker on the real topic is seen by the Pi app too.
// Turn the simulator off when the real collar is on.
import mqtt from 'mqtt';
import { parseArgs } from 'node:util';

const { values: args } = parseArgs({
  options: {
    broker: { type: 'string', default: process.env.MQTT_URL ?? 'mqtt://broker.hivemq.com:1883' },
    topic: { type: 'string', default: process.env.MQTT_TOPIC ?? 'ntnu-wot-dog/podengo-7k3q/collar/accel' },
    pattern: { type: 'string', default: 'alternate' },
    rest: { type: 'string', default: '30' },
    restless: { type: 'string', default: '15' },
    hz: { type: 'string', default: '10' },
    device: { type: 'string', default: 'collar-sim' },
  },
});

const HZ = Number(args.hz);
const restSec = Number(args.rest);
const restlessSec = Number(args.restless);
const rand = (s) => (Math.random() * 2 - 1) * s;

// Lying still: gravity mostly on z with a few mg of sensor noise (measured: 1–2 mg activity on a table).
const restingSample = () => [Math.round(40 + rand(3)), Math.round(-60 + rand(3)), Math.round(-995 + rand(3))];
// Moving about: large swings on every axis (measured: 50–220 mg activity when handled).
let phase = 0;
const restlessSample = () => {
  phase += 1;
  return [Math.round(Math.sin(phase / 2) * 300 + rand(200)), Math.round(rand(250)), Math.round(-900 + rand(350))];
};

let second = 0;
function isRestless() {
  if (args.pattern === 'rest') return false;
  if (args.pattern === 'restless') return true;
  if (args.pattern === 'settle') return second < restlessSec;
  return second % (restSec + restlessSec) >= restSec;
}

const client = mqtt.connect(args.broker, { clientId: 'wot-dog-sim-' + Math.random().toString(16).slice(2, 10) });
let last = null;
client.on('connect', () => console.log(`Simulator connected to ${args.broker}, publishing to ${args.topic}`));
client.on('error', (e) => console.error('MQTT error:', e.message));

setInterval(() => {
  const restless = isRestless();
  const make = restless ? restlessSample : restingSample;
  const t0 = Date.now() - Math.round(1000 - 1000 / HZ);
  const samples = Array.from({ length: HZ }, make);
  const msg = { device: args.device, source: 'sim', t0, hz: HZ, unit: 'mg', samples };
  if (client.connected) client.publish(args.topic, JSON.stringify(msg));
  const now = restless ? 'restless' : 'resting';
  if (now !== last) console.log(`${new Date().toLocaleTimeString()} simulated dog is now ${now}`);
  last = now;
  second += 1;
}, 1000);

process.on('SIGINT', () => client.end(false, () => process.exit(0)));
