# Workspace

## Overview

pnpm workspace monorepo using TypeScript. This is a Turkish "Yeraltı Dünyası" GeoScan app — a 3D ground radar visualization SaaS with member panel, admin panel, and Firebase backend.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **Frontend**: React + Vite + Tailwind CSS v4
- **Backend**: Express 5 (API server, mostly unused in favor of Firebase)
- **Database/Auth**: Firebase (Firestore, Firebase Storage, Firebase Auth)
- **Validation**: Zod
- **Build**: Vite

## Key Apps

- `artifacts/geoscan-app` — Main React+Vite app (GeoScan/Yeraltı Dünyası)
- `artifacts/api-server` — Express API server (legacy, Firebase preferred)

## Firebase Config

- Project: `rydex-6d344`
- Config file: `artifacts/geoscan-app/src/lib/firebase.ts`
- Service layer: `artifacts/geoscan-app/src/lib/firestore-service.ts`

## Architecture

### Firestore Collections
- `users` — user profiles, role (user/admin), status, lastLogin
- `receipts` — receipt uploads (pending/approved/rejected), linked to userId
- `subscriptions` — active subscriptions, end_date, plan, status
- `activities` — user activity log

### Key Files
- `src/lib/firestore-service.ts` — Core Firebase service (upload, listen, approve, cancel)
- `src/lib/hooks/useSubscriptionStatus.ts` — Real-time subscription status hook
- `src/components/admin/AdminReceiptsPanel.tsx` — Admin receipt management (approve/reject)
- `src/pages/AdminPanel.tsx` — Full admin dashboard
- `src/pages/MemberPanel.tsx` — Member dashboard with Firestore-based receipt upload & subscription

### Package Durations (durationMs in ms)
- starter: 1h, pro: 3h, deep: 12h, ultimate: 24h, monthly: 30d, master: lifetime
- Defined in `src/shared/packages.ts`

### Receipt Approval Flow
1. Member uploads receipt → Firebase Storage + Firestore `receipts` doc (status: pending)
2. Admin sees real-time list in AdminReceiptsPanel, clicks Approve
3. `approveReceipt()` updates receipt status and creates `subscriptions` doc with `end_date = now + durationMs`
4. Member's `listenToUserSubscription` listener fires automatically → access granted

## Key Commands

- `pnpm --filter @workspace/geoscan-app run dev` — run frontend
- `pnpm --filter @workspace/api-server run dev` — run API server
