/**
 * RedditScout - A subreddit targeting scout for GTM engagement
 *
 * Build a tool that identifies the best subreddits and posts to engage with
 * for promoting an AI-powered SEO blogging platform.
 *
 * Reddit has public .json endpoints that require no authentication:
 *   - https://www.reddit.com/r/{subreddit}/hot.json
 *   - https://www.reddit.com/r/{subreddit}/search.json?q={query}
 *   - Requires a User-Agent header
 *
 * Implement all methods below according to the README specifications.
 */

const { HEADERS, DEFAULTS, SCORED_KEYWORDS, SUBREDDIT_BONUS, SCORING } = require('./config');
const { fetchWithRetry, withConcurrency, flattenPosts } = require('./utils');

class RedditScout {
  constructor() {
    this.headers = HEADERS;
    this.config = null;
  }

  /**
   * Define the targeting strategy for this scout.
   *
   * @param {Object} config - Targeting configuration
   * @param {string[]} config.subreddits - List of subreddits to target
   * @param {string[]} config.keywords - Keywords to search for
   * @param {Object} [config.filters] - Optional filters: { minScore, minComments, minRelevance, maxAgeDays }
   * @throws {Error} If config is invalid (e.g., empty subreddits array)
   */
  setTargeting(config) {
    if (!config || !Array.isArray(config.subreddits) || config.subreddits.length === 0) {
      throw new Error('setTargeting: subreddits must be a non-empty array');
    }
    this.config = {
      subreddits: config.subreddits,
      keywords:   config.keywords ?? [],
      filters:    config.filters  ?? {}
    };
  }

  /**
   * Fetch posts from a subreddit using Reddit's public .json API.
   *
   * @param {string} subreddit - Subreddit name (without r/ prefix)
   * @param {Object} [options] - Fetch options
   * @param {string} [options.sort='hot'] - Sort order: 'hot', 'new', 'top'
   * @param {number} [options.limit=25] - Number of posts to fetch
   * @returns {Promise<Object[]>} Array of post objects with fields:
   *   title, score, author, num_comments, created_utc, permalink, subreddit, selftext
   */
  async fetchSubredditPosts(subreddit, options = {}) {
    const sort  = options.sort  ?? DEFAULTS.sort;
    const limit = options.limit ?? DEFAULTS.limit;
    const url   = `https://www.reddit.com/r/${subreddit}/${sort}.json?limit=${limit}`;

    try {
      const res = await fetchWithRetry(url, this.headers);
      if (!res.ok) return [];
      const json = await res.json();
      return flattenPosts(json);
    } catch {
      return [];
    }
  }

  /**
   * Search Reddit posts matching a query.
   *
   * @param {string} query - Search query string
   * @param {Object} [options] - Search options
   * @param {string} [options.sort='relevance'] - Sort: 'relevance', 'hot', 'top', 'new'
   * @param {string} [options.time='week'] - Time filter: 'hour', 'day', 'week', 'month', 'year', 'all'
   * @param {number} [options.limit=25] - Number of results
   * @returns {Promise<Object[]>} Array of post objects (same shape as fetchSubredditPosts)
   */
  async searchPosts(query, options = {}) {
    const sort  = options.sort  ?? DEFAULTS.searchSort;
    const time  = options.time  ?? DEFAULTS.searchTime;
    const limit = options.limit ?? DEFAULTS.limit;
    const url   = `https://www.reddit.com/search.json?q=${encodeURIComponent(query)}&sort=${sort}&t=${time}&limit=${limit}`;

    try {
      const res = await fetchWithRetry(url, this.headers);
      if (!res.ok) return [];
      const json = await res.json();
      return flattenPosts(json);
    } catch {
      return [];
    }
  }

