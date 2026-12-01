# Build multi-arch images and plan the Node 24 LTS move

| Field | Value |
|---|---|
| ID | REC-05-IMPROVEMENT-4 |
| Type | improvement |
| Priority | P1 — within 90 days of launch |
| Relates to | [05 Backend platform](../../../real/05-backend-platform/README.md) |
| Evidence | [backend/Dockerfile](../../../../backend/Dockerfile); [backend/package.json](../../../../backend/package.json); [Research note 01 §1](../../../../note/2026-12-01-production-infrastructure-research/01-current-app-requirements.md) |
| Status | Proposed |

## Summary

The backend image is `node:22-alpine` and frontend unit tests already need Node 24. Fargate on Graviton is about 20% cheaper per vCPU.

## Why it matters

ARM images must be built and tested (sharp and other native modules) before launch, not discovered at deploy.

## Recommended action

1. Build `linux/arm64` images in CI and run the test suite on them.
2. Pin one Node version across services; schedule the Node 24 LTS move with a rollback plan.
