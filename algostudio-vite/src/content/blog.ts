// Blog posts for flowgc.co/blog. Empty until the first post is written.
// Add a post by appending an entry; the newest `filed` date is listed first.

export const TOPICS = ['Rates', 'Payments', 'Contracts', 'Tax'] as const;
export type Topic = (typeof TOPICS)[number];

export type Post = {
  slug: string;
  title: string;
  topic: Topic;
  filed: string; // ISO date, e.g. '2027-01-14'
  minutes: number;
  summary: string;
};

export const POSTS: Post[] = [];
