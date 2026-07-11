import { source } from '@/lib/source';
import { createFromSource } from 'fumadocs-core/search/server';

// No fixed `language:` stemmer — content is bilingual (en/vi) and Orama has no
// Vietnamese stemmer. Search still tokenizes/matches, just without English-only
// stemming being forced onto Vietnamese pages.
export const { GET } = createFromSource(source);
