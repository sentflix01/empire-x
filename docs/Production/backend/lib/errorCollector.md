# lib/errorCollector.ts - Central Error Capture + DevOps Feed

## 1. What is this?

**Shared frontend library.** captureError() writes/increments rows in error_events (MD5 fingerprint dedupes repeats within 24h) powering the /admin/devops Live Errors tab.

## 2. Why does it exist?

captureError() writes/increments rows in error_events (MD5 fingerprint dedupes repeats within 24h) powering the /admin/devops Live Errors tab. errorMiddleware = global Express handler: records, maps LIMIT_FILE_SIZE to 413, returns GENERIC text for 5xx (no internals leak). Also THE process handlers: headers-sent noise is ignored; anything else flushes telemetry then exits. Idempotent install - index.ts adds none of its own.

## 3. What does it do?

captureError() writes/increments rows in error_events (MD5 fingerprint dedupes repeats within 24h) powering the /admin/devops Live Errors tab. errorMiddleware = global Express handler: records, maps LIMIT_FILE_SIZE to 413, returns GENERIC text for 5xx (no internals leak). Also THE process handlers: headers-sent noise is ignored; anything else flushes telemetry then exits. Idempotent install - index.ts adds none of its own.

## 4. What does it touch?

Inline references only — nothing external.

## Upload limits (QA pass 2, 24 Dec 2026)

A multer error is the sender's mistake, not a fault: `LIMIT_FILE_SIZE` answers 413 and every other multer limit
(too many fields, parts or files) answers 400 with its `code`. Neither is recorded in `error_events`. See `note/2026-12-24-qa-pass/README.md`, pass 2.
