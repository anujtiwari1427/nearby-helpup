const getApiBaseUrl = () => {
  if (import.meta.env.VITE_API_URL) {
    return import.meta.env.VITE_API_URL;
  }
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    const port = window.location.port;
    if (port === '5173' || port === '3000' || host === 'localhost' || host === '127.0.0.1') {
      return 'http://localhost:8000/api/v1';
    }
  }
  return 'https://nearby-helpup-backend-pq3w.onrender.com/api/v1';
};

const BASE_URL = getApiBaseUrl();

export class ApiError extends Error {
  readonly statusCode: number;
  constructor(message: string, statusCode: number) {
    super(message);
    this.statusCode = statusCode;
  }
}

// Keep old server responses free of the original fixtures during rollout.
function retired(value: any): boolean {
  return !!value && ['admin', 'alice', 'rohan', 'priyanshu'].includes(value.username)
    && value.email === value.username + '@helpup.com';
}

// Older recommendation responses omit the owner object. Match fixture content
// only for those records, without assuming that a user ID belongs to a demo.
const sampleRecords = new Map<string, string>([
  [
    "Scientific Calculator",
    "Need a Casio scientific calculator for tomorrow's engineering exam (10 AM to 1 PM). Will return immediately after the exam."
  ],
  [
    "Black Slim Blazer (Size M)",
    "Formal slim fit black blazer, perfect for college presentations, interviews or guest lectures. Only lend to people with trust score > 70."
  ],
  [
    "Principles of Physics Textbook",
    "Resnick Halliday Walker Walker (10th Edition). Looking to trade this for a computer networks or operating system textbook."
  ],
  [
    "Pack of 3 Novels",
    "Giving away 'To Kill a Mockingbird', 'The Alchemist', and '1984'. All in readable condition. Just come and pick them up!"
  ],
  [
    "React & Tailwind Tutoring",
    "Can help you set up Vite projects, understand hooks, state management, or responsive styling with Tailwind. 1-2 hours slots."
  ],
  [
    "Canon DSLR Camera Gimbal",
    "Looking for a camera stabilizer/gimbal for a weekend short film shoot. Happy to exchange books or pay a small rental fee."
  ],
  [
    "DTU Running Club",
    "A group of DTU student runners, organizing weekend runs and training together."
  ],
  [
    "Rohini Chess Alliance",
    "Weekly offline chess meetups and tournaments in Rohini sector 16/17."
  ],
  [
    "Robotics and AI Lab",
    "Discussing AI advancements, deep learning, coding bots and building hardware together."
  ],
  [
    "Weekend Morning Jog",
    "A steady 5km run starting from the DTU Main Gate up to Rohini Sector 16 Park. Walkers are also welcome!"
  ],
  [
    "Friendly Chess Blitz Tournament",
    "Quick chess tournament with prizes (coffee + donuts!). Bring your own chessboard if available."
  ]
]);

function available(item: any) {
  if (!item?.owner && !item?.creator && item?.description &&
      sampleRecords.get(item.title ?? item.name) === item.description) return false;
  return ![item, item?.owner, item?.creator, item?.user, item?.user1, item?.user2, item?.sender, item?.author].some(retired);
}

async function fetchApi(endpoint: string, options: RequestInit = {}) {
  const token = localStorage.getItem('token');
  const headers = new Headers(options.headers);
  if (token && !endpoint.startsWith('/auth/google/') && !headers.has('Authorization') && !['/auth/login','/auth/signup'].includes(endpoint)) {
    headers.set('Authorization', 'Bearer ' + token);
  }
  if (options.body && !headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  const controller = new AbortController();
  const cancel = () => controller.abort();
  const timer = setTimeout(cancel, 60000);
  if (options.signal?.aborted) cancel();
  options.signal?.addEventListener('abort', cancel);
  try {
    const response = await fetch(BASE_URL + endpoint, { ...options, headers, signal: controller.signal });
    if (response.status === 204) return {};
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      const detail = data?.detail;
      const message = typeof detail === 'string' ? detail : detail?.[0]?.msg;
      throw new ApiError(message || 'Request failed. Please try again.', response.status);
    }
    if (data === null) throw new ApiError('Service unavailable. Please retry.', 503);
    if (Array.isArray(data)) return data.filter(available);
    for (const key of ['recommended_listings', 'recommended_events', 'recommended_communities']) {
      if (Array.isArray(data[key])) data[key] = data[key].filter(available);
    }
    if (!available(data)) throw new ApiError('Account unavailable.', endpoint === '/auth/me' ? 401 : 404);
    return data;
  } catch (error) {
    if (error instanceof ApiError || options.signal?.aborted) throw error;
    throw new ApiError('Could not reach Nearby HelpUp. Please check your connection and retry.', 0);
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener('abort', cancel);
  }
}

