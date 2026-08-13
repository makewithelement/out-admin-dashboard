# OUT. Admin (Phase 1)

Read-only Admin-MVP für OUT. — Next.js App Router, TypeScript, Tailwind, Supabase SSR.

## Setup

```bash
cp .env.example .env.local
# Werte eintragen
npm install
npm run dev
```

## Umgebungsvariablen

| Variable | Verwendung |
|----------|------------|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Anon/Publishable Key (Auth) |
| `SUPABASE_SERVICE_ROLE_KEY` | Nur Server — Cross-User-Aggregationen |
| `ADMIN_EMAILS` | Komma-separierte Allowlist |
| `ADMIN_TIMEZONE` | Optional, Default `Europe/Berlin` |

## Scripts

- `npm run dev` — Entwicklungsserver
- `npm run build` — Production Build
- `npm run lint` — ESLint
- `npm run typecheck` — TypeScript
- `npm run test` — Vitest

## Sicherheit

- Service Role nie im Browser, nie mit `NEXT_PUBLIC_`
- Dashboard-Routen: Proxy + `requireAdmin()` (Allowlist)
- Keine GPS-, E-Mail- oder Freitextfelder im UI
