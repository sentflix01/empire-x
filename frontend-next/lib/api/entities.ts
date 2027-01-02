/**
 * entities.ts — typed API layer for all backend entities.
 *
 * Real-time updates use Socket.IO events (see AppLayout.tsx + socket lib).
 * The old subscribe() polling pattern has been removed — TD-007.
 */
import client from './client';

type AnyRecord = Record<string, any>;
type FilterObj = AnyRecord;

export interface BaseEntity {
  id: string;
  created_at?: string;
  updated_at?: string;
  [key: string]: unknown;
}

export interface UserProfile extends BaseEntity {
  user_id: string;
  profile_type?: string;
  display_name?: string;
  full_name?: string;
  avatar_url?: string | string[];
  cover_url?: string | string[];
  cover_position?: string | null;
  bio?: string;
  headline?: string;
  location?: string;
  phone?: string;
  ticker_text?: string;
  ticker_type?: string;
  is_verified?: boolean;
  verification_type?: 'personal' | 'business' | 'creator' | 'official' | null;
  /** Sample (seeded) profile, shown with a Demo badge. */
  is_seed?: boolean;
  has_business_profile?: boolean;
  connection_count?: number;
  follower_count?: number;
  business_name?: string;
  business_category?: string;
  business_template?: string | string[];
  business_description?: string;
  business_contact_email?: string;
  business_contact_phone?: string;
  business_address?: string;
  business_theme_color?: string;
  business_logo_url?: string | string[];
  business_cover_url?: string | string[];
  business_cover_position?: string | null;
}

export interface Post extends BaseEntity {
  author_id: string;
  author_name?: string | null;
  author_avatar?: string | null;
  content?: string | null;
  image_url?: string | null;
  post_type?: string;
  /** Set when the author edited the text or photo. */
  edited_at?: string | null;
  poll_options?: string;
  poll_ends_at?: string;
  like_count?: number;
  comment_count?: number;
  view_count?: number;
  status?: string;
}

/** A product as /api/products returns it (the products table). */
export interface Product extends BaseEntity {
  seller_id?: string;
  business_id?: string | null;
  title?: string;
  /** Legacy alias some screens still read; the API sends `title`. */
  name?: string;
  description?: string | null;
  /** PostgreSQL NUMERIC: arrives as a decimal string ("100.00"). */
  price?: number | string | null;
  currency?: string;
  stock?: number | null;
  status?: string;
  view_count?: number;
  category?: string | null;
  /** Photos as JSON text. */
  images?: string | null;
  image_url?: string;
}

export interface Business extends BaseEntity {
  owner_id?: string;
  /** Map pin. Others get it rounded to about 1 km unless the address is public. */
  latitude?: number | string | null;
  longitude?: number | string | null;
  /** Average stars from verified customers (business_reviews) and how many reviewed. */
  average_rating?: number | string | null;
  review_count?: number | null;
  /** Earned rewards (components/business/Rewards.tsx): the customer level reached, and highly rated. */
  reward_customers?: number;
  reward_highly_rated?: boolean;
  business_name?: string;
  /** Older 9-value category (shop, course…), derived from the main category; kept for existing screens. */
  business_category?: string;
  /** Business type picker (lib/businessTaxonomy.ts): main category, subcategory key and type name. */
  business_main_category?: string | null;
  business_subcategory?: string | null;
  business_type?: string | null;
  business_template?: string | string[];
  business_theme_color?: string;
  business_contact_phone?: string;
  business_contact_email?: string;
  business_address?: string;
  business_description?: string;
  business_logo_url?: string | string[];
  business_cover_url?: string | string[];
  business_sections?: string;
  /** JSON text with the seven days of lib/openingHours.ts. */
  business_hours?: string | null;
  status?: string;
}

