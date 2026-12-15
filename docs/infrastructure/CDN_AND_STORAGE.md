# Nodbusiness — CDN & File Storage Strategy

> How user uploads are stored, served, and optimized across the globe.
> Last updated: 2026-12-05
> **Status:** Current — describes production storage (Supabase Storage first; R2 and local disk as fallbacks).

---

## Acronyms Used in This Document

| Acronym | Full Form |
|---------|-----------|
| CDN | Content Delivery Network |
| R2 | Cloudflare R2 — S3-compatible object storage with zero egress fees |
| S3 | Amazon Simple Storage Service |
| MIME | Multipurpose Internet Mail Extensions — file type identifier |
| UUID | Universally Unique Identifier — random filename for uploaded files |
| URL | Uniform Resource Locator |
| MB | Megabyte |
| GB | Gigabyte |
| API | Application Programming Interface |
| PoP | Point of Presence — CDN edge server location |
| LCP | Largest Contentful Paint — Core Web Vital for image load speed |

---
## Current State: Supabase Storage first, R2 optional

> Rewritten 2026-12-05. Production stores uploads in **Supabase Storage**
> (`/health` storage: `supabase`). See ADR-017.

`backend/middleware/upload.ts` picks the first configured provider:

1. **Supabase Storage** — `SUPABASE_API_URL`/`SUPABASE_URL`, `SUPABASE_STORAGE_KEY`, `SUPABASE_BUCKET` (production)
2. **Cloudflare R2** — `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_URL` (optional fallback; R2 is also used for the backup bucket)
3. **Local disk** — development only; files are lost on every redeploy

Only if **neither** Supabase nor R2 is configured does a hosted backend fall
back to local disk. Payment receipts use a separate private store
(`lib/privateReceipts.ts`) served through short-lived signed URLs.

```text
User uploads file
        │
        ▼
POST /api/upload (backend)
        │
  Validate: MIME × extension, magic bytes, size (MAX_FILE_SIZE_MB)
        │
        ▼
S3-compatible PUT to Supabase Storage (or R2 if Supabase is not configured)
  Cache-Control: public, max-age=31536000 (no "immutable")
        │
  Return: { url, filename, mimetype, size }
        │
        ▼
URL stored in database → served by the storage provider's CDN
```

The rest of this page (R2 activation, Cloudflare caching rules) describes the
**optional** R2 path. You do not need it to run production.

---

## Optional: Activating Cloudflare R2

### Step 1: Create R2 bucket
```text
1. Go to: dash.cloudflare.com
2. R2 → Create bucket → Name: "nodbusiness-uploads"
3. R2 → Manage R2 API Tokens → Create Token
   Permissions: Object Read & Write
   Bucket: nodbusiness-uploads
4. Copy: Account ID, Access Key ID, Secret Access Key
```

### Step 2: Set environment variables in Render
```bash
# Render → nodbusiness-backend → Environment → Environment Variables:
R2_ACCOUNT_ID=your_cloudflare_account_id
R2_ACCESS_KEY_ID=your_r2_access_key
R2_SECRET_ACCESS_KEY=your_r2_secret
R2_BUCKET_NAME=nodbusiness-uploads
R2_PUBLIC_URL=https://pub-xxxx.r2.dev  # from R2 bucket Settings → Public URL
```

### Step 3: Enable public access
```text
R2 Console → nodbusiness-uploads → Settings → Public Access → Allow Access
Copy the public URL: https://pub-xxxx.r2.dev
Set as R2_PUBLIC_URL
```

### Step 4: Verify (no code changes needed)
```bash
# The upload middleware already checks for R2 env vars
# Supabase Storage is tried first; R2 is used only when Supabase is not configured
curl -X POST https://api.yourdomain.com/api/upload \
  -H "Authorization: Bearer $TOKEN" \
  -F "file=@test-image.jpg"
# Should return: { "url": "https://pub-xxx.r2.dev/uploads/..." }
# If you see a /uploads/ local path instead of pub-xxx.r2.dev, R2 is not active
```

---

## File Organization in R2

```text
nodbusiness-uploads/
├── avatars/          ← User profile photos
│   └── {userId}/avatar.jpg
├── covers/           ← Profile cover photos
│   └── {userId}/cover.jpg
├── products/         ← Product listing images
│   └── {productId}/{timestamp}-{index}.jpg
├── businesses/       ← Business logos + covers
│   └── {businessId}/logo.jpg
├── showrooms/        ← Showroom cover images
│   └── {showroomId}/cover.jpg
├── posts/            ← Post images
│   └── {postId}/image.jpg
├── stories/          ← Story media
│   └── {storyId}/media.jpg
└── messages/         ← Chat image uploads
    └── {conversationId}/{messageId}.jpg
```

