import mongoose from 'mongoose';
import { config } from './config.js';
import Contest from './models/Contest.js';
import Problem from './models/Problem.js';

const contests = [
  {
    title: 'Weekly DSA Challenge',
    slug: 'weekly-dsa-challenge',
    description: 'A balanced weekly round covering implementation, arrays, and dynamic programming fundamentals.',
    startOffsetMinutes: -45,
    durationMinutes: 120,
    problems: [
      ['sum-of-two-numbers', 100],
      ['pair-with-target', 200],
      ['climbing-stairs', 300],
    ],
  },
  {
    title: 'Arrays & Hashing Sprint',
    slug: 'arrays-hashing-sprint',
    description: 'A fast-paced round on array traversal, frequency maps, duplicate detection, and selection.',
    startOffsetMinutes: 1440,
    durationMinutes: 90,
    problems: [
      ['array-sum', 100],
      ['array-duplicates', 150],
      ['majority-element', 200],
      ['missing-number', 250],
    ],
  },
  {
    title: 'Strings and Patterns',
    slug: 'strings-and-patterns',
    description: 'Practice string transformations, palindrome reasoning, character counting, and pattern recognition.',
    startOffsetMinutes: -30 * 24 * 60,
    durationMinutes: 180,
    problems: [
      ['string-length', 100],
      ['palindrome-string', 200],
      ['reverse-string', 150],
      ['count-vowels', 100],
    ],
  },
  {
    title: 'Graph Traversal Open',
    slug: 'graph-traversal-open',
    description: 'Explore graph reachability, connected components, shortest paths, and graph structure.',
    startOffsetMinutes: -10 * 24 * 60,
    durationMinutes: 150,
    problems: [
      ['graph-reachability', 200],
      ['graph-components', 250],
      ['graph-shortest-edges', 300],
      ['graph-bipartite-check', 350],
    ],
  },
  {
    title: 'Dynamic Programming Cup',
    slug: 'dynamic-programming-cup',
    description: 'A focused DP contest featuring recurrence design, optimization, and classic state transitions.',
    startOffsetMinutes: -90,
    durationMinutes: 240,
    problems: [
      ['climbing-stairs', 100],
      ['dynamic-fibonacci', 150],
      ['minimum-coin-count', 250],
      ['knapsack-value', 350],
    ],
  },
  {
    title: 'Binary Search Blitz',
    slug: 'binary-search-blitz',
    description: 'Sharpen search boundaries, answer-space search, peak finding, and rotated-array reasoning.',
    startOffsetMinutes: 8 * 24 * 60,
    durationMinutes: 60,
    problems: [
      ['integer-square-root', 100],
      ['binary-lower-bound', 200],
      ['array-peak', 250],
      ['rotated-minimum', 300],
    ],
  },
  {
    title: 'Stack and Queue Arena',
    slug: 'stack-and-queue-arena',
    description: 'A data-structure round built around bracket validation, stack processing, and queue operations.',
    startOffsetMinutes: -14 * 24 * 60,
    durationMinutes: 120,
    problems: [
      ['balanced-brackets', 150],
      ['bracket-depth', 200],
      ['queue-rotation', 150],
      ['queue-minimum', 250],
    ],
  },
  {
    title: 'Number Theory Challenge',
    slug: 'number-theory-challenge',
    description: 'Solve arithmetic and number-theory tasks involving divisibility, prime checks, GCD, and modular powers.',
    startOffsetMinutes: 15 * 24 * 60,
    durationMinutes: 210,
    problems: [
      ['prime-check', 150],
      ['greatest-common-divisor', 100],
      ['sum-of-divisors', 200],
      ['modular-power', 300],
    ],
  },
  {
    title: 'Tree Algorithms Classic',
    slug: 'tree-algorithms-classic',
    description: 'Work through binary-tree structure, depth calculations, node properties, and ordered-tree traversal.',
    startOffsetMinutes: -15,
    durationMinutes: 60,
    problems: [
      ['tree-maximum-depth', 150],
      ['tree-node-count', 100],
      ['tree-leaf-count', 200],
      ['binary-search-depth', 250],
    ],
  },
  {
    title: 'Grand DSA Championship',
    slug: 'grand-dsa-championship',
    description: 'A broad championship set mixing heaps, backtracking, graph reasoning, and sliding-window techniques.',
    startOffsetMinutes: 21 * 24 * 60,
    durationMinutes: 240,
    problems: [
      ['hanoi-moves', 200],
      ['heap-k-largest', 250],
      ['backtracking-subsets', 300],
      ['graph-bipartite-check', 350],
      ['sliding-window-sum', 300],
    ],
  },
];

const now = Date.now();
await mongoose.connect(config.mongoUri);

try {
  const slugs = [...new Set(contests.flatMap((contest) => contest.problems.map(([slug]) => slug)))];
  const problemDocs = await Problem.find({ slug: { $in: slugs } }).select('_id slug');
  const problemBySlug = new Map(problemDocs.map((problem) => [problem.slug, problem]));
  const missing = slugs.filter((slug) => !problemBySlug.has(slug));
  if (missing.length) throw new Error(`Missing selected problems: ${missing.join(', ')}`);

  for (const contest of contests) {
    const startAt = new Date(now + contest.startOffsetMinutes * 60_000);
    const endAt = new Date(startAt.getTime() + contest.durationMinutes * 60_000);
    const problems = contest.problems.map(([slug, points]) => ({
      problem: problemBySlug.get(slug)._id,
      points,
    }));
    await Contest.updateOne(
      { slug: contest.slug },
      {
        $set: {
          title: contest.title,
          description: contest.description,
          startAt,
          endAt,
          problems,
        },
        $setOnInsert: { participants: [] },
      },
      { upsert: true, runValidators: true }
    );
    console.log(`Seeded ${contest.title} (${contest.durationMinutes} minutes)`);
  }

  const seededCount = await Contest.countDocuments({ slug: { $in: contests.map((contest) => contest.slug) } });
  if (seededCount !== 10) throw new Error(`Expected 10 seeded contests, found ${seededCount}`);
  console.log('Seeded exactly 10 contests without duplicate slugs');
} finally {
  await mongoose.disconnect();
}