/** A business mini-website as /api/showrooms returns it (the showrooms table). */
export interface Showroom extends BaseEntity {
  owner_id: string;
  business_id?: string | null;
  title: string;
  description?: string | null;
  slug?: string | null;
  category?: string;
  template?: string | null;
  /** Section list as JSON text; read it with sectionList() (lib/showroomSectionsCodec.ts). */
  sections?: string | null;
  cover_image?: string | null;
  logo_url?: string | null;
  theme_color?: string | null;
  status: string;
  view_count?: number;
  expires_at?: string | null;
  image_url?: string;
}

/**
 * An order as GET /api/orders returns it (backend routes/orders.ts, clientOrder).
 * Money columns are PostgreSQL NUMERIC, which arrive as decimal strings.
 */
export interface Order extends BaseEntity {
  /** Agriculture & Farming audit F-002 to F-005: the amount in the item's unit (2.5 kg) and how many repeat deliveries. */
  amount?: number | null;
  unit?: string | null;
  deliveries?: number | null;
  buyer_id?: string | null;
  seller_id: string;
  business_id?: string | null;
  product_id?: string | null;
  product_title: string;
  product_type?: string;
  /** The product's photos (JSON text), joined in for the order card; null once the product is gone. */
  product_images?: string | null;
  quantity: number;
  unit_price?: number | string | null;
  total_price: number | string;
  currency: string;
  status: string;
  notes?: string | null;
  buyer_name?: string | null;
  buyer_phone?: string | null;
  buyer_email?: string | null;
  delivery_address?: string | null;
  payment_provider?: string | null;
  payment_reference?: string | null;
  payment_reported_at?: string | null;
  payment_confirmed_at?: string | null;
  payment_expires_at?: string | null;
  /** Shown instead of a price when the product had no fixed price ("Price on request"). */
  listed_price_text?: string | null;
  has_receipt?: boolean;
  /** Room bookings (migrate90): the stay, as calendar days YYYY-MM-DD. */
  room_type_id?: string | null;
  check_in?: string | null;
  check_out?: string | null;
  nights?: number | null;
  guests?: number | null;
  rooms?: number | null;
  created_at: string;
  updated_at?: string;
}

export interface Conversation extends BaseEntity {
  title?: string;
  participant_ids?: string[];
  updated_at?: string;
}

export interface Message extends BaseEntity {
  conversation_id?: string;
  sender_id?: string;
  content?: string;
  created_at?: string;
}

export interface Notification extends BaseEntity {
  user_id?: string;
  type?: string;
  read?: boolean;
  message?: string;
}

export interface Comment extends BaseEntity {
  post_id?: string;
  author_id?: string;
  content?: string;
}

export interface Story extends BaseEntity {
  author_id?: string;
  media_url?: string;
  expired_at?: string;
}

export interface Review extends BaseEntity {
  target_id?: string;
  author_id?: string;
  rating?: number;
  comment?: string;
}

export interface Save extends BaseEntity {
  target_id?: string;
  target_type?: string;
  user_id?: string;
}

export interface Follow extends BaseEntity {
  follower_id?: string;
  followee_id?: string;
}

/** One save (bookmark) of the signed-in seller's product: when, never who (GET /api/saves/my-products). */
export interface CurrencyAmount { currency: string; amount: number }

/** Business Analytics figures, counted by the server over every order of the signed-in seller. */
export interface SalesSummary {
  generated_at: string;
  /** False on Free: the charts, product list and daily figures are not sent. */
  full: boolean;
  /** Whether the report can be downloaded (Pro). */
  report: boolean;
  total_orders: number;
  /** Paid orders only, one entry per currency, the largest first. */
  revenue: CurrencyAmount[];
  by_status: Array<{ status: string; count: number }>;
  /** Seven Addis Ababa days ending today, `date` as YYYY-MM-DD. */
  last_7_days: Array<{ date: string; orders: number; saves: number; revenue: CurrencyAmount[] }>;
  product_count: number;
  product_views: number;
  product_saves: number;
  paid_product_orders: number;
  /** The most viewed products, at most 100. */
  products: Array<{ id: string; title: string; price: string | null; currency: string; stock: number; status: string; view_count: number; saves: number; orders: number }>;
  by_business: Array<{ business_id: string; products: number; views: number }>;
  recent_orders: Array<{ id: string; product_title: string; buyer_name: string | null; quantity: number; total_price: string; currency: string; status: string; created_at: string }>;
}

