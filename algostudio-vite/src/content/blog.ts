// Blog posts for flowgc.co/blog live in blog-posts.json (scripts/prerender.mjs reads the same file).
// Add a post by appending an entry; the newest `filed` date is listed first.
// A post's body is a list of blocks. Text inside any block may use **bold** and [link text](/path):
// link to our own pages with a path (/blog/other-slug, /#how), and to other sites with a full https:// URL.
import posts from './blog-posts.json';

export const TOPICS = ['Rates', 'Payments', 'Contracts', 'Tax'] as const;
export type Topic = (typeof TOPICS)[number];

export type Block =
  | { h: string } // section heading
  | { p: string }
  | { ul: string[] }
  | { quote: string } // a clause or phrasing to copy
  | { script: string; label: string } // a follow-up email to copy
  | { cta: string; href: string };

export type Post = {
  slug: string;
  title: string;
  topic: Topic;
  filed: string; // ISO date, e.g. '2027-01-14'
  minutes: number;
  summary: string;
  body: Block[];
};

export const POSTS = posts as Post[];
