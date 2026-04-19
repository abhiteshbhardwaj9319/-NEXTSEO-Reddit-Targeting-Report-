/**
 * RedditScout — centralised configuration.
 * All tunable constants live here so redditScout.js stays logic-only.
 */

/** HTTP headers required by every Reddit request */
const HEADERS = {
  'User-Agent': 'RedditScout/1.0',
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
};

/** Defaults for fetch / search options */
const DEFAULTS = {
  sort: 'hot',
  limit: 25,
  searchSort: 'relevance',
  searchTime: 'week',
  concurrencyLimit: 5,   // max simultaneous Reddit requests
  retryDelayMs: 2000,    // base delay on 429 (doubles each retry)
  maxRetries: 2
};

/**
 * Weighted keyword list for scorePost().
 * Format: [phrase, weight]
 * - Multi-word phrases are matched exactly (higher weight = stronger signal)
 * - Single words use word-boundary matching to avoid false positives
 * - weight 3 = high-intent phrase, 2 = medium, 1 = broad signal
 */
const SCORED_KEYWORDS = [
  // High-intent phrases (weight 3)
  ['seo content automation', 3],
  ['ai blogging', 3],
  ['programmatic seo', 3],
  ['ai blog post', 3],
  ['content automation', 3],

  // Medium-intent phrases (weight 2)
  ['content marketing', 2],
  ['seo tool', 2],
  ['organic traffic', 2],
  ['ai writing', 2],
  ['blog platform', 2],
  ['seo strategy', 2],
  ['traffic dropped', 2],

  // Broad single-word signals (weight 1)
  ['seo', 1],
  ['blog', 1],
  ['blogging', 1],
  ['content', 1],
  ['traffic', 1],
  ['ranking', 1],
  ['backlink', 1],
  ['automation', 1],
  ['publish', 1],
  ['saas', 1],
  ['marketing', 1],
  ['google', 1],
  ['keyword', 1],
  ['platform', 1]
];

/**
 * Additive subreddit fit bonus (0–10 pts) applied on top of base score.
 * Keys are lowercase subreddit names.
 */
const SUBREDDIT_BONUS = {
  seo: 10,
  contentmarketing: 9,
  juststart: 8,
  blogging: 8,
  marketing: 7,
  saas: 6,
  entrepreneur: 5,
  startups: 5,
  smallbusiness: 4
};

/** Scoring factor maximums — must sum to ≤ 100 before subreddit bonus */
const SCORING = {
  keywordMax: 40,
  engagementMax: 30,
  recencyMax: 20,
  sweetSpotMax: 10,
  subredditBonusMax: 10,  // can push total above 100 — clamped at end
  engagementScale: 2,
  recencyDecayHours: 168, // linear decay to 0 over 7 days
  sweetSpotMin: 2,
  sweetSpotMax2: 20
};

module.exports = { HEADERS, DEFAULTS, SCORED_KEYWORDS, SUBREDDIT_BONUS, SCORING };
