# SEO content system

The public content is static HTML in `public/`, generated where practical from
structured data. This keeps pages crawlable without JavaScript and avoids thin
template pages.

## Generate

```bash
npm run seo:generate
```

This writes:

- `/features` and 10 feature guides
- `/learn/*` glossary spokes
- `/compare/*` specific competitor pages
- `/tools` and 3 new calculators
- `/developers` and 4 endpoint docs
- `/reports` and a recorded market snapshot
- `/authors`, `/editorial-policy`, `/corrections`

It also appends new URLs to `public/sitemap.xml` without duplicating existing
ones and adds the clusters to `public/llms.txt`.

The snapshot report fetches the production API at generation time. It is a
static record, not live data, and is labelled with the date.

## Before deploy

```bash
npm run build
```

Then verify:

- `/features` and every `/features/:slug`
- `/learn/:slug`
- `/tools` and `/tools/:slug`
- `/compare/:slug`
- `/developers/:slug`
- `/reports` and the snapshot
- `/authors`, `/editorial-policy`, `/corrections`
- `/sitemap.xml` count and status
- `/robots.txt`

## IndexNow

```bash
npm run seo:indexnow
```

The key file is `public/<32-char-key>.txt`. IndexNow covers Bing, Yandex, Seznam
and Naver. Google still needs Search Console and normal crawling.

## Content rules

- Answer the query in the first paragraph.
- Use recorded data, not invented numbers.
- Link to one feature page, one glossary page and one tool from supporting copy.
- No thin coin pages. No fake reviews. No paid links.
- Add a new page only when it has a distinct search intent and enough unique copy.
- Keep the sitemap to canonical, indexable URLs.