/** Throws when the figures cannot be loaded, so the page never shows zeros instead. */
export async function fetchSalesSummary(businessId?: string | null): Promise<SalesSummary> {
  const res = await client.get<SalesSummary>('/api/orders/sales-summary', { params: businessId ? { business_id: businessId } : {} });
  return res.data;
}

export interface Like extends BaseEntity {
  target_id?: string;
  target_type?: string;
  user_id?: string;
}

interface EntityApi<T extends AnyRecord = AnyRecord> {
  list(sort?: string, limit?: number): Promise<T[]>;
  filter(filterObj?: FilterObj, sort?: string, limit?: number): Promise<T[]>;
  filterPage(filterObj?: FilterObj, sort?: string, limit?: number, cursor?: string): Promise<{ items: T[]; nextCursor: string | null }>;
  get(id: string): Promise<T>;
  create(data: Partial<T> & AnyRecord): Promise<T>;
  update(id: string, data: Partial<T> & AnyRecord): Promise<T>;
  delete(id: string): Promise<{ success: true }>;
}

function buildEntityApi<T extends AnyRecord = AnyRecord>(path: string): EntityApi<T> {
  // Normalise response: some endpoints return a paginated envelope instead
  // of a plain array.
  // We unwrap it so all callers get a consistent T[].
  function unwrap(data: unknown): T[] {
    if (Array.isArray(data)) return data as T[];
    if (data && typeof data === 'object') {
      // Try common envelope keys in order
      for (const key of ['posts', 'products', 'items', 'data', 'results']) {
        const v = (data as Record<string, unknown>)[key];
        if (Array.isArray(v)) return v as T[];
      }
    }
    return [];
  }
  return {
    async list(sort = '-created_at', limit = 50) {
      const res = await client.get<T[]>(`/api/${path}`, { params: { sort, limit } });
      return unwrap(res.data);
    },
    async filter(filterObj: FilterObj = {}, sort = '-created_at', limit = 50) {
      const res = await client.get<T[]>(`/api/${path}`, { params: { ...filterObj, sort, limit } });
      return unwrap(res.data);
    },
    async filterPage(filterObj: FilterObj = {}, sort = '-created_at', limit = 24, cursor?: string) {
      const res = await client.get<unknown>(`/api/${path}`, {
        params: { ...filterObj, sort, limit, ...(cursor ? { cursor } : {}) },
      });
      const response = res.data;
      const cursorValue = response && typeof response === 'object' && !Array.isArray(response)
        ? (response as Record<string, unknown>).next_cursor
        : null;
      const nextCursor = typeof cursorValue === 'string' ? cursorValue : null;
      return { items: unwrap(response), nextCursor };
    },
    async get(id: string) {
      const res = await client.get<T>(`/api/${path}/${id}`);
      return res.data;
    },
    async create(data: AnyRecord) {
      const res = await client.post<T>(`/api/${path}`, data);
      return res.data;
    },
    async update(id: string, data: AnyRecord) {
      const res = await client.put<T>(`/api/${path}/${id}`, data);
      return res.data;
    },
    async delete(id: string) {
      await client.delete(`/api/${path}/${id}`);
      return { success: true as const };
    },
  };
}

const ConversationApi = {
  async list(sort = '-updated_at', limit = 30) {
    const res = await client.get('/api/messages/conversations', { params: { sort, limit } });
    return res.data;
  },
  async filter(filterObj: FilterObj = {}, sort = '-updated_at', limit = 30) {
    const res = await client.get('/api/messages/conversations', { params: { ...filterObj, sort, limit } });
    return res.data;
  },
  async get(id: string) {
    const res = await client.get(`/api/messages/conversations/${id}`);
    return res.data;
  },
  async create(data: AnyRecord) {
    const res = await client.post('/api/messages/conversations', data);
    return res.data;
  },
  async update(id: string, data: AnyRecord) {
    const res = await client.put(`/api/messages/conversations/${id}`, data);
    return res.data;
  },
  async delete() { return { success: true as const }; },
};

