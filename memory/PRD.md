# Miyotu Games — PRD

## Problem Statement
Modern browser games portal (like oyunskor/kraloyun, but modern) for game.miyotu.com. Dark theme built on light-black #171717 with a light theme toggle. Auth via Discord OAuth, email/password, and Emergent Google login. HTML5 games played in-browser (iframe). Features: categories, search, favorites, profile, ratings & comments, admin panel.

## Architecture
- Backend: FastAPI + MongoDB (Motor). Cookie session auth (session_token httpOnly, samesite=none, secure) + Bearer fallback. All routes under /api.
- Frontend: React 19 + React Router + Tailwind + shadcn/ui + next-themes + sonner. `@` alias -> src.
- Games: self-contained HTML5 canvas games in /app/frontend/public/games/.

## User Personas
- Player: browses, plays, favorites, rates/comments.
- Admin: manages the game catalog.

## Core Requirements (static)
- Dark (#171717) default + light theme toggle
- Discord + Google + email/password auth
- In-browser iframe play, categories, search, favorites, comments/ratings, admin CRUD

## Implemented (2026-08-15)
- Auth: email/password register+login+logout+me, Emergent Google (/auth/session), Discord OAuth (/auth/discord/login + callback). Admin seeded: admin@miyotu.com / Admin123!.
- Games API: list (category/search/featured/sort), detail, play count, like/dislike, favorites, comments+ratings, categories.
- Admin API: create/update/delete games (admin-only).
- 8 seeded HTML5 games (Snake, 2048, XOX, Memory, Breakout, Flappy, Pong, Whack-a-mole) with custom generated thumbnails.
- Frontend: Home (hero + bento top picks + category chips + sort + grid), GamePlay (iframe, fullscreen, theater, favorite, vote, share, tabs: description/how-to/comments), Favorites, Profile, Admin panel, AuthModal, theme toggle.
- Tested: 24/24 backend pytest passing, all frontend flows passing.

## Backlog
- P1: Discord redirect URI registration by user (preview + prod domains)
- P2: Leaderboards / score persistence, rate-limit play/comments, one-rating-per-user, PWA/offline, more games.

## Next Tasks
- Confirm Discord redirect URIs are added in Developer Portal.
