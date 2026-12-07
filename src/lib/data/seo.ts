// src/lib/data/seo.ts
//
// SEO configuration for the public landing page.
// Swap this file to rebrand the app's search presence.
// Internal app pages are noindexed and never use this config.

import { PUBLIC_APP_NAME, PUBLIC_CONTACT_EMAIL, PUBLIC_WEBSITE_URL } from '$env/static/public';

const seo = {
  site: {
    name: `${PUBLIC_APP_NAME || 'App Name'}.`,
    tagline: 'Wealth Management',
    description: 'Secure digital asset management with institutional-grade security. Buy, sell, swap, and stake crypto with the confidence of a private bank.',
    url: PUBLIC_WEBSITE_URL || 'https://example.com',
    locale: 'en_US',
    keywords: [
      'crypto wallet',
      'digital asset management',
      'wealth management',
      'bitcoin wallet',
      'ethereum wallet',
      'cryptocurrency exchange',
      'crypto staking',
      'secure crypto storage',
      'portfolio management',
    ],
    themeColor: '#0F1A2E',
  },
  social: {
    twitter: `${PUBLIC_APP_NAME || 'App Name'}.`,
    twitterCardType: 'summary_large_image' as const,
  },
  images: {
    ogImage: '/logo.svg',
    logo: '/logo.svg',
  },
  organization: {
    type: 'FinancialService' as const,
    legalName: `${PUBLIC_APP_NAME || 'App Name'} finance Ltd`,
    contactEmail: PUBLIC_CONTACT_EMAIL || 'support@example.com',
    sameAs: [] as string[],
  },
};

export default seo;