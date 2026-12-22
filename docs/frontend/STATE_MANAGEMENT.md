# Nodbusiness — Frontend State Management

> How state is managed in `frontend-next/`. Read this before adding new state.
> Last updated: 2026-12-22 (five screens use TanStack Query, NB-090; link to the list of live events); 2026-12-21 (server data as it is really fetched, audit NB-101); 2026-12-18 (busy API answers, shared flag checks); 2026-12-10

---

## Acronyms Used in This Document

| Acronym | Full Form |
|---------|-----------|
| UI | User Interface |
| API | Application Programming Interface |
| URL | Uniform Resource Locator |
| JWT | JSON Web Token |
| SPA | Single Page Application |
| SSR | Server-Side Rendering |
| OTP | One-Time Password |
| MAU | Monthly Active Users |
| PII | Personally Identifiable Information |

---

## State Layers

```text
┌─────────────────────────────────────────────────────────────────┐
│  URL State              next/navigation useSearchParams         │
│  (filters, search, tab)                                         │
├─────────────────────────────────────────────────────────────────┤
│  Server State           API modules in lib/api + useEffect +    │
│  (products, posts,      useState in the screen (today).         │
│   orders, profiles)     TanStack Query: target for new screens  │
├─────────────────────────────────────────────────────────────────┤
│  Global Client State    React Context + Zustand store           │
│  (auth user, cart,      AuthContext (auth truth); CartContext   │
│   bookmarks)            wraps the Zustand cart slice            │
├─────────────────────────────────────────────────────────────────┤
│  Local UI State         useState / useReducer                   │
│  (modal open, form      Keep it in the component               │
│   values, tab index)                                            │
└─────────────────────────────────────────────────────────────────┘
```

