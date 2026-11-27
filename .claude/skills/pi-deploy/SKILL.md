---
name: pi-deploy
description: Use when deploying the Node.js app to the Raspberry Pi, setting up or debugging the systemd service, the Cloudflare Tunnel / ngrok HTTPS address, or running the end-to-end test on the Pi.
---

# Deploying to the Raspberry Pi

## One-time setup

1. Raspberry Pi OS (64-bit), updated, SSH on, on the same internet as the hotspot or home Wi-Fi.
2. Install Node.js LTS (NodeSource or `nvm`). Check with `node --version`.
3. `git clone` the repo into `/home/pi/wot-dog`, then `cd app && npm ci --omit=dev`.
4. A human creates `app/.env` from `app/.env.example` (MQTT topic, thresholds, optional Expo access token).
5. Install the service: copy `app/deploy/wot-dog.service` to `/etc/systemd/system/`, then
   `sudo systemctl daemon-reload && sudo systemctl enable --now wot-dog`.
6. Tunnel: `cloudflared tunnel` (or ngrok with its free static domain) pointing at the app's port.
   Write down the HTTPS address in the group chat, not in the repo.

## systemd unit (template for `app/deploy/wot-dog.service`)

```ini
[Unit]
Description=WOT dog app
After=network-online.target
Wants=network-online.target

[Service]
WorkingDirectory=/home/pi/wot-dog/app
EnvironmentFile=/home/pi/wot-dog/app/.env
ExecStart=/usr/bin/node src/index.js
Restart=always
RestartSec=3
User=pi

[Install]
WantedBy=multi-user.target
```

## Everyday commands

- Logs: `journalctl -u wot-dog -f`
- Restart after pulling: `git pull && (cd app && npm ci --omit=dev) && sudo systemctl restart wot-dog`
- Status: `systemctl status wot-dog`

## End-to-end test

1. Simulated data from the test page → live state changes in the app.
2. Start a session → end it → report appears.
3. Lower `ALERT_RESTLESS_MIN` to 1 → keep the data "restless" → notification arrives on the phone.
4. Stop the data → device shows offline within ~10 s.

## Rules

- Don't run the app as root. Don't open router ports; the tunnel is the only way in.
- Never paste `.env` contents into chat, issues or logs.
