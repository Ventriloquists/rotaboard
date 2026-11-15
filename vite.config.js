import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ command, mode }) => {
  const { SITE_URL: siteUrl } = loadEnv(mode, process.cwd(), 'SITE_')
  let canonical = command === 'build' && mode === 'production'
    ? 'https://ventriloquists.ai/rotaboard/'
    : undefined
  if (siteUrl) {
    const url = new URL(siteUrl)
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
      throw new Error('SITE_URL must be an HTTP(S) deployment URL without credentials, query, or fragment.')
    }
    if (!url.pathname.endsWith('/')) url.pathname += '/'
    canonical = url.href
  }
  const socialImage = canonical ? new URL('social-card.png', canonical).href : './social-card.png'

  return {
    base: './',
    plugins: [
      react(),
      {
        name: 'rotaboard-site-metadata',
        transformIndexHtml() {
          return [
            ...(canonical ? [
              { tag: 'link', attrs: { rel: 'canonical', href: canonical } },
              { tag: 'meta', attrs: { property: 'og:url', content: canonical } },
            ] : []),
            { tag: 'meta', attrs: { property: 'og:image', content: socialImage } },
            { tag: 'meta', attrs: { name: 'twitter:image', content: socialImage } },
            {
              tag: 'script',
              attrs: { type: 'application/ld+json' },
              children: JSON.stringify({
                '@context': 'https://schema.org',
                '@type': 'WebApplication',
                name: 'Rotaboard',
                description: 'Compose text with a rotary character wheel and just two keys.',
                applicationCategory: 'UtilitiesApplication',
                operatingSystem: 'Any',
                browserRequirements: 'Requires JavaScript and a hardware keyboard.',
                isAccessibleForFree: true,
                inLanguage: 'en',
                creator: { '@type': 'Organization', name: 'Ventriloquists' },
                ...(canonical ? { url: canonical, image: socialImage } : {}),
              }),
            },
          ].map((tag) => ({ ...tag, injectTo: 'head' }))
        },
      },
    ],
  }
})
