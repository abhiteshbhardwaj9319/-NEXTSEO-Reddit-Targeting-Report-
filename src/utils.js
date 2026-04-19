/**
 * RedditScout — shared utilities.
 * Keeps network, concurrency, and parsing logic out of the main class.
 */

const { DEFAULTS } = require('./config');

/**
 * Fetch with automatic retry on 429 (rate-limit) responses.
 * Uses exponential backoff: retryDelayMs * 2^attempt.
 *
 * @param {string} url
 * @param {Object} headers
 * @returns {Promise<Response>}
 */
async function fetchWithRetry(url, headers) {
  const { maxRetries, retryDelayMs } = DEFAULTS;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const res = await fetch(url, { headers });

    if (res.status !== 429 || attempt === maxRetries) return res;

    const delay = retryDelayMs * Math.pow(2, attempt);
    await new Promise(r => setTimeout(r, delay));
  }
}

/**
 * Run async task-functions with a capped concurrency window.
 * Preserves result order. No external dependencies.
 *
 * @param {Array<() => Promise<any>>} taskFns - Array of zero-arg async functions
 * @param {number} limit - Max concurrent tasks
 * @returns {Promise<any[]>}
 */
async function withConcurrency(taskFns, limit = DEFAULTS.concurrencyLimit) {
  const results = new Array(taskFns.length);
  let next = 0;

  async function worker() {
    while (next < taskFns.length) {
      const i = next++;
      results[i] = await taskFns[i]();
    }
  }

  const workers = Array.from(
    { length: Math.min(limit, taskFns.length) },
    worker
  );
  await Promise.all(workers);
  return results;
}

/**
 * Extract the normalized post array from a raw Reddit JSON response.
 * Applies optional chaining throughout to prevent undefined crashes.
 *
 * @param {Object} json - Raw Reddit API response
 * @returns {Object[]} Flat array of normalized post objects
 */
function flattenPosts(json) {
  const children = json?.data?.children ?? [];
  return children.map(child => {
    const d = child?.data ?? {};
    return {
      title:        d.title        ?? '',
      score:        d.score        ?? 0,
      author:       d.author       ?? '',
      num_comments: d.num_comments ?? 0,
      created_utc:  d.created_utc  ?? 0,
      permalink:    d.permalink    ?? '',
      subreddit:    d.subreddit    ?? '',
      selftext:     d.selftext     ?? ''
    };
  });
}

module.exports = { fetchWithRetry, withConcurrency, flattenPosts };