const MessageApi = {
  async list() { return []; },
  async filter(filterObj: FilterObj = {}) {
    if (filterObj.conversation_id) {
      const res = await client.get(
        `/api/messages/conversations/${filterObj.conversation_id}/messages`,
        { params: { limit: 100 } }
      );
      return res.data;
    }
    return [];
  },
  async get(_id: string) {
    // No GET /messages/:id endpoint on the backend — return null safely
    console.warn('MessageApi.get() is not supported by the backend');
    return null;
  },
  async create(data: AnyRecord) {
    const { conversation_id, ...rest } = data;
    const res = await client.post(`/api/messages/conversations/${conversation_id}/messages`, rest);
    return res.data;
  },
  async update(_id: string, _data: AnyRecord) {
    console.warn('MessageApi.update() is not supported by the backend');
    return null;
  },
  async delete(id: string) {
    await client.delete(`/api/messages/messages/${id}`);
    return { success: true as const };
  },
};

export const entities = {
  User:         buildEntityApi<UserProfile>('profiles'),
  UserProfile:  buildEntityApi<UserProfile>('profiles'),
  Post:         buildEntityApi<Post>('posts'),
  Product:      buildEntityApi<Product>('products'),
  Business:     buildEntityApi<Business>('businesses'),
  Showroom:     buildEntityApi<Showroom>('showrooms'),
  Order: {
    ...buildEntityApi<Order>('orders'),
    // GET /api/orders returns { orders: [...], next_cursor: ... } (keyset pagination)
    // — extract the array so consumers always get an array.
    async filter(filterObj: FilterObj = {}, sort = '-created_at', limit = 100): Promise<Order[]> {
      const res = await client.get(`/api/orders`, { params: { ...filterObj, sort, limit } });
      return Array.isArray(res.data) ? res.data : res.data?.orders ?? [];
    },
  },
  Conversation: ConversationApi,
  Message:      MessageApi,
  Notification: { ...buildEntityApi<Notification>('notifications') },
  Follow:       buildEntityApi<Follow>('profiles/follows'),
  Like: {
    async create(data: { target_id: string }) {
      const res = await client.post<Like>(`/api/posts/${data.target_id}/like`);
      return res.data;
    },
    async filter() { return [] as Like[]; },
    async list()   { return [] as Like[]; },
    async get()    { return null as null; },
    async update() { return null as null; },
    async delete() { return { success: true as const }; },
  },
  Comment: {
    async filter(filterObj: { post_id?: string } = {}, sort = '-created_at', limit = 50) {
      if (!filterObj.post_id) return [] as Comment[];
      const res = await client.get<Comment[]>(`/api/posts/${filterObj.post_id}/comments`, { params: { sort, limit } });
      return res.data;
    },
    /** The next page after `after`: top-level comments with their first replies, or one thread's replies with `parentId`. */
    async page(postId: string, { after, parentId, limit }: { after?: { id: string; created_at?: string }; parentId?: string; limit: number }) {
      const res = await client.get<Comment[]>(`/api/posts/${postId}/comments`, {
        params: { limit, ...(after ? { after: after.created_at, after_id: after.id } : {}), ...(parentId ? { parent_id: parentId } : {}) },
      });
      return res.data;
    },
    async create(data: { post_id: string; [key: string]: unknown }) {
      const { post_id, ...rest } = data;
      const res = await client.post<Comment>(`/api/posts/${post_id}/comments`, rest);
      return res.data;
    },
    async list()   { return [] as Comment[]; },
    async get()    { return null as null; },
    async update() { return null as null; },
    async delete() { return { success: true as const }; },
  },
  Story:   buildEntityApi<Story>('stories'),
  Review:  buildEntityApi<Review>('reviews'),
  Save:    buildEntityApi<Save>('saves'),
};
