/**
 * scripts/api-schemas.js — Typed request and response bodies of the priority
 * operations (audit NB-111, NB-182), merged into docs/backend/openapi.json by
 * generate-api-docs.js. Every other operation gets its field names and status
 * codes from its source (api-handler-facts.js), without types.
 *
 * Checked by:
 * - __tests__/openapi.test.ts: every operation here exists, and every field its
 *   handler reads is described;
 * - test/db/apiContract.db.test.js: real answers match, field by field.
 *
 * To describe one more operation: add it to OPERATIONS, run `npm run docs:api`
 * and add a call to the contract test.
 */

// ── Short names for JSON Schema ──────────────────────────────────────────────
const d = (schema, description) => ({ ...schema, description });
const nul = (schema) => ({ ...schema, type: [].concat(schema.type, 'null'), ...(schema.enum ? { enum: [...schema.enum, null] } : {}) });
const text = { type: 'string' };
const int = { type: 'integer' };
const num = { type: 'number' };
const bool = { type: 'boolean' };
const uuid = { type: 'string', format: 'uuid' };
const time = { type: 'string', format: 'date-time' };
const day = { type: 'string', format: 'date' };
const decimal = d({ type: 'string', pattern: '^-?\\d+(\\.\\d+)?$' }, 'Decimal number as text, so no digits are lost.');
const oneOf = (...values) => ({ type: 'string', enum: values });
const list = (items) => ({ type: 'array', items });
const ref = (name) => ({ $ref: `#/components/schemas/${name}` });
/** Object schema. Every property is always present unless its name is in `optional`. */
const obj = (properties, optional = []) => ({ type: 'object', required: Object.keys(properties).filter((k) => !optional.includes(k)), properties });
/** Request body: only the names in `required` must be sent. */
const body = (required, properties) => ({ type: 'object', ...(required.length ? { required } : {}), properties });
const both = (...schemas) => ({ allOf: schemas });

const currency = oneOf('ETB', 'USD');
const orderStatus = oneOf('pending', 'paid', 'confirmed', 'processing', 'shipped', 'delivered', 'completed', 'cancelled', 'disputed',
  'payment_failed', 'refunded', 'return_requested', 'return_approved', 'awaiting_payment', 'payment_reported', 'expired', 'requested');
const paidTier = oneOf('normal', 'premium', 'pro');

const contactFields = {
  buyer_name: d(text, 'At most 200 characters.'), buyer_phone: text, buyer_email: { type: 'string', format: 'email' },
  delivery_address: text, notes: text, partnership_code: d(text, 'share_code of the partnership whose storefront brought the buyer.'),
};
const lineInput = body(['product_id'], { product_id: uuid, variant_id: uuid, quantity: d(int, 'Default 1.') });
const checkoutChoices = {
  coupon_code: text, delivery_method: oneOf('pickup', 'delivery'), delivery_zone_id: d(uuid, 'Needed when delivery_method is delivery.'),
};
const idempotency = {
  name: 'Idempotency-Key', in: 'header', required: false, schema: { type: 'string', minLength: 8, maxLength: 128 },
  description: 'Send the same key when retrying, so the order is placed once. Guests: at least 32 characters.',
};

