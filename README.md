# NOVA

NOVA is a cinematic movie and TV discovery web app with movie/series metadata, trailers, episode guides, Indian and global cinema catalogs, public-domain classics, and a local watchlist. It uses vanilla JavaScript with no build step or required npm dependencies.

![NOVA](public/assets/nova-mark.svg)

## Pages

| Page | Route | What it does |
| --- | --- | --- |
| Home | `/` | Auto-rotating cinematic billboard, Top 10 row, Classics row, curated genre rows, Continue Watching |
| Movies | `/movies` | Poster grid, 19 genre filters, Popular / Newest / Top rated sorting, pagination |
| Series | `/series` | Same browsing system plus series-specific genres |
| Classics | `/classics` | 205 full-length public-domain films: category chips, genre and text filters, sorting |
| Indian Cinema | `/india` | Indian-produced movies across languages and genres, searchable and paginated, with India-region legal search links |
| World Cinema | `/world` | Movies, TV series/programs, miniseries, specials, documentaries and animation across every ISO-coded country/territory Wikidata returns; country, language, genre, year and search filters |
| World Title | `/world-title?id=Q...` | Title details, trailer when available, and market-specific legal search/provider links |
| Watch | `/watch?id=his_girl_friday` | Native video player streaming the film from the Internet Archive, with details and progress tracking |
| Title | `/title?id=tt1375666&type=movie` | Backdrop hero, facts, cast, trailer, season/episode guide, recommendations |
| My List | `/my-list` | Saved titles, library stats, recently viewed, clear list |

Search is a full-screen overlay available from every page (`/` or `⌘K` / `Ctrl+K`).

## Data sources