**Naming convention:**
```javascript
const key = `${folder}/${entityId}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
```

---

## Image Optimization Strategy

### On Upload (backend)
```javascript
// Use sharp for compression before uploading to R2
const sharp = require('sharp');

// Resize to max 2000x2000, compress to 80% quality
const compressed = await sharp(originalBuffer)
  .resize(2000, 2000, { fit: 'inside', withoutEnlargement: true })
  .jpeg({ quality: 80, progressive: true })
  .toBuffer();

// Upload compressed version to R2
await s3Client.send(new PutObjectCommand({
  Bucket: process.env.R2_BUCKET_NAME,
  Key: key,
  Body: compressed,
  ContentType: 'image/jpeg',
  CacheControl: 'public, max-age=31536000', // Cache for 1 year
}));
```

**Size targets after compression:**
| Image type | Max dimensions | Max file size |
|---|---|---|
| Avatar | 400×400 | 50KB |
| Cover photo | 1200×400 | 150KB |
| Product image | 1000×1000 | 200KB |
| Post image | 1200×900 | 300KB |
| Story | 1080×1920 | 500KB |

### On Delivery (frontend)
```tsx
// next/image handles WebP conversion, lazy loading, srcset
<Image
  src={imageUrl}
  alt={altText}
  width={400}
  height={400}
  loading="lazy"
  quality={85}
  placeholder="blur"     // Shows blur while loading (future: upload blurhash to DB)
/>
```

---

## Cloudflare Cache Configuration

**Apply to R2 bucket via Cloudflare Transform Rules (optional — R2 already serves fast):**

```text
# Cache product images for 1 year (content-hashed filenames)
Rule: URI path matches /uploads/products/*
Action: Cache TTL = 31536000 (1 year)

# Cache avatars for 1 day (users change avatars occasionally)
Rule: URI path matches /uploads/avatars/*
Action: Cache TTL = 86400 (1 day)
```

**Cache headers set on upload (`backend/middleware/upload.ts`):**
```javascript
CacheControl: 'public, max-age=31536000'   // no "immutable"; demo uploads: 'private, no-store'
// Filenames are server-generated, so a new upload gets a new URL
```

**Performance:** With Cloudflare's Nairobi PoP serving R2 content, Ethiopian users get image load times under 50ms for cached assets.

---

## Storage Costs at Scale

| Storage used | R2 cost/month | AWS S3 equivalent | Savings |
|---|---|---|---|
| 10 GB | $0 (free) | $0.23 | $0.23 |
| 100 GB | $1.50 | $2.30 + $9 egress = $11.30 | $9.80 |
| 1 TB | $15 | $23 + $90 egress = $113 | $98 |
| 10 TB | $150 | $230 + $900 egress = $1,130 | $980 |

R2 has **zero egress fees** — the biggest advantage at scale.

---

## Video Storage (Future)

When video posts are built:

**Option 1: Cloudflare Stream ($5/1,000 min stored + $1/1,000 min delivered)**
```text
- Automatic transcoding (1080p → 720p → 480p → 360p)
- Adaptive bitrate streaming (HLS)
- Thumbnail generation
- Embed via <Stream /> React component
- Good for Ethiopian mobile (serves 360p on slow connections)
```

**Option 2: Cloudflare R2 + Manual Transcoding**
```text
- Upload raw video to R2
- Transcode via ffmpeg on a background worker (future; no video transcoding exists today)
- Store multiple resolutions
- HLS playlist generation
- More control, more work, cheaper at scale
```

**Recommendation:** Start with Cloudflare Stream (simplest). Switch to R2+ffmpeg at 10,000+ videos.

---

## File Upload Security

```javascript
// Current validation in backend/middleware/upload.ts:

const ALLOWED_MIME_TYPES = [
  'image/jpeg', 'image/png', 'image/gif', 'image/webp',
  'video/mp4', 'video/webm', 'video/quicktime',
];

const MAX_FILE_SIZE = parseInt(process.env.MAX_FILE_SIZE_MB || '10') * 1024 * 1024;

// Validate before upload:
if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
  return res.status(400).json({ error: 'File type not allowed' });
}

if (file.size > MAX_FILE_SIZE) {
  return res.status(400).json({ error: 'File too large (max 10MB)' });
}

// Additional security:
// - Never execute uploaded files (serve from different domain)
// - Scan for malware (ClamAV integration — future)
// - Strip EXIF data from images (privacy — removes GPS coordinates) — future: not implemented today
```

---

## Backup Strategy for Uploads

R2 is durable (11 nines: 99.999999999% durability) — same as AWS S3.
No separate backup needed for file storage.

For compliance: Enable R2 Object Versioning if overwriting files (keeps previous versions for 30 days).
