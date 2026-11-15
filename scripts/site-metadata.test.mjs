import test from 'node:test'
import assert from 'node:assert/strict'
import configure from '../vite.config.js'

function metadata(siteUrl, configEnv = { mode: 'production' }) {
  const previous = process.env.SITE_URL
  process.env.SITE_URL = siteUrl
  try {
    const config = configure(configEnv)
    return config.plugins.find((plugin) => plugin.name === 'rotaboard-site-metadata').transformIndexHtml()
  } finally {
    if (previous === undefined) delete process.env.SITE_URL
    else process.env.SITE_URL = previous
  }
}

test('dev and test contexts do not inherit the production canonical default', () => {
  for (const configEnv of [
    { mode: 'production' },
    { command: 'serve', mode: 'development' },
    { command: 'serve', mode: 'production' },
    { command: 'build', mode: 'test' },
    { command: 'build', mode: 'development' },
  ]) {
    const tags = metadata('', configEnv)
    assert.ok(!tags.some((tag) => tag.attrs?.rel === 'canonical' || tag.attrs?.property === 'og:url'))
    const image = tags.find((tag) => tag.attrs?.property === 'og:image')
    assert.equal(image.attrs.content, './social-card.png')
    const schema = JSON.parse(tags.find((tag) => tag.tag === 'script').children)
    assert.equal(schema.url, undefined)
  }
})

test('a production build uses the default canonical without an environment override', () => {
  const tags = metadata('', { command: 'build', mode: 'production' })
  const canonical = 'https://ventriloquists.ai/rotaboard/'
  assert.equal(tags.find((tag) => tag.attrs?.rel === 'canonical').attrs.href, canonical)
  assert.equal(tags.find((tag) => tag.attrs?.property === 'og:url').attrs.content, canonical)
  for (const tag of tags.filter((tag) =>
    tag.attrs?.property === 'og:image' || tag.attrs?.name === 'twitter:image')) {
    assert.equal(tag.attrs.content, `${canonical}social-card.png`)
  }
  const schema = JSON.parse(tags.find((tag) => tag.tag === 'script').children)
  assert.equal(schema.url, canonical)
  assert.equal(schema.image, `${canonical}social-card.png`)
})

test('a configured deployment subpath produces matching canonical, social and schema URLs', () => {
  for (const configEnv of [
    { mode: 'production' },
    { command: 'serve', mode: 'development' },
    { command: 'build', mode: 'production' },
  ]) {
    const tags = metadata('https://example.test/tools/rotaboard', configEnv)
    assert.equal(tags.find((tag) => tag.attrs?.rel === 'canonical').attrs.href,
      'https://example.test/tools/rotaboard/')
    for (const tag of tags.filter((tag) =>
      tag.attrs?.property === 'og:image' || tag.attrs?.name === 'twitter:image')) {
      assert.equal(tag.attrs.content, 'https://example.test/tools/rotaboard/social-card.png')
    }
    const schema = JSON.parse(tags.find((tag) => tag.tag === 'script').children)
    assert.equal(schema.url, 'https://example.test/tools/rotaboard/')
    assert.equal(schema.image, 'https://example.test/tools/rotaboard/social-card.png')
  }
})

test('invalid deployment URLs fail explicitly instead of publishing broken metadata', () => {
  for (const url of ['not a URL', 'javascript:alert(1)', 'https://user:pass@example.test/',
    'https://example.test/?preview=1', 'https://example.test/#preview']) {
    assert.throws(() => metadata(url))
  }
})
