# RedditScout — Future Improvements & Roadmap

From a product manager's perspective, organized by shipping horizon.

---

## Tier 1 — Robustness (ship next)

**Reddit OAuth**
Unauthenticated API is rate-limited to ~10 req/min and subject to sudden policy changes. OAuth app credentials give 60 req/min, stable access, and access to private data like user karma/account age — critical for filtering out spam accounts before engagement.

**Persistent caching layer**
Right now every `generateReport()` call hits Reddit cold. A simple file-based or Redis cache with a 30-min TTL would prevent redundant fetches, stay well under rate limits, and make the tool usable on a schedule.

---

## Tier 2 — AI-Native (high leverage)

**LLM-as-a-Judge on `scorePost()`**
The current heuristic scores `\bseo\b` the same whether the post is "I hate SEO spam" or "How do I grow SEO traffic?" Replace or augment `scorePost()` with a lightweight LLM call (Claude Haiku) that reads title + selftext and returns a 0–100 engagement suitability score with a one-line reason. Dramatically improves signal quality with minimal latency/cost.

**Agentic targeting loop**
Instead of static `setTargeting()` configs, build a planning agent that:
1. Takes a product description as input ("AI SEO blogging platform")
2. Autonomously discovers relevant subreddits (via Reddit's search + community lookup)
3. Generates keyword variations using an LLM
4. Self-evaluates report quality and re-queries underperforming subreddits

This turns a one-shot script into a continuously self-improving GTM engine.

**Reply draft generation**
After ranking posts, pass the top 10 to an LLM with NEXTSEO's value prop. Generate a contextually aware, non-spammy reply draft per post. The human just reviews and posts — 10x GTM throughput with one engineer.

---

## Tier 3 — Product Depth (roadmap)

**Trend detection**
Run `generateReport()` on a daily cron, persist results, and surface posts/subreddits with rising `relevanceScore` over time. Catch GTM opportunities before competitors do.

**Competitor monitoring**
Track mentions of competitor tools (e.g., "Jasper", "Surfer SEO") and surface posts where users express dissatisfaction — the highest-intent engagement opportunities.

**Engagement tracking**
After a human posts a reply, track the comment's upvotes/responses over 48h via Reddit API. Feed this signal back into scoring weights to make the model learn which posts actually convert.

---

## Top Recommendation

**The single highest-ROI move: LLM-as-a-Judge on `scorePost()`.**
One API call per post eliminates the fundamental limitation of keyword heuristics — context-blindness — and can be shipped in an afternoon.
