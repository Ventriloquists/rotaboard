import { readFile, writeFile } from 'node:fs/promises'
import sharp from 'sharp'

const mark = new URL('../assets/brand/mark.svg', import.meta.url)
const social = new URL('../assets/brand/social-card.svg', import.meta.url)
const output = (name) => new URL(`../public/${name}`, import.meta.url)
const markSvg = await readFile(mark)

await writeFile(output('favicon.svg'), markSvg)
for (const [name, size] of [
  ['favicon-32.png', 32],
  ['apple-touch-icon.png', 180],
  ['icon-192.png', 192],
  ['icon-512.png', 512],
]) {
  await writeFile(output(name), await sharp(markSvg).resize(size, size).png().toBuffer())
}
await writeFile(output('social-card.png'), await sharp(await readFile(social)).png().toBuffer())

const sizes = [16, 32, 48]
const images = await Promise.all(sizes.map((size) => sharp(markSvg).resize(size, size).png().toBuffer()))
const header = Buffer.alloc(6 + images.length * 16)
header.writeUInt16LE(1, 2)
header.writeUInt16LE(images.length, 4)
let offset = header.length
images.forEach((image, index) => {
  const entry = 6 + index * 16
  header[entry] = sizes[index]
  header[entry + 1] = sizes[index]
  header.writeUInt16LE(1, entry + 4)
  header.writeUInt16LE(32, entry + 6)
  header.writeUInt32LE(image.length, entry + 8)
  header.writeUInt32LE(offset, entry + 12)
  offset += image.length
})
await writeFile(output('favicon.ico'), Buffer.concat([header, ...images]))