| Source | Used for | Auth |
| --- | --- | --- |
| [Cinemeta](https://v3-cinemeta.strem.io/manifest.json) | Catalogs, metadata, artwork, trailers | None |
| [TVmaze](https://www.tvmaze.com/api) | Series episode guide and stills | None |
| [Internet Archive](https://archive.org/) | Public-domain feature films (Classics channel) | None |
| [Wikidata Query Service](https://query.wikidata.org/) | ISO country/territory list, country language/genre facets, film/TV records and filters | None |
| [Cinemeta](https://v3-cinemeta.strem.io/) | Artwork, ratings, trailers and metadata when an IMDb match exists | None |
| [TMDb](https://developer.themoviedb.org/) | Optional richer catalog and India-region provider data | Optional `TMDB_API_KEY` or `TMDB_ACCESS_TOKEN` |
| [JustWatch](https://www.justwatch.com/) | Legal availability search for India; detailed provider listings via TMDb when configured | None for search; via TMDb for provider data |

World Cinema loads ISO-coded country/territory records from Wikidata. After a country is chosen, its language options combine Wikidata language-use records and official-language records; the title filter then checks the title's recorded original language. This is not a list of all 7,170 living languages or a guarantee that every language has catalog titles. Wikidata/Cinemeta title coverage is incomplete, so “all” means all indexed results available from the chosen sources, not every production ever made. If a TMDb credential is configured, NOVA can show JustWatch provider listings; without one it uses country-specific JustWatch search links. The site is a discovery service and does not stream copyrighted titles.

## Classics channel

`classics.json` is a hand-curated catalog of 205 public-domain films. Every entry was verified against the Internet Archive: the item is not dark, carries a public-domain licence (or is a well-established PD title), and serves a playable MP4 derivative. The browser streams the film directly from `archive.org` using HTTP range requests; the NOVA server never relays video.

To rebuild the catalog, run the builder (it searches Archive.org, picks the best derivative and writes `classics.json`):

```bash
python3 -I scripts/build_classics.py classics.json   # only needed when refreshing the list
```

`scripts/loglines.json` holds the short hand-written synopsis shown for each film.

Classics can be saved to My List and appear in Continue Watching like any other title; their links point at `/watch` instead of `/title`.

## Global Cinema APIs

`/world` works without credentials. It loads all ISO-coded country/territory entries found in Wikidata and queries movie/TV entries by country of origin, media type, language, genre, year and title. After country selection, the language menu uses country language records; the catalog filter checks original-language claims on titles. IMDb matches are enriched with Cinemeta metadata, artwork and trailers. Coverage depends on Wikidata/Cinemeta records and is not a claim that every film or language worldwide is indexed.

JustWatch search links are localized to the selected country. For detailed provider names/logos and provider-page links, optionally create a TMDb API key and set `TMDB_API_KEY` in `.env` (or use `TMDB_ACCESS_TOKEN`). The credential is server-only. Copy `.env.example` to `.env`, add the credential, and restart NOVA. TMDb/JustWatch attribution is shown when provider data is used. No full-length copyrighted video is embedded or hosted.

## Run

From the project root, run:

```bash
npm start
```

Open `http://localhost:3000`. Node 18+ is required; the app has no required npm dependencies.

For a dev preview bound to all interfaces:

```bash
node server.js
```

The server listens on `0.0.0.0:${PORT:-3000}`.

## Deploy from GitHub

This is a Node.js app with server-side `/api/*` routes. GitHub Pages cannot run `server.js`, so the complete app will not work by selecting the repository as a Pages site alone. The included `render.yaml` configures a Render Web Service: push the repository to GitHub, connect that repo in Render, and let it build with `npm install` and start with `npm start`. The Wikidata/Cinemeta catalog works without a secret; `TMDB_API_KEY` is optional and can be set in the hosting provider's environment settings for provider-level availability. Do not commit a `.env` file.

## Project structure

```text
nova/
├── server.js                 # Static server + cached API proxy
├── classics.json             # Curated public-domain catalog (Classics channel)
├── scripts/                  # Catalog builder + loglines
├── .env.example               # TMDb credential template (copy to ignored .env)
├── package.json
├── README.md
└── public/
    ├── index.html            # 1. Home
    ├── movies.html           # 2. Movies
    ├── series.html           # 3. Series
    ├── title.html            # 4. Title details
    ├── classics.html         # Classics (public domain)
    ├── watch.html            # Public-domain film player
    ├── india.html            # Indian cinema catalog
    ├── india-title.html      # Indian film details and legal availability
    ├── world.html            # Global country/language/media catalog
    ├── world-title.html      # Global title details and market links
    ├── my-list.html          # My List
    ├── css/
    │   └── styles.css        # Design system, layout, responsive rules
    ├── assets/
    │   ├── nova-mark.svg
    │   └── favicon.svg
    └── js/
        ├── icons.js          # Inline SVG icon set
        ├── dom.js            # DOM, formatting and image helpers
        ├── api.js            # Client with in-memory cache
        ├── store.js          # My List, progress, watched episodes
        ├── components.js     # Nav, cards, rows, search, trailer, toast
        └── pages/
            ├── home.js
            ├── browse.js
            ├── title.js
            ├── classics.js
            ├── watch.js
            ├── india.js
            ├── india-title.js
            ├── world.js
            ├── world-title.js
            └── my-list.js
```

## API proxy

| Endpoint | Upstream |
| --- | --- |
| `/api/catalog?type=movie&catalog=top&genre=Action&skip=0` | Cinemeta catalog |
| `/api/catalog?type=series&catalog=top&search=dune` | Cinemeta search |
| `/api/meta?type=movie&id=tt1375666` | Cinemeta metadata |
| `/api/series?imdb=tt0903747` | TVmaze lookup + episodes |
| `/api/classics` · `/api/classics?id=…` | Curated public-domain catalog (local `classics.json`) |
| `/api/india/status` | Active Indian catalog source and provider-data mode |
| `/api/india/catalog?language=hi&genre=28&year=2024&page=1` | Indian film catalog via Wikidata by default; TMDb when configured |
| `/api/india/movie?id=Q843949` | Indian title details, Cinemeta enrichment and legal search link |
| `/api/world/config` | ISO country/territory list, country language records, media types and genres |
| `/api/world/filters?country=IN&media=movie` | Language options for a country/media selection |
| `/api/world/catalog?country=IN&media=movie&page=1` | Global movie/TV catalog filtered by country and facets |
| `/api/world/title?id=Q229633&country=IN&market=US&media=movie` | World title details and market-specific legal availability |
| `/api/health` | Local health check |

Responses are cached in memory: country/language configuration 7 days, catalog pages 6 hours, title details 12 hours, Cinemeta metadata 1 hour, TVmaze 6 hours, and optional TMDb catalog/details/providers for 10 minutes to 12 hours.

## Features

- Auto-rotating hero with progress indicator, pause on hover, and reduced-motion support
- Horizontal rows with scroll-snap and accessible arrow controls
- Hover-expanded cards with save and trailer actions
- Full-screen search with debounced requests and race-condition protection
- Season tabs and per-episode watched state
- Indian cinema discovery across language, genre, year and text search
- World cinema catalog across ISO country/territory codes, media types, country-language facets and genres
- Country-specific JustWatch search links, with optional TMDb provider availability
- Watchlist, Continue Watching progress, and recently viewed in `localStorage`
- Skeleton loaders, graceful image fallbacks, empty and error states
- Responsive layout with a native-feeling mobile tab bar
- Keyboard support: `/` search, `Esc` close, focus-visible styles

## Notes

- Ratings and availability come from public metadata; "Where to Watch" opens JustWatch in a new tab.
- My List is device-local. No account or backend database is required.
- The UI is a demo and is not affiliated with Netflix, IMDb, TMDB, Cinemeta, or TVmaze.