const SCHEMAS = {
  Success: obj({ success: bool }),
  Message: obj({ message: text }),
  SignedIn: d(obj({
    access_token: d(text, 'Send as "Authorization: Bearer <token>". Valid for 15 minutes; renew with POST /api/auth/refresh.'),
    onboarding_mode: nul(oneOf('demo', 'real')), is_demo: bool,
  }, ['onboarding_mode']), 'The refresh token is set as an HttpOnly cookie, not returned here.'),
  SignInResult: d({
    type: 'object',
    properties: {
      access_token: text, onboarding_mode: nul(oneOf('demo', 'real')), is_demo: bool,
      mfa_required: d(bool, 'true: no token yet. Finish with POST /api/auth/mfa/verify.'), mfa_token: text, methods: list(oneOf('totp', 'recovery_code')),
    },
  }, 'Either a signed-in answer (access_token, onboarding_mode, is_demo) or, for an account with two-factor sign-in, mfa_required with mfa_token and methods.'),
  AccessToken: obj({ access_token: text, demo: bool, track: int }, ['demo', 'track']),
  Me: obj({
    id: uuid, email: text, full_name: nul(text), role: text, is_verified: bool, is_demo: bool, onboarding_mode: nul(oneOf('demo', 'real')),
    created_at: time, avatar_url: nul(text), cover_url: nul(text),
    needs_age_confirmation: d(bool, 'true: most routes answer 403 until POST /api/auth/confirm-age.'), age_restricted: bool,
    has_wallet_balance: bool, demo_track: nul(int), demo_session_active: bool, demo_session_anonymous: bool, demo_expires_at: nul(time), demo_workspace_available: bool, has_business: bool,
  }),

  OrderItem: obj({ product_id: nul(uuid), variant_id: nul(uuid), title: text, variant_label: nul(text), quantity: int, unit_price: num, line_total: num }),
  Pricing: obj({
    currency: text, items: list(ref('OrderItem')), subtotal: num, coupon_code: nul(text), discount: num,
    delivery_method: nul(oneOf('pickup', 'delivery')), delivery_zone: nul(text), delivery_fee: num, total: num,
  }),
  Order: d(obj({
    id: uuid, product_id: nul(uuid), product_title: text, listed_price_text: nul(text), quantity: int, unit_price: nul(decimal), total_price: decimal,
    currency: text, status: orderStatus, buyer_name: nul(text), delivery_address: nul(text), notes: nul(text),
    payment_reference: nul(text), has_receipt: bool, payment_reported_at: nul(time), payment_confirmed_at: nul(time), payment_expires_at: nul(time),
    created_at: time, updated_at: time, business_id: nul(uuid),
    room_type_id: nul(uuid), check_in: nul(day), check_out: nul(day), nights: nul(int), guests: nul(int), rooms: nul(int),
    subtotal: nul(decimal), discount_amount: decimal, coupon_code: nul(text), delivery_method: nul(oneOf('pickup', 'delivery')), delivery_zone_name: nul(text), delivery_fee: decimal,
    variant_label: nul(text), item_count: int, product_type: d(text, 'What was ordered: a product, or a room, tour, appointment, class, gift and so on.'),
    appointment_service_id: nul(uuid), starts_at: nul(time), ends_at: nul(time), party_size: nul(int), no_show: bool, deposit_amount: nul(decimal), staff_name: nul(text),
    ready_at: nul(time), event_date: nul(text), guest_count: nul(int), tour_departure_id: nul(uuid),
    meeting_mode: nul(oneOf('in_person', 'phone', 'video')), budget_text: nul(text), needed_by: nul(day),
    class_id: nul(uuid), waitlisted: bool, learner_name: nul(text), learner_age: nul(text), learner_birth_date: nul(day), start_term: nul(text), guardian_consent_at: nul(time), series_id: nul(uuid),
    transport_details: nul({ type: 'object' }), job_details: nul({ type: 'object' }), amount: nul(num), unit: nul(text), deliveries: nul(int),
    gift_offer_id: nul(uuid), gift_recipient_name: nul(text),
    items: list(ref('OrderItem')),
  }, ['items']), 'An order paid to the seller directly. Fields that belong to another kind of order are null.'),
  PaymentAccount: obj({ id: uuid, method: oneOf('bank', 'mobile_money', 'other'), provider_name: text, account_name: text, account_number: text, instructions: nul(text) }),
  OrderBusiness: d(nul(obj({
    id: uuid, business_name: text, business_logo_url: nul(text), business_contact_phone: nul(text), business_contact_email: nul(text), business_address: nul(text),
    pickup_address: d(nul(text), 'Only in answers about an order that exists.'),
  }, ['pickup_address'])), 'Contact fields the business does not show publicly are null.'),
  OrderAnswer: obj({ order: ref('Order'), gift_code_issued: bool }, ['gift_code_issued']),
  PlacedOrder: obj({
    order: ref('Order'), pricing: ref('Pricing'), access_token: d(text, 'Opens this order without signing in. Keep it private.'), order_url: text,
    business: ref('OrderBusiness'), payment_accounts: list(ref('PaymentAccount')),
  }),
  OrderByLink: obj({
    order: ref('Order'), business: ref('OrderBusiness'), payment_accounts: list(ref('PaymentAccount')), receipt_uploads: d(bool, 'Whether a receipt photo can be uploaded.'),
    gift: nul({ type: 'object' }),
  }, ['gift']),
  CheckoutInfo: obj({
    business: ref('OrderBusiness'), payment_accounts: list(ref('PaymentAccount')), payment_window_days: int,
    features: obj({ coupons: bool, variants: bool, delivery: bool, multi_item: bool }),
    delivery: nul(obj({ pickup: bool, zones: list(obj({ id: uuid, name: text, fee: num, free_over: nul(num), eta_text: nul(text) })) })),
    options: list(obj({ id: uuid, name: text, value: text, price: nul(num), in_stock: bool })),
  }),

  CartLine: obj({ id: uuid, user_id: uuid, product_id: uuid, variant_id: nul(uuid), quantity: int, created_at: time, updated_at: time }),
  Cart: obj({
    items: list(both(ref('CartLine'), obj({
      title: text, price: nul(decimal), currency: text, images: nul(d(text, 'JSON list of image addresses, as text.')), stock: nul(int), seller_id: uuid, business_id: nul(uuid), shop_name: nul(text),
    }))),
    total: num, count: d(int, 'Number of lines, not of pieces.'),
  }),
  Coupon: obj({
    id: uuid, seller_id: uuid, code: text, discount_type: oneOf('percentage', 'fixed'), discount_value: decimal, min_order: nul(decimal),
    usage_limit: nul(int), usage_count: int, expires_at: nul(time), is_active: bool, created_at: time, updated_at: time,
  }),
  ReturnRequest: obj({
    id: uuid, order_id: uuid, buyer_id: uuid, seller_id: uuid, reason: text, details: nul(text), images: nul(text),
    status: oneOf('pending', 'approved', 'rejected', 'refunded'), refund_amount: nul(decimal), resolved_at: nul(time), created_at: time, updated_at: time,
  }),
  ReturnInList: both(ref('ReturnRequest'), obj({
    product_title: text, total_price: decimal, currency: text, payment_provider: nul(text), order_status: orderStatus, buyer_name: nul(text),
  })),

  Conversation: obj({
    id: uuid, type: oneOf('dm', 'group', 'channel'), name: nul(text), description: nul(text), avatar_url: nul(text), admin_id: nul(uuid), business_id: nul(uuid),
    participant_ids: d(text, 'JSON list of user ids, as text.'), participant_names: nul(d(text, 'JSON list, as text.')),
    last_message: nul(text), last_message_at: nul(time), created_at: time, updated_at: time,
  }),
  ConversationInList: both(ref('Conversation'), obj({
    business_name: nul(text), business_logo: nul(text), is_business_side: nul(bool),
    my_role: oneOf('admin', 'member'), last_read_at: nul(time), accepted_at: nul(time), muted_until: nul(time), archived_at: nul(time),
    is_request: bool, muted: bool, last_message_id: nul(uuid), last_message_sender_id: nul(uuid), last_message_type: nul(text), unread_count: int,
    other_user_id: nul(uuid), other_name: nul(text), other_avatar: nul(text), other_last_delivered_at: nul(time),
    other_last_read_at: d(nul(time), 'null unless both people allow read receipts.'),
  })),
  ChatMessage: obj({
    id: uuid, conversation_id: uuid, sender_id: uuid, sender_name: nul(text), content: d(text, 'Text; for a photo, a link that expires at media_expires_at.'),
    type: oneOf('text', 'image', 'file', 'product', 'order_update', 'context'), created_at: time, updated_at: time, edited: bool, reply_to_id: nul(uuid),
    reactions: d({ type: 'object' }, 'Emoji → list of user ids.'), metadata: nul({ type: 'object' }),
    media_expires_at: time, media_unavailable: bool,
    removed_at: nul(time), removed_by: nul(uuid), removal_reason: nul(text),
    search_vector: { ...nul(text), deprecated: true, description: 'Internal search data. Do not use; it will be removed in the next API version (TD-038).' },
  }, ['media_expires_at', 'media_unavailable', 'search_vector']),

  Partnership: obj({
    id: uuid, business_id: uuid, business_owner_id: uuid, profile_owner_id: uuid, commission_rate: d(decimal, 'A fraction as text: "0.0500" is 5%.'),
    status: oneOf('pending', 'active', 'declined', 'terminated'), share_code: text, starts_at: time, ends_at: time, accepted_at: nul(time), ended_at: nul(time), created_at: time,
  }),
  PartnershipInList: both(ref('Partnership'), obj({ business_name: text, business_logo_url: nul(text), profile_owner_name: nul(text), product_count: int })),
  PartnerCommission: obj({
    id: uuid, partnership_id: uuid, order_id: uuid, profile_owner_id: uuid, business_owner_id: uuid, eligible_gross: decimal, rate: decimal, amount: decimal, currency: text,
    status: oneOf('earned', 'paid', 'reversed'), created_at: time, updated_at: time, product_title: text, business_name: text, adjustment_count: int, adjustment_delta: decimal,
  }),
  PartnerPayout: obj({
    id: uuid, partnership_id: uuid, profile_owner_id: uuid, business_owner_id: uuid, currency: text, amount: decimal, payment_reference: nul(text), recorded_by: uuid,
    paid_at: time, created_at: time, business_name: text, profile_owner_name: nul(text), order_count: int,
  }),

  Plan: obj({
    tier: oneOf('freemium', 'normal', 'premium', 'pro'), label: text, interval: text, prices: obj({ ETB: nul(num), USD: nul(num) }),
    yearlyPrices: obj({ ETB: nul(num), USD: nul(num) }), closed: d(bool, 'No longer sold.'),
    currencyAvailability: obj({ ETB: bool, USD: bool }), features: list(text), comingSoon: list(text),
    limits: d(obj({ maxShowrooms: nul(int), maxItems: nul(int) }), 'null: no limit.'),
    providers: obj({ ETB: nul(oneOf('chapa', 'stripe')), USD: nul(oneOf('stripe')) }), prepayMonths: list(int), testMode: obj({ ETB: bool, USD: bool }),
    pricingCurrencies: list(currency), contactRequired: bool,
  }, ['interval', 'yearlyPrices', 'closed', 'currencyAvailability', 'comingSoon', 'limits', 'providers', 'prepayMonths', 'testMode', 'pricingCurrencies', 'contactRequired']),
  MySubscription: obj({
    tier: oneOf('freemium', 'normal', 'premium', 'pro'), status: oneOf('active', 'cancelled', 'past_due', 'trialing', 'unsubscribed'), currency: nul(currency), businessId: nul(uuid),
    current_period_end: nul(time), current_period_start: nul(time), billing_provider: nul(text), cancel_at_period_end: bool, product_count: int,
    storage_used_bytes: d(text, 'Whole number as text.'),
    free_site_since: nul(time), enterprise_until: nul(time), item_count: d(int, 'Products and bookable services together.'),
    first_seller_prices: d(nul(obj({ premium: num, pro: num, until: text })), 'The lower ETB prices this business keeps from before, or null.'),
  }, ['free_site_since', 'enterprise_until', 'item_count', 'first_seller_prices', 'current_period_start', 'billing_provider', 'cancel_at_period_end', 'product_count', 'storage_used_bytes']),
  PlanPayment: obj({
    id: uuid, kind: oneOf('new', 'renewal', 'upgrade'), tier: paidTier, months: int, amount: decimal, currency, status: oneOf('pending', 'paid', 'failed', 'expired'),
    provider: oneOf('chapa', 'telebirr', 'stripe'), receipt_number: nul(text), checkout_url: nul(text), period_start: nul(time), period_end: nul(time), paid_at: nul(time), created_at: time,
  }),
};

