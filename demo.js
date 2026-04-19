const RedditScout = require('./src/redditScout');

async function main() {
  const scout = new RedditScout();

  scout.setTargeting({
    subreddits: ['SEO', 'SaaS', 'startups'],
    keywords: ['AI blogging tool', 'programmatic SEO'],
  });

  console.log('Fetching Reddit data... (live API)\n');
  const report = await scout.generateReport();

  console.log('=== NEXTSEO Reddit Targeting Report ===\n');
  console.log(`Subreddits targeted : ${report.subreddits.join(', ')}`);
  console.log(`Keywords searched   : ${report.keywords.join(', ')}`);
  console.log(`Total posts found   : ${report.totalPosts}`);
  console.log(`Generated at        : ${report.generatedAt}`);
  console.log('\n--- Top 5 Posts by Relevance Score ---\n');

  const top5 = report.posts.slice(0, 5);
  console.table(top5.map(p => ({
    relevanceScore : p.relevanceScore,
    subreddit      : p.subreddit,
    score          : p.score,
    comments       : p.num_comments,
    title          : p.title.slice(0, 60) + (p.title.length > 60 ? '…' : '')
  })));
}

main().catch(console.error);
