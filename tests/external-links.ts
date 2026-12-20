// Checks the links to other sites in every museum package: sources of rooms and artworks, and image pages.
// It needs the network, so it is not in CI. Run it with `npm run links` before a release.
import { readdirSync, readFileSync } from 'node:fs'

interface Source {
  label: string
  url: string
}

const urls = new Map<string, string>()
for (const museumId of readdirSync('data')) {
  const read = (file: string) => JSON.parse(readFileSync(`data/${museumId}/${file}.json`, 'utf8'))
  for (const room of read('rooms') as { id: string; sources: Source[] }[]) {
    for (const { url } of room.sources) urls.set(url, `${museumId} room ${room.id}`)
  }
  for (const artwork of read('artworks') as { id: string; sources: Source[]; image: { sourceUrl: string } }[]) {
    for (const { url } of artwork.sources) urls.set(url, `${museumId} artwork ${artwork.id}`)
    urls.set(artwork.image.sourceUrl, `${museumId} image of ${artwork.id}`)
  }
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

async function statusOf(url: string, tries = 3): Promise<string> {
  try {
    const response = await fetch(url, {
      redirect: 'follow',
      headers: { 'user-agent': 'musea-link-check/1.0' },
      signal: AbortSignal.timeout(20_000),
    })
    await response.body?.cancel()
    // Wikimedia limits the rate of requests. Wait as it asks and try again.
    if (response.status === 429 && tries > 1) {
      await wait(Number(response.headers.get('retry-after') ?? 5) * 1000)
      return statusOf(url, tries - 1)
    }
    return String(response.status)
  } catch (error) {
    return (error as Error).name
  }
}

const results: { url: string; where: string; status: string }[] = []
const queue = [...urls]
await Promise.all(
  Array.from({ length: 2 }, async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const [url, where] = next
      results.push({ url, where, status: await statusOf(url) })
      await wait(500)
    }
  }),
)

const broken = results.filter(({ status }) => !/^[23]\d\d$/.test(status))
console.log(`${results.length} links checked, ${results.length - broken.length} answer, ${broken.length} do not.`)
for (const { url, where, status } of broken) console.log(`${status}  ${where}  ${url}`)
process.exitCode = broken.length > 0 ? 1 : 0