export const api = {
  // Auth API
  auth: {
    googleBrowser: BASE_URL + '/auth/google/browser',
    googleConfig(signal: AbortSignal): Promise<{client_id: string | null}> {
      return fetchApi('/auth/google/config', { signal, cache: 'no-store' });
    },
    googleLogin(credential: string, mobile: boolean, password?: string): Promise<{access_token: string} | {code: string}> {
      return fetchApi('/auth/google/login', {
        method: 'POST', body: JSON.stringify({credential, mobile, password}),
      });
    },
    exchangeCode(code: string): Promise<{access_token: string}> {
      return fetchApi('/auth/google/exchange', { method: 'POST', body: JSON.stringify({code}) });
    },
    async login(username: string, password: string): Promise<{ access_token: string; token_type: string }> {
      const formData = new URLSearchParams();
      formData.append('username', username);
      formData.append('password', password);
      
      return fetchApi('/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: formData,
      });
    },
    async signup(userData: any) {
      return fetchApi('/auth/signup', {
        method: 'POST',
        body: JSON.stringify(userData),
      });
    },
    async getMe() {
      return fetchApi('/auth/me');
    }
  },

  // Listings API
  listings: {
    async getAll(params: { type?: string; category?: string; search?: string; lat?: number; lon?: number; radius?: number; is_emergency?: boolean } = {}, signal?: AbortSignal) {
      const query = new URLSearchParams();
      if (params.type) query.append('type', params.type);
      if (params.category) query.append('category', params.category);
      if (params.search) query.append('search', params.search);
      if (params.lat !== undefined) query.append('lat', params.lat.toString());
      if (params.lon !== undefined) query.append('lon', params.lon.toString());
      if (params.radius !== undefined) query.append('radius', params.radius.toString());
      if (params.is_emergency !== undefined) query.append('is_emergency', params.is_emergency.toString());

      return fetchApi(`/listings/?${query.toString()}`, {signal});
    },
    async getById(id: number) {
      return fetchApi(`/listings/${id}`);
    },
    async create(listingData: any) {
      return fetchApi('/listings/', {
        method: 'POST',
        body: JSON.stringify(listingData),
      });
    },
    async updateStatus(id: number, status: string) {
      return fetchApi(`/listings/${id}?status=${status}`, {
        method: 'PUT',
      });
    },
    async delete(id: number) {
      return fetchApi(`/listings/${id}`, {
        method: 'DELETE',
      });
    },
    async createBarterOffer(listingId: number, offerData: any) {
      return fetchApi(`/listings/${listingId}/barter-offers`, {
        method: 'POST',
        body: JSON.stringify(offerData),
      });
    },
    async getBarterOffers(listingId: number) {
      return fetchApi(`/listings/${listingId}/barter-offers`);
    },
    async updateBarterOfferStatus(offerId: number, status: string) {
      return fetchApi(`/listings/barter-offers/${offerId}/status?status=${status}`, {
        method: 'PUT',
      });
    }
  },

  // Chat API
  chats: {
    async getMyChats() {
      return fetchApi('/chats/');
    },
    async getOrCreate(recipientId: number, listingId?: number) {
      return fetchApi('/chats/', {
        method: 'POST',
        body: JSON.stringify({ recipient_id: recipientId, listing_id: listingId }),
      });
    },
    async getDetails(chatId: number) {
      return fetchApi(`/chats/${chatId}`);
    },
    async sendMessage(chatId: number, msgData: any) {
      return fetchApi(`/chats/${chatId}/messages`, {
        method: 'POST',
        body: JSON.stringify(msgData),
      });
    },
    getWebSocketUrl(chatId: number): string {
      const token = localStorage.getItem('token') || '';
      if (import.meta.env.VITE_WS_URL) {
        const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        return `${wsProtocol}//${import.meta.env.VITE_WS_URL}/api/v1/chats/ws/${chatId}?token=${encodeURIComponent(token)}`;
      }
      const url = new URL(BASE_URL, window.location.origin);
      url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
      return url.href.replace(/\/$/, '') + '/chats/ws/' + chatId + '?token=' + encodeURIComponent(token);
    }
  },

  // Profile API
  profiles: {
    async getById(userId: number) {
      return fetchApi(`/profiles/${userId}`);
    },
    async updateMe(profileData: any) {
      return fetchApi('/profiles/me', {
        method: 'PUT',
        body: JSON.stringify(profileData),
      });
    },
    async getListings(userId: number) {
      return fetchApi(`/profiles/${userId}/listings`);
    },
    async getReviews(userId: number) {
      return fetchApi(`/profiles/${userId}/reviews`);
    },
    async submitReview(userId: number, listingId: number, reviewData: any) {
      return fetchApi(`/profiles/${userId}/reviews?listing_id=${listingId}`, {
        method: 'POST',
        body: JSON.stringify(reviewData),
      });
    }
  },

  // AI API
  ai: {
    async classify(title: string) {
      return fetchApi(`/ai/classify?title=${encodeURIComponent(title)}`);
    },
    async generateDescription(title: string, condition: string, type: string) {
      return fetchApi(`/ai/generate-description?title=${encodeURIComponent(title)}&condition=${encodeURIComponent(condition)}&type=${encodeURIComponent(type)}`);
    },
    async checkFairness(item1Title: string, item1Cond: string, item2Title: string, item2Cond: string) {
      return fetchApi(`/ai/barter-fairness?item1_title=${encodeURIComponent(item1Title)}&item1_cond=${encodeURIComponent(item1Cond)}&item2_title=${encodeURIComponent(item2Title)}&item2_cond=${encodeURIComponent(item2Cond)}`);
    },
    async getAlternatives(query: string) {
      return fetchApi(`/ai/alternatives?query=${encodeURIComponent(query)}`);
    },
    async chatbot(message: string, history: any[] = []) {
      return fetchApi('/ai/chat', {
        method: 'POST',
        body: JSON.stringify({ message, history }),
      });
    },
    async getRecommendations() {
      return fetchApi('/ai/recommendations');
    },
    async parseSearch(query: string) {
      return fetchApi(`/ai/parse-search?query=${encodeURIComponent(query)}`);
    },
    async checkSpam(description: string) {
      const descParam = encodeURIComponent(description);
      return fetchApi(`/ai/spam-check?description=${descParam}`, {
        method: 'POST',
      });
    }
  },

  // Communities API
  communities: {
    async getAll(params: { category?: string; search?: string } = {}) {
      const query = new URLSearchParams();
      if (params.category) query.append('category', params.category);
      if (params.search) query.append('search', params.search);
      return fetchApi(`/communities/?${query.toString()}`);
    },
    async getById(id: number) {
      return fetchApi(`/communities/${id}`);
    },
    async create(communityData: any) {
      return fetchApi('/communities/', {
        method: 'POST',
        body: JSON.stringify(communityData),
      });
    },
    async join(id: number) {
      return fetchApi(`/communities/${id}/join`, { method: 'POST' });
    },
    async leave(id: number) {
      return fetchApi(`/communities/${id}/leave`, { method: 'POST' });
    },
    async getMembers(id: number) {
      return fetchApi(`/communities/${id}/members`);
    },
    async getChannels(id: number) {
      return fetchApi(`/communities/${id}/channels`);
    },
    async createChannel(id: number, channelData: any) {
      return fetchApi(`/communities/${id}/channels`, {
        method: 'POST',
        body: JSON.stringify(channelData),
      });
    },
    async getChannelMessages(channelId: number) {
      return fetchApi(`/communities/channels/${channelId}/messages`);
    },
    async sendChannelMessage(channelId: number, content: string, imageUrl?: string, videoUrl?: string) {
      return fetchApi(`/communities/channels/${channelId}/messages`, {
        method: 'POST',
        body: JSON.stringify({ content, image_url: imageUrl, video_url: videoUrl }),
      });
    },
    async getPolls(id: number) {
      return fetchApi(`/communities/${id}/polls`);
    },
    async createPoll(id: number, pollData: any) {
      return fetchApi(`/communities/${id}/polls`, {
        method: 'POST',
        body: JSON.stringify(pollData),
      });
    },
    async votePoll(pollId: number, optionIndex: number) {
      return fetchApi(`/communities/polls/${pollId}/vote?option_index=${optionIndex}`, {
        method: 'PUT',
      });
    }
  },

  // Events API
  events: {
    async getAll(params: { community_id?: number; lat?: number; lon?: number; radius?: number } = {}) {
      const query = new URLSearchParams();
      if (params.community_id !== undefined) query.append('community_id', params.community_id.toString());
      if (params.lat !== undefined) query.append('lat', params.lat.toString());
      if (params.lon !== undefined) query.append('lon', params.lon.toString());
      if (params.radius !== undefined) query.append('radius', params.radius.toString());
      return fetchApi(`/events/?${query.toString()}`);
    },
    async create(eventData: any) {
      return fetchApi('/events/', {
        method: 'POST',
        body: JSON.stringify(eventData),
      });
    },
    async rsvp(eventId: number, status: string) {
      return fetchApi(`/events/${eventId}/rsvp`, {
        method: 'POST',
        body: JSON.stringify({ status }),
      });
    },
    async getWeather(lat: number, lon: number) {
      return fetchApi(`/events/weather?lat=${lat}&lon=${lon}`);
    }
  },

  // Admin API
  admin: {
    async getStats() {
      return fetchApi('/admin/stats');
    },
    async getUsers() {
      return fetchApi('/admin/users');
    },
    async verifyUser(userId: number) {
      return fetchApi(`/admin/verify-identity/${userId}`, {
        method: 'POST',
      });
    },
    async deleteListing(listingId: number) {
      return fetchApi(`/admin/listings/${listingId}`, {
        method: 'DELETE',
      });
    }
  },

  // Notifications API
  notifications: {
    async getAll() {
      return fetchApi('/notifications/');
    },
    async markAsRead(id: number) {
      return fetchApi(`/notifications/${id}/read`, {
        method: 'PUT',
      });
    },
    async markAllAsRead() {
      return fetchApi('/notifications/read-all', {
        method: 'PUT',
      });
    }
  },

  // Upload API
  upload: {
    async uploadImage(file: File): Promise<{ url: string }> {
      const formData = new FormData();
      formData.append('file', file);
      
      return fetchApi('/upload/file', {
        method: 'POST',
        body: formData,
      });
    }
  }
};
