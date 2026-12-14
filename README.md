# Chung Smart Home

Vercel app for the Chung household:

- **House Puzzle** — phone client for The Great Bone Heist (`/hunt`, NFC `/api/hunt/tag?t=<id>`). Shares Supabase with [home-hub](https://github.com/danielchungneo).
- **Spotify NFC** — tap a tag → playlist on the Google Home (`/api/play`).
- **Shop / Recipe** — static pages embedded from home-hub builds.

## Develop House Puzzle

```bash
cd spotify-nfc
cp .env.example .env   # fill VITE_SUPABASE_* (and Spotify vars if needed)
npm install
npm run dev:api        # vercel dev on :3001 for /api/hunt/*
npm run dev            # http://localhost:3000/hunt/ (proxies /api to :3001)
npm test               # puzzle solver, pitch detection, game logic
```

See `spotify-nfc/IMPLEMENTATION.md` and home-hub `docs/house-puzzle.md`.
