import { firstFreelanceLessons } from './first-freelance-lessons';
import { shadowDomReactWidget } from './shadow-dom-react-widget-shopify';
import { studioMirDigitalExperience } from './studio-mir-digital-experience';

import type { BlogPostSeed, BlogPostSeedAuthor } from './types';

export type { BlogPostSeed, BlogPostSeedAuthor } from './types';

export const BLOG_POST_AUTHOR: BlogPostSeedAuthor = {
  name: 'Wallace Ferreira',
  avatarUrl: 'https://github.com/wallace-sf.png',
  url: 'https://wallace-ferreira.dev',
};

export const blogPosts: readonly BlogPostSeed[] = [
  studioMirDigitalExperience,
  firstFreelanceLessons,
  shadowDomReactWidget,
];
