# Reddit Targeting Scout — Implementation Plan

**Goal:** Implement 5 methods on `RedditScout` class in [src/redditScout.js](src/redditScout.js) that pass all tests in [tests/redditScout.test.js](tests/redditScout.test.js).

**Budget:** 30 min total. ~5 min planning (done), ~25 min coding + verify.

---

## 1. Architectural Context (single source of truth)

### Post shape (normalized) — used everywhere
```js
{ title, score, author, num_comments, created_utc, permalink, subreddit, selftext }
```

### Reddit API endpoints
| Method | Endpoint |
|--------|----------|
| Subreddit fetch | `https://www.reddit.com/r/{sub}/{sort}.json?limit={n}` |
| Search | `https://www.reddit.com/search.json?q={q}&sort={s}&t={t}&limit={n}` |

### Required headers (BOTH mandatory)
```js
{
  'User-Agent': 'RedditScout/1.0',
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
}
```

### Response parse path
`json.data.children[].data` → map into normalized post shape

### Data flow for `generateReport()`
```
setTargeting config
    ↓
for each subreddit → fetchSubredditPosts()
for each keyword   → searchPosts()
    ↓
merge + deduplicate by permalink (Map)
    ↓
scorePost() → attach relevanceScore
    ↓
sort desc by relevanceScore
    ↓
return { subreddits, keywords, posts, totalPosts, generatedAt }
```

---

## 2. Function Contracts

### `constructor()`
- Initialize `this.headers` (User-Agent + Accept)
- Initialize `this.config = null`

### `setTargeting(config)`
- **Input:** `{ subreddits: string[], keywords: string[], filters?: object }`
- **Throws:** if `!config.subreddits || config.subreddits.length === 0`
- **Output:** void (stores config on `this.config`)

### `fetchSubredditPosts(subreddit, options)`
- **Input:** `subreddit` string, `options = { sort='hot', limit=25 }`
- **Output:** `Promise<Post[]>`
- **Error handling:** return `[]` on non-ok response; try/catch network errors

### `searchPosts(query, options)`
- **Input:** `query` string, `options = { sort='relevance', time='week', limit=25 }`
- **Output:** `Promise<Post[]>`
- URL uses `q`, `sort`, `t` (NOT `time`), `limit` params

### `scorePost(post)`
- **Input:** normalized post
- **Output:** number 0–100 (clamped)
- **Heuristic (100 pts total):**
  - Keyword relevance (SEO/blog/content/AI/traffic in title+selftext): **+40**
  - Engagement (log-scaled score + comments): **+30**
  - Recency (<24h=20, <48h=10, <7d=5, else 0): **+20**
  - Sweet spot comments (2–20): **+10**

### `generateReport()`
- **Requires:** `setTargeting()` called first (throw if not)
- **Output:**
```js
{
  subreddits: string[],
  keywords:   string[],
  posts:      Post[] with relevanceScore, sorted desc,
  totalPosts: number,
  generatedAt: ISO string
}
```

---

## 3. Targeting Choices (GTM — graded by human)

**Subreddits:** `SEO`, `SaaS`, `Entrepreneur`, `startups`, `juststart`, `marketing`, `contentmarketing`, `blogging`

**Keywords:** `AI blogging tool`, `SEO content automation`, `programmatic SEO`, `traffic dropped`, `ranking on google`

---

## 4. TODO Checklist

- [ ] **T1** — Constructor: init `this.headers` + `this.config = null`
- [ ] **T2** — `setTargeting()` with empty-subreddit validation
- [ ] **T3** — `fetchSubredditPosts()` with fetch + headers + flatten
- [ ] **T4** — `searchPosts()` (reuse flatten logic via helper)
- [ ] **T5** — `scorePost()` — 4-factor heuristic, clamp 0–100
- [ ] **T6** — `generateReport()` — orchestrate, dedupe, score, sort
- [ ] **T7** — Run `npm test` → all 3 public tests green
- [ ] **T8** — Final manual review of targeting choices

---

## 5. Execution Commands

```bash
# Verify dependencies
npm install

# Run tests (repeat after each method)
npm test

# Run tests in watch mode during dev (optional)
npm test -- --watch
```

---

## 6. Risk / Pitfalls Checklist

- [ ] Both `User-Agent` AND `Accept` headers set (403 without Accept)
- [ ] Flatten reads `json.data.children[].data` (not `json.children`)
- [ ] `scorePost` clamped with `Math.min(100, ...)` AND `Math.max(0, ...)`
- [ ] `searchPosts` uses `t=` param (not `time=`)
- [ ] `generateReport` deduplicates by `permalink`
- [ ] Report returns ISO string for `generatedAt`
- [ ] Error paths return `[]` — don't crash `generateReport`