  /**
   * Score a post's relevance for GTM engagement (0-100).
   *
   * Factors:
   *   1. Keyword relevance — weighted phrase + word-boundary matching (max 40)
   *   2. Engagement        — log-scaled upvotes + comments (max 30)
   *   3. Recency           — linear decay over 7 days (max 20)
   *   4. Sweet-spot size   — 2–20 comments signals active but accessible (max 10)
   *   5. Subreddit fit     — bonus for high-value subreddits (max +10, clamped)
   *
   * @param {Object} post - A post object from fetchSubredditPosts or searchPosts
   * @returns {number} Relevance score from 0 to 100
   */
  scorePost(post) {
    const text = `${post.title ?? ''} ${post.selftext ?? ''}`.toLowerCase();
    let total  = 0;

    // --- Factor 1: Weighted keyword relevance (max 40) ---
    let kwRaw = 0;
    for (const [phrase, weight] of SCORED_KEYWORDS) {
      const pattern = phrase.includes(' ')
        ? phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')  // exact phrase
        : `\\b${phrase}\\b`;                               // word boundary for singles
      if (new RegExp(pattern, 'i').test(text)) kwRaw += weight * 3;
    }
    total += Math.min(SCORING.keywordMax, kwRaw);

    // --- Factor 2: Engagement — log-scaled (max 30) ---
    const upvotes  = Math.max(0, post.score        ?? 0);
    const comments = Math.max(0, post.num_comments ?? 0);
    const engRaw   = Math.log1p(upvotes) + Math.log1p(comments * 2);
    total += Math.min(SCORING.engagementMax, Math.round(engRaw * SCORING.engagementScale));

    // --- Factor 3: Recency — linear decay over 7 days (max 20) ---
    const ageHours = (Date.now() / 1000 - (post.created_utc ?? 0)) / 3600;
    const recency  = Math.max(0, 1 - ageHours / SCORING.recencyDecayHours);
    total += Math.round(SCORING.recencyMax * recency);

    // --- Factor 4: Sweet-spot comments 2–20 (max 10) ---
    if (comments >= SCORING.sweetSpotMin && comments <= SCORING.sweetSpotMax2) {
      total += SCORING.sweetSpotMax;
    }

    // --- Factor 5: Subreddit fit bonus ---
    const subKey = (post.subreddit ?? '').toLowerCase();
    total += SUBREDDIT_BONUS[subKey] ?? 0;

    return Math.max(0, Math.min(100, total));
  }

  /**
   * Execute the configured targeting strategy and generate a report.
   *
   * @returns {Promise<Object>} Report object:
   *   {
   *     subreddits: string[],
   *     keywords:   string[],
   *     posts:      Object[],   // each has relevanceScore, sorted desc
   *     totalPosts: number,
   *     generatedAt: string     // ISO timestamp
   *   }
   */
  async generateReport() {
    if (!this.config) {
      throw new Error('generateReport: call setTargeting() first');
    }

    const { subreddits, keywords, filters } = this.config;

    // Build task list and fetch all sources with concurrency control
    const subredditTasks = subreddits.map(sub => () => this.fetchSubredditPosts(sub));
    const keywordTasks   = keywords.map(kw  => () => this.searchPosts(kw));

    const [subredditResults, searchResults] = await Promise.all([
      withConcurrency(subredditTasks),
      withConcurrency(keywordTasks)
    ]);

    // Deduplicate by permalink
    const seen = new Map();
    for (const batch of [...subredditResults, ...searchResults]) {
      for (const post of batch) {
        if (post.permalink && !seen.has(post.permalink)) {
          seen.set(post.permalink, post);
        }
      }
    }

    // Score all posts
    let posts = Array.from(seen.values()).map(post => ({
      ...post,
      relevanceScore: this.scorePost(post)
    }));

    // Apply filters from setTargeting config
    if (filters.minScore     != null) posts = posts.filter(p => p.score         >= filters.minScore);
    if (filters.minComments  != null) posts = posts.filter(p => p.num_comments  >= filters.minComments);
    if (filters.minRelevance != null) posts = posts.filter(p => p.relevanceScore >= filters.minRelevance);
    if (filters.maxAgeDays   != null) {
      const cutoff = Date.now() / 1000 - filters.maxAgeDays * 86400;
      posts = posts.filter(p => p.created_utc >= cutoff);
    }

    posts.sort((a, b) => b.relevanceScore - a.relevanceScore);

    return {
      subreddits,
      keywords,
      posts,
      totalPosts: posts.length,
      generatedAt: new Date().toISOString()
    };
  }
}

module.exports = RedditScout;
