// A tiny MQTT broker on this machine (port 1883 by default), for testing without the internet,
// and as an exhibition fallback if the venue network can't reach HiveMQ.
// Then run the app with MQTT_URL=mqtt://localhost:1883 and point the simulator (or the ESP32) at it.
import { createServer } from 'node:net';
import Aedes from 'aedes';

const port = Number(process.env.BROKER_PORT ?? 1883);
const aedes = new Aedes();
const server = createServer(aedes.handle);
server.listen(port, () => console.log(`Local MQTT broker on mqtt://localhost:${port}`));
aedes.on('client', (c) => console.log('client connected:', c.id));
aedes.on('clientDisconnect', (c) => console.log('client left:', c.id));