**In words:** state lives in four layers. URL state (filters, search, tab) is
read with `useSearchParams`. Server data (products, posts, orders, profiles) is
~~fetched and cached by TanStack Query~~ fetched by each screen through the API
modules (`entities` and the others in `lib/api`) in an effect and kept in
`useState`; nothing caches it between screens. Five screens use TanStack Query,
the rule for new screens (see [Server State](#server-state)). App-wide client state uses React Context
plus one Zustand store: `AuthContext` is the source of truth for the signed-in
user, and `CartContext` wraps the Zustand cart slice. Short-lived UI state
(open modals, form values) stays in the component with `useState`/`useReducer`.

---


## The Zustand store (`frontend-next/store/`)

The app also has one Zustand store, `useAppStore` in `store/index.ts`, built
from five slices: `authSlice`, `cartSlice`, `feedSlice`,
`notificationsSlice` and `bookmarksSlice`.

| Slice | Used by | Notes |
|---|---|---|
| cart | `lib/CartContext.tsx` (the `useCart()` API reads it through selectors) | Components use `useCart()`, not the store directly |
| bookmarks | `components/ui/BookmarkButton.tsx`, `views/Bookmarks.tsx`, `AppLayout.tsx` (hydrates once) | Saved IDs for instant toggle state |
| auth | **Nothing in the app** reads it | Persisted to `sessionStorage` under `nodbusiness-auth` (`user`, `isAuthenticated`) |
| feed, notifications | Not used by current screens | Transient, not persisted |

**Where auth truth lives:** `lib/AuthContext.tsx` (`useAuth()`), which loads
the user from the API and handles the silent refresh. The access token lives
only in memory in `lib/api/client.ts`. Do not read the user from the store's
auth slice: it is not kept in sync with `AuthContext`. Removing the unused
auth, feed and notifications slices (and the `sessionStorage` copy of the
user) is tracked as an open owner decision in `docs/DOCUMENTATION_AUDIT.md` (DOC-067).

When to use the store: shared client state that many unrelated components
toggle (cart lines, bookmark IDs). Server data does not belong in the store: see [Server State](#server-state).

## Auth State (`AuthContext`)

**Location:** `frontend-next/lib/AuthContext.tsx`

```tsx
const { user, isAuthenticated, authChecked, logout, refreshUser } = useAuth()
```

| Field | Type | Description |
|---|---|---|
| `user` | `Record<string,unknown> \| null` | Current user object from `/api/auth/me` |
| `isAuthenticated` | `boolean` | True when user is loaded and valid |
| `authChecked` | `boolean` | True once auth check completes (success or failure) |
| `isLoadingAuth` | `boolean` | True while the first check runs, but set to `false` after a 4 s grace period (`AUTH_LOADING_UI_TIMEOUT_MS`) even if the check is still running, so a slow API cannot block public pages. Use `authChecked` to know whether the check has finished |
| `logout(redirectTo?)` | `function` | Clears token and redirects |
| `refreshUser()` | `function` | Re-fetches `/api/auth/me` |

**Important:**
- Wait for `authChecked === true` before making auth-dependent decisions
- `AppLayout` redirects to `/login` when `authChecked && !isAuthenticated`
- `!authChecked` means "not known yet", never "signed out". Restoring a
  returning user's session through `/api/auth/refresh` can take seconds while
  the API wakes up. Until it finishes, `AppLayout` shows neutral placeholders
  in the header, sidebar and drawer, with no Sign in / Join prompts and no
  account controls. Sign-in-only pages keep the spinner until the check
  finishes; public pages (`isGuestBrowsablePath`) render after the grace
  period. Test: `frontend-next/test/layout/authPendingShell.test.tsx`.
- Never call `auth.me()` directly in components — always use `useAuth()`

---

## Cart State (`CartContext`)

**Location:** `frontend-next/lib/CartContext.tsx`

```tsx
const { cart, addItem, removeItem, updateQty, clearCart, loading } = useCart()
```

| Field | Type | Description |
|---|---|---|
| `cart.items` | `Array` | Cart line items with product details |
| `cart.total` | `number` | Total price |
| `cart.count` | `number` | Number of items (shown in header badge) |
| `loading` | `boolean` | True while cart API call is in flight |

**Important:**
- `CartProvider` is inside `AuthProvider` — cart re-fetches automatically after auth resolves
- Use `addItem(productId, quantity)` for add-to-cart — it handles the API call and refresh

---

## Server State

### How it works today (checked 2026-12-21, audit NB-101)

Screens call an API module in an effect and keep the answer in `useState`,
with their own loading and error state:

```tsx
const [products, setProducts] = useState<Product[]>([])
const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')

useEffect(() => {
  let current = true                       // ignore an answer that arrives late
  setStatus('loading')
  entities.Product.filter({ seller_id: userId })
    .then((rows) => { if (current) { setProducts(rows); setStatus('ready') } })
    .catch(() => { if (current) setStatus('error') })
  return () => { current = false }
}, [userId])
```

Rules for this pattern:

- Go through `lib/api` (never a bare `fetch`): it adds the token, the silent
  refresh and the busy-service handling.
- Show loading, error (with Retry) and empty as three different states; a
  failed request is never shown as an empty list (NB-324).
- Ignore late answers when the inputs change, as above.
- After a change, update the list from the response or load it again.

`QueryClientProvider` is mounted in `app/providers.tsx`. Since 2026-12-22 these
screens use `useQuery`: Hashtag page, Account standing, Referral, price alerts
in Bookmarks, and the admin Scorecard. Copy `views/AccountStanding.tsx` for a
simple list and `views/HashtagFeed.tsx` for a list that changes after an action.

### New screens: TanStack Query (accepted 2026-12-21, NB-090)

**Location:** `frontend-next/lib/query-client.ts`

~~All API data should be fetched with `useQuery` or `useMutation`. Never store API responses in `useState` directly.~~
A new screen that shares server data with others, or reloads it often, should
use `useQuery` / `useMutation`. Existing screens move when they are changed for
another reason; there is no big-bang rewrite (`project-brain/DECISIONS.md`,
2026-12-21, batch 25).

**Whose data it is.** Put the person's id in the key (`['referral', user?.id]`).
The whole cache is also emptied when the signed-in person changes and when "Real
users only" is switched (`clearOnViewerChange` in `lib/query-client.ts`), so one
person never sees what another loaded. In tests, render with
`test/utils/renderWithQuery.tsx`.

```tsx
// Fetch a list
const { data: products, isLoading } = useQuery({
  queryKey: ['products', { seller_id: user.id }],
  // import { entities } from '@/lib/api/entities';
  queryFn: () => entities.Product.filter({ seller_id: user.id }),
  enabled: !!user,
})

// Mutate
const createProduct = useMutation({
  mutationFn: (data) => entities.Product.create(data),
  onSuccess: () => {
    queryClient.invalidateQueries({ queryKey: ['products'] })
    toast.success('Product created!')
  },
  onError: (err) => toast.error(apiErrorMessage(err, 'Failed to create product')),
})
```

**Reading API errors:** `@/api/client` (and `entities`, which uses it) rejects
with the response **body** itself plus the HTTP `status` — not an axios error —
so `err.response?.data` is always `undefined`. Use `apiErrorMessage(err, fallback)`
from `@/lib/apiErrorMessage` for the message to show, and `apiErrorBody(err)` when
branching on a machine code (e.g. `body?.error === 'business_profile_required'`).
Both also accept raw axios errors.

**Query key conventions** (for screens that use TanStack Query):

| Data | Query key |
|---|---|
| All products | `['products']` |
| User's products | `['products', { seller_id: userId }]` |
| Single product | `['products', productId]` |
| All orders | `['orders']` |
| User's orders | `['orders', { buyer_id: userId }]` |
| Notifications | `['notifications']` |
| Cart | Managed by `CartContext` directly |

---

## Real-Time Updates (Socket.IO)

**Location:** `frontend-next/lib/socket.ts`

Socket.IO runs inside `AppLayout` and updates state in real-time:

```tsx
// AppLayout.tsx
connectSocket()
const s = getSocket()
s.on('new_notification', (notif) => {
  setUnreadCount(c => c + 1)
  toast(notif.title, { ... })
})

// For messages — in the chat view: add the message to the screen's own state
s.on('new_message', (msg) => {
  setMessages((old) => (old.some((m) => m.id === msg.id) ? old : [...old, msg]))
})
```

**Socket events emitted by the backend:**
- `new_notification` — sent to `user:{userId}` room
- `new_message` — sent to `conv:{conversationId}` room
- All others, with their contents: [SOCKET_EVENTS.md](../backend/SOCKET_EVENTS.md)

---

## What NOT to Do

```tsx
// ❌ Don't call fetch directly, or drop loading, errors and late answers
const [products, setProducts] = useState([])
useEffect(() => {
  fetch('/api/products').then(r => r.json()).then(setProducts)
}, [])

// ✅ Use an API module with loading and error state (see "Server State"),
//    or useQuery on a new screen

// ❌ Don't call auth.me() directly in components
const [user, setUser] = useState(null)
useEffect(() => { auth.me().then(setUser) }, [])

// ✅ Use useAuth()
const { user } = useAuth()

// ❌ Don't store server data in context
const [allProducts, setAllProducts] = useState([])
// Keep it in the screen that shows it (or in TanStack Query), not context

// ❌ Don't use Redux for this project
// The layers above are enough
```

## API errors when the service is busy and shared flag checks (18 Dec 2026)

- `lib/api/client.ts` turns an edge challenge (`cf-mitigated: challenge`) or an
  HTML 429/502/503/504 page into `{ error, code: 'SERVICE_BUSY', status }`, so
  screens that show `err.error` show a readable message. A GET is retried once
  after 1.5–3 seconds (or a `Retry-After` of 10 seconds or less); POST, PUT,
  PATCH and DELETE never are. `isServiceBusy()` is true for 30 seconds after
  such an answer, and `nb:service-busy` is fired once per period.
- `components/GlobalErrorReporter.tsx` sends no reports during that period,
  never reports a `SERVICE_BUSY` rejection, and reports API errors by message.
- `lib/useFeatureFlag.ts` keeps one answer per flag for five minutes and reuses
  a check already on its way (`fetchFeatureFlag`). Answers are dropped when the
  signed-in person changes: `storeToken`/`clearToken` fire `nb:viewer-changed`
  only when the token's `sub` changes. Flags only decide what is shown; the
  server enforces any flag that guards data.

