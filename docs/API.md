# TOEICMaster REST API Documentation

Base URL:
- Local development: `http://localhost:4000/api`
- Production (Vercel): `https://<your-project>.vercel.app/api`

All protected endpoints require an `Authorization: Bearer <jwt_token>` header.

## Response Envelope

Success:
```json
{ "success": true, "data": { ... } }
```

Error:
```json
{
  "success": false,
  "error": { "message": "...", "code": "ERROR_CODE" }
}
```

## 1. Authentication

- `POST /api/auth/register` — Register a new user (`name`, `email`, `password`, optional `targetScore`).
- `POST /api/auth/login` — Authenticate and receive `{ user, token }`.
- `GET /api/auth/me` — Get current authenticated user profile.
- `PATCH /api/auth/profile` — Update `name`, `targetScore`, `dailyGoal`.
- `POST /api/auth/change-password` — Change password (`currentPassword`, `newPassword`).

## 2. Questions

- `GET /api/questions` — Filterable & paginated question bank (`part`, `difficulty`, `topic`, `random`, `page`, `limit`). Answer keys are omitted.
- `GET /api/questions/topics` — List available question topics.
- `GET /api/questions/:id` — Fetch a single question with options and group passage/media.
- `POST /api/questions/import` — Import original or legally licensed TOEIC-style questions via JSON.
- `POST /api/questions/:id/save` — Toggle saved/bookmarked status for a question.

## 3. Practice Sessions

- `POST /api/practice/sessions` — Create a practice session (`part`, `difficulty`, `topic`, `limit`, `random`).
- `POST /api/practice/sessions/:id/answer` — Submit an answer (`questionId`, `selectedOption`, `timeSpentSec`) and receive immediate feedback, `correctOption`, `transcript`, and `explanation`.
- `POST /api/practice/sessions/:id/complete` — Finalize session with `timeSpentSec`.
- `GET /api/practice/sessions/:id` — Retrieve completed session details.

## 4. Mock Tests & Attempts

- `GET /api/tests` — List published mock tests and latest user attempt status.
- `GET /api/tests/:id` — Get mock test structure and sections.
- `POST /api/tests/:id/start` — Start or resume an `IN_PROGRESS` attempt (never returns answer keys or transcripts).
- `PUT /api/attempts/:id/progress` — Autosave answers, marked questions, and section timers.
- `POST /api/attempts/:id/submit` — Grade exam, compute raw & estimated scaled TOEIC scores, and mark `COMPLETED`.
- `GET /api/attempts/:id/result` — Full post-exam review with score breakdown, explanations, distractor analysis, and transcripts.

## 5. Vocabulary & Flashcards

- `GET /api/vocabulary` — Search and filter vocabulary (`topic`, `difficulty`, `search`, `collectionId`, `favorites`).
- `GET /api/vocabulary/:id` — Get single word details and user progress.
- `POST /api/flashcards/review` — Record SM-2 review (`AGAIN`, `HARD`, `GOOD`, `EASY`), manual status (`NEW`, `LEARNING`, `KNOWN`, `DIFFICULT`), or `isFavorite`.
- `GET /api/flashcards/due` — Get due/unseen flashcards and retention statistics.
- `GET /api/flashcards/collections` — List 12 pre-built topic collections + user custom collections.
- `POST /api/flashcards/collections` — Create a custom vocabulary collection.
- `POST /api/flashcards/collections/:id/words` — Toggle a word in a custom collection.

## 6. Analytics & History

- `GET /api/analytics/dashboard` — Full dashboard KPIs, part performance, score progression, and recommendations.
- `GET /api/analytics/performance` — Part performance and weakest/strongest categories.
- `GET /api/analytics/mistakes` — Error classification, repeated mistakes, slow questions, and wrong answer list.
- `POST /api/analytics/mistakes/:answerId/explain` — Detailed mistake breakdown (uses structured fallback or configured AI provider).
- `GET /api/history` — Practice sessions, mock test history, saved questions, and vocabulary review logs.
