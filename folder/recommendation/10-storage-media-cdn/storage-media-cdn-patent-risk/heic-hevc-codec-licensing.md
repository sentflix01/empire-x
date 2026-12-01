# Flag HEIC/HEVC decoding and video transcoding for licensing review

| Field | Value |
|---|---|
| ID | REC-10-PATENT-RISK-1 |
| Type | patent-risk |
| Priority | P2 — later |
| Relates to | [10 Storage, media and CDN](../../../real/10-storage-media-cdn/README.md) |
| Evidence | [backend/middleware/upload.ts](../../../../backend/middleware/upload.ts); [Research note 03 §6](../../../../note/2026-12-01-production-infrastructure-research/03-data-layer.md) |
| Status | Proposed |

> **Patent-risk flag for counsel only.** No patent search, prior-art search or freedom-to-operate analysis was performed for this documentation set. Nothing here is a legal conclusion about infringement or validity.

## Summary

Uploads accept HEIC/HEIF images and MOV/MP4 video. Converting them server-side may involve codecs covered by patent pools. Using Cloudflare Images/Stream moves transcoding to the vendor.

## Why it matters

Codec licensing is a known area of patent assertions; who performs decoding affects who needs a licence.

## Recommended action

1. Ask counsel whether server-side HEIC/HEVC decoding needs licences in the launch markets.
2. Prefer vendor-side transcoding and check vendor terms for codec licence coverage.