const SIGNED_IN = { 200: ref('SignedIn') };
const ORDER = { 200: ref('OrderAnswer') };
const reportPayment = {
  summary: 'Buyer says the order is paid',
  request: body([], { payment_reference: d(text, 'Transaction number, at most 120 characters.'), receipt: d({ type: 'string', format: 'binary' }, 'Photo of the receipt (multipart/form-data only).') }),
  requestType: 'multipart/form-data', responses: ORDER,
};

const OPERATIONS = {
  // ── Sign-up and sign-in ────────────────────────────────────────────────────
  'POST /api/auth/register': {
    summary: 'Create an account (18 or older); a 6-digit code is emailed',
    request: body(['email', 'password', 'date_of_birth', 'accepted_terms_version'], {
      email: { type: 'string', format: 'email' }, password: d(text, '8–128 characters, not a common password.'), full_name: d(text, 'At most 100 characters.'),
      date_of_birth: d(day, 'Checked, never stored in full.'), accepted_terms_version: d(text, 'Must equal the current Terms version.'),
    }),
    responses: { 201: ref('Message') },
  },
  'POST /api/auth/verify-otp': { summary: 'Finish sign-up with the emailed code', request: body(['email', 'otpCode'], { email: text, otpCode: text }), responses: SIGNED_IN },
  'POST /api/auth/login': { summary: 'Sign in with email and password', request: body(['email', 'password'], { email: text, password: text }), responses: { 200: ref('SignInResult') } },
  'POST /api/auth/refresh': { summary: 'New access token from the refresh cookie', responses: { 200: ref('AccessToken') } },
  'POST /api/auth/logout': { summary: 'Sign out on this device', responses: { 200: obj({ success: bool, demo_ended: bool }, ['demo_ended']) } },
  'GET /api/auth/me': { summary: 'The signed-in account', responses: { 200: ref('Me') } },
  'POST /api/auth/forgot-password': { summary: 'Email a reset link (same answer whether or not the account exists)', request: body(['email'], { email: text }), responses: { 200: ref('Message') } },
  'POST /api/auth/reset-password': { summary: 'Set a new password from the emailed link', request: body(['token', 'password'], { token: text, password: text }), responses: { 200: ref('Message') } },
  'PUT /api/auth/change-password': { summary: 'Change the password', request: body(['current_password', 'new_password'], { current_password: text, new_password: text }), responses: { 200: ref('Message') } },

  // ── Buying from a seller ───────────────────────────────────────────────────
  'GET /api/direct-orders/checkout-info': {
    summary: 'Who the buyer pays, and which checkout choices exist', query: { product_id: uuid, showroom_id: uuid, business_id: uuid, seller_id: uuid },
    responses: { 200: ref('CheckoutInfo') },
  },
  'POST /api/direct-orders/quote': {
    summary: 'Full price before ordering; stores nothing',
    request: body([], { product_id: uuid, variant_id: uuid, quantity: int, items: d(list(lineInput), 'Instead of product_id, for a cart from one shop.'), ...checkoutChoices }),
    responses: { 200: ref('Pricing') },
  },
  'POST /api/direct-orders/': {
    summary: 'Order one product', parameters: [idempotency],
    request: body(['product_id', 'buyer_name', 'buyer_phone', 'buyer_email'], { product_id: uuid, variant_id: uuid, quantity: int, ...checkoutChoices, ...contactFields }),
    responses: { 201: ref('PlacedOrder') },
  },
  'POST /api/direct-orders/cart': {
    summary: 'Order several products from one shop', parameters: [idempotency],
    request: body(['items', 'buyer_name', 'buyer_phone', 'buyer_email'], { items: list(lineInput), ...checkoutChoices, ...contactFields }),
    responses: { 201: ref('PlacedOrder') },
  },
  'GET /api/direct-orders/link/:token': { summary: 'Open an order with its private link', responses: { 200: ref('OrderByLink') } },
  'GET /api/direct-orders/:id/items': { summary: 'Line items of an order', responses: { 200: obj({ items: list(ref('OrderItem')) }) } },
  'POST /api/direct-orders/link/:token/report-payment': reportPayment,
  'POST /api/direct-orders/:id/report-payment': reportPayment,
  'POST /api/direct-orders/:id/confirm-payment': { summary: 'Seller confirms the money arrived', responses: ORDER },
  'POST /api/direct-orders/:id/reject-payment': { summary: 'Seller has not received the money', responses: ORDER },

  // ── Cart, coupons, returns ─────────────────────────────────────────────────
  'GET /api/cart/': { summary: 'The cart', responses: { 200: ref('Cart') } },
  'POST /api/cart/add': { summary: 'Add to the cart', request: body(['product_id'], { product_id: uuid, quantity: d(int, 'Default 1. Added to what is already in the cart.') }), responses: { 201: ref('CartLine') } },
  'PUT /api/cart/:itemId': { summary: 'Change a quantity', request: body(['quantity'], { quantity: int }), responses: { 200: ref('CartLine') } },
  'DELETE /api/cart/:itemId': { summary: 'Remove one line', responses: { 200: ref('Success') } },
  'DELETE /api/cart/': { summary: 'Empty the cart', responses: { 200: ref('Success') } },
  'POST /api/coupons/': {
    summary: 'Create a coupon', request: body(['code', 'discount_type', 'discount_value'], {
      code: d(text, '2–40 letters, digits, - or _.'), discount_type: oneOf('percentage', 'fixed'), discount_value: num, min_order: num, usage_limit: int, expires_at: time,
    }),
    responses: { 201: ref('Coupon') },
  },
  'GET /api/coupons/mine': { summary: 'My coupons', responses: { 200: list(ref('Coupon')) } },
  'POST /api/coupons/validate': {
    summary: 'Check a coupon', request: body(['code', 'seller_id'], { code: text, seller_id: uuid, order_total: num }),
    responses: { 200: obj({ valid: bool, code: text, discount: num }) },
  },
  'PATCH /api/coupons/:id/toggle': { summary: 'Pause or restart a coupon', responses: { 200: ref('Coupon') } },
  'DELETE /api/coupons/:id': { summary: 'Delete a coupon', responses: { 200: ref('Success') } },
  'GET /api/returns/': { summary: 'My return requests (as the buyer, or role=seller)', query: { role: oneOf('seller') }, responses: { 200: list(ref('ReturnInList')) } },
  'GET /api/returns/seller': { summary: 'Return requests for my orders', responses: { 200: list(ref('ReturnInList')) } },
  'POST /api/returns/': { summary: 'Ask for a return', request: body(['order_id', 'reason'], { order_id: uuid, reason: text, details: text }), responses: { 201: ref('ReturnRequest') } },
  'PUT /api/returns/:id/approve': {
    summary: 'Seller accepts a return; the seller sends the money back themselves', request: body([], { refund_amount: d(num, 'Default: the order total.') }),
    responses: { 200: obj({ success: bool, status: text, refund_amount: num, refund_processed: d(bool, 'Always false: Nodbusiness does not move money.') }) },
  },

  // ── Messages ───────────────────────────────────────────────────────────────
  'GET /api/messages/conversations': {
    summary: 'My chats', query: { box: oneOf('chats', 'business', 'requests', 'archived', 'all'), business_id: uuid },
    responses: { 200: list(ref('ConversationInList')) },
  },
  'POST /api/messages/conversations/find-or-create': {
    summary: 'Open the chat with a person (200 when it exists, 201 when new)', request: body(['target_user_id'], { target_user_id: uuid }),
    responses: { 200: ref('Conversation'), 201: ref('Conversation') },
  },
  'PUT /api/messages/conversations/:id': { summary: 'Rename a group or change its picture', request: body([], { name: d(text, 'At most 100 characters.'), description: d(text, 'At most 500 characters.'), avatar_url: text }) },
  'GET /api/messages/conversations/:convId/messages': {
    summary: 'Messages of a chat, oldest first', query: { limit: d(int, '1–500, default 100.'), before: d(time, 'created_at of the oldest message you have.') },
    responses: { 200: list(ref('ChatMessage')) },
  },
  'POST /api/messages/conversations/:convId/messages': {
    summary: 'Send a message',
    request: body(['content'], { content: d(text, 'Text, or the reference from the attachments route for a photo.'), type: oneOf('text', 'image', 'file'), reply_to_id: uuid }),
    responses: { 201: ref('ChatMessage') },
  },
  'POST /api/messages/conversations/:id/read': { summary: 'Mark a chat as read', responses: { 200: obj({ last_read_at: time, last_delivered_at: time }) } },
  'GET /api/messages/unread-count': { summary: 'Badge numbers', responses: { 200: obj({ chats: int, messages: int, requests: int, business: int }) } },
  'PUT /api/messages/:id': { summary: 'Edit my text message (15 minutes)', request: body(['content'], { content: text }), responses: { 200: ref('ChatMessage') } },
  'DELETE /api/messages/:id': { summary: 'Delete my message for everyone (24 hours)', responses: { 200: ref('Success') } },

  // ── Partnerships ───────────────────────────────────────────────────────────
  'GET /api/profile-partnerships/mine': { summary: 'My partnerships, on either side', responses: { 200: obj({ partnerships: list(ref('PartnershipInList')) }) } },
  'POST /api/profile-partnerships/': {
    summary: 'A business invites a profile owner',
    request: body(['business_id', 'profile_owner_id', 'commission_rate', 'ends_at', 'product_ids'], {
      business_id: uuid, profile_owner_id: uuid, commission_rate: d(num, 'Percent: more than 0, at most 50.'), ends_at: d(time, 'Within one year.'), product_ids: list(uuid),
    }),
    responses: { 201: obj({ partnership: ref('Partnership') }) },
  },
  'PUT /api/profile-partnerships/:id/accept': { summary: 'Accept an invitation', responses: { 200: obj({ partnership: ref('Partnership') }) } },
  'PUT /api/profile-partnerships/:id/decline': { summary: 'Decline an invitation', responses: { 200: ref('Success') } },
  'PUT /api/profile-partnerships/:id/terminate': { summary: 'End a partnership', responses: { 200: ref('Success') } },
  'GET /api/profile-partnerships/my-commissions': {
    summary: 'Commissions I earned or owe',
    responses: { 200: obj({ commissions: list(ref('PartnerCommission')), totals: obj({ earnedByCurrency: { type: 'object' }, paidByCurrency: { type: 'object' } }) }) },
  },
  'GET /api/profile-partnerships/payouts': { summary: 'Recorded payouts', responses: { 200: obj({ payouts: list(ref('PartnerPayout')) }) } },

  // ── Plans ──────────────────────────────────────────────────────────────────
  'GET /api/subscriptions/plans': {
    summary: 'Plans, prices and limits',
    responses: { 200: obj({ freemium: ref('Plan'), normal_monthly: ref('Plan'), premium_monthly: ref('Plan'), pro_monthly: ref('Plan'), enterprise: ref('Plan') }) },
  },
  'GET /api/subscriptions/my': { summary: 'My business’s plan', query: { businessId: uuid, business_id: { ...uuid, description: 'Same as businessId.' } }, responses: { 200: ref('MySubscription') } },
  'POST /api/subscriptions/checkout': {
    summary: 'Start an ETB payment through Chapa',
    request: body(['plan'], { plan: paidTier, months: d(int, 'Default 1.'), business_id: d(uuid, 'Needed when you own more than one business.'), draft_id: d(uuid, 'Website draft to publish after paying.') }),
    responses: { 200: obj({ checkout_url: text, tx_ref: text, amount: num, currency: oneOf('ETB'), kind: oneOf('new', 'renewal', 'upgrade'), period_end: time }) },
  },
  'GET /api/subscriptions/payments': { summary: 'Payment history of a business', query: { businessId: uuid }, responses: { 200: obj({ businessId: uuid, payments: list(ref('PlanPayment')) }) } },

  // ── Fields read in a loop, which the source reader cannot see ──────────────
  'PUT /api/social/privacy': {
    summary: 'Change privacy settings',
    request: body([], {
      profile_visibility: oneOf('public', 'followers', 'private'), default_comment_policy: oneOf('everyone', 'followers', 'off'), message_policy: oneOf('everyone', 'followers', 'nobody'),
      presence_visibility: oneOf('everyone', 'nobody'), searchable: bool, show_reactions: bool, read_receipts: bool,
    }),
  },
  'PUT /api/social/mute/:userId': { summary: 'Mute a person', responses: { 200: obj({ muted: bool }) } },
  'DELETE /api/social/mute/:userId': { summary: 'Unmute a person', responses: { 200: obj({ muted: bool }) } },
  'PUT /api/social/restrict/:userId': { summary: 'Restrict a person', responses: { 200: obj({ restricted: bool }) } },
  'DELETE /api/social/restrict/:userId': { summary: 'Lift a restriction', responses: { 200: obj({ restricted: bool }) } },
};

module.exports = { SCHEMAS, OPERATIONS };
