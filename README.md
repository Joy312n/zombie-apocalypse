# DEAD SECTOR — 3D Zombie Apocalypse Rail Shooter

An independent first-person 3D arcade rail shooter built with **Three.js, React (JSX), Node.js, Express, and Socket.IO**.  
Play on your PC browser while using your **Android phone as a wireless motion-controlled gun and complete PC menu pointer**.

## Quick Start

```bash
npm install
npm run dev
```

Or build and run in production mode:

```bash
npm run build
npm start
```

The server automatically prints:
- **PC Game (Local):** `http://localhost:3000` (and `https://localhost:3443`)
- **Phone Controller (LAN HTTPS):** `https://<YOUR-LAN-IP>:3443/controller`

> **Why HTTPS for the phone?** Modern Android Chrome requires a secure (`https://`) context for both the **QR Scanner Camera (`getUserMedia`)** and **Gyroscope (`DeviceOrientation`)** when accessed over Wi-Fi. The server automatically generates a self-signed TLS certificate in `server/.certs/` on startup. When opening the controller URL on your phone for the first time, tap **Advanced → Proceed** once to trust the local session.

## Features

- **4 Campaign Chapters:**
  1. *Dead Sector* — Abandoned City Streets (Riot Brute Boss)
  2. *Hollow Oaks* — Destroyed Suburban Neighbourhood
  3. *Blackwood Outpost* — Dark Forest & Military Facility (Armored Juggernaut Boss)
  4. *St. Jude Bio-Lab* — Abandoned Hospital & Research Wing (Subject Zero Bio-Titan Boss)
- **Survival Mode:** 3 arenas with endless escalating waves, bosses every 5 waves, score-based weapon unlocks, and persistent local high scores.
- **5 Unlockable Weapons:** M9 Tactical Pistol, M870 Pump Shotgun, M4A1 Carbine, MP5K Vector SMG, and .50 Apex Magnum.
- **Wireless Phone Gun & Complete PC Pointer:**
  - Gimbal-lock-free landscape gyroscope aiming with calibration, X/Y sensitivity, smoothing, and dead-zone controls.
  - Built-in live QR scanner (`jsQR`) that automatically switches rooms (e.g., Room A → Room B) without refreshing the page.
  - Separate **SELECT** button to highlight and click every PC menu, slider, pause screen, and game-over option without accidentally firing.
- **Optimized for Integrated Graphics (Intel UHD 730):** Quality presets (`Low` / `Medium` / `High`), object-pooled particles & tracers, shared zombie geometries, selective shadows, and procedural canvas textures.
