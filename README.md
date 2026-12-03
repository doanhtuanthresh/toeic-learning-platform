# TOEICMaster — Full-Stack TOEIC Learning & Examination Platform

**Live Production URL:** https://toeic-learning-platform-two.vercel.app

A full-stack TOEIC Listening & Reading learning, practice, mock examination, mistake analysis, and spaced-repetition flashcard platform built with React, Vite, Tailwind CSS, Recharts, Zustand, Node.js, Express, PostgreSQL, and Prisma ORM.

## Architecture

- **Frontend (`/frontend`)**: React 19, Vite, TypeScript, Tailwind CSS, Recharts, Zustand, React Router, Axios.
- **Backend (`/backend`)**: Node.js, Express 4, TypeScript, Prisma ORM (PostgreSQL), JWT (`jsonwebtoken`), `bcryptjs`, `zod`, `express-rate-limit`, `helmet`.
- **Vercel Serverless Entry (`/api/index.ts`)**: Exports the Express application for Vercel Serverless Functions alongside the static Vite build (`vercel.json`).

## Prerequisites

- Node.js 20+
- PostgreSQL database (local PostgreSQL, [Supabase](https://supabase.com), or [Neon](https://neon.tech))

## Local Setup

1. **Install dependencies**
   ```bash
   npm --prefix backend install
   npm --prefix frontend install
   ```

2. **Configure environment variables**
   Copy `.env.example` to `backend/.env` and `frontend/.env` (or root `.env`) and set your PostgreSQL `DATABASE_URL`, `DIRECT_URL`, and `JWT_SECRET`.

3. **Generate Prisma Client & Run Migrations**
   ```bash
   npm run prisma:generate
   npm run prisma:migrate
   ```

4. **Seed Sample Data (200-Question Mock Test & 12 Vocabulary Collections)**
   ```bash
   npm run prisma:seed
   ```
   Demo account created by seed:
   - Email: `demo@toeicmaster.dev`
   - Password: `Demo1234!`

5. **Run Development Servers**
   ```bash
   npm run dev:backend
   npm run dev:frontend
   ```
   - Frontend: `http://localhost:5173`
   - Backend API: `http://localhost:4000/api`

## Running Tests

```bash
npm run test:backend
npm run build
```

## Dataset & Licensing Notes

- No official free ETS TOEIC question API exists; copyrighted ETS or commercial test banks are not scraped or bundled.
- The seed script provides original TOEIC-style practice questions and vocabulary cards (`CC-BY-4.0`) across all 7 parts (6 + 25 + 39 + 30 + 30 + 16 + 54 = 200 questions).
- Additional legally licensed questions can be imported via `POST /api/questions/import`.
- Scaled TOEIC scores are **estimates** computed from a configurable conversion table (`backend/src/config/scoring.ts`) and are clearly labeled as non-official estimates.

## Vercel Deployment Guide

1. Provision a PostgreSQL database on **Neon** or **Supabase**.
2. Optionally configure **Cloudflare R2** or **Supabase Storage** for production MP3/image assets and set `MEDIA_BASE_URL`.
3. Import this repository into **Vercel**.
   - `vercel.json` is pre-configured to build `frontend/dist` and route `/api/*` to `/api/index.ts`.
4. Add Production Environment Variables in Vercel Project Settings:
   - `DATABASE_URL`
   - `DIRECT_URL`
   - `JWT_SECRET`
   - `CORS_ORIGIN` (your Vercel domain)
   - `VITE_API_URL=/api`
5. Run migrations and seed against your production database:
   ```bash
   npx prisma migrate deploy --schema=backend/prisma/schema.prisma
   npx tsx backend/prisma/seed.ts
   ```
