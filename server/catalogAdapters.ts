import type {
  ExternalSourceStatus,
  ManhwaItem,
  OfficialLink,
  ProtagonistGender,
  PublicationStatus,
  RomanceLevel,
} from '../src/types/manhwa.ts';

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

const CATALOG_TTL_MS = 15 * 60 * 1000;
const cache = new Map<string, CacheEntry<unknown>>();

function getCached<T>(key: string): T | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }
  return entry.data as T;
}

function setCached<T>(key: string, data: T, ttlMs = CATALOG_TTL_MS): void {
  cache.set(key, { data, expiresAt: Date.now() + ttlMs });
}

function stripHtml(raw: string | null | undefined): string {
  if (!raw) return '';
  return raw
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const KNOWN_THEME_MAP: Record<string, string> = {
  'Reincarnation': 'Reincarnation',
  'Time Manipulation': 'Regression',
  'Time Skip': 'Time Travel',
  'Revenge': 'Revenge',
  'Video Games': 'System',
  'RPG': 'System',
  'Dungeon': 'Dungeon',
  'Dungeons': 'Dungeon',
  'School': 'Academy',
  'Magic': 'Academy',
  'Martial Arts': 'Murim',
  'Wuxia': 'Murim',
  'Cultivation': 'Cultivation',
  'Survival': 'Survival',
  'Post-Apocalyptic': 'Apocalypse',
  'Necromancy': 'Necromancy',
  'Monsters': 'Dungeon',
  'Isekai': 'Reincarnation',
  'Villainess': 'Villain',
  'Anti-Hero': 'Antihero',
};

const KNOWN_PROTAGONIST_TAGS: Record<string, string> = {
  'Anti-Hero': 'Antihero',
  'Villainess': 'Villain',
  'Male Protagonist': 'Male',
  'Female Protagonist': 'Female',
};

function inferProtagonistFromText(
  tags: string[],
  synopsis: string
): { traits: string[]; gender: ProtagonistGender } {
  const traits = new Set<string>();
  let gender: ProtagonistGender = 'unknown';

  for (const tag of tags) {
    if (KNOWN_PROTAGONIST_TAGS[tag] === 'Male') gender = 'male';
    if (KNOWN_PROTAGONIST_TAGS[tag] === 'Female') gender = 'female';
    if (KNOWN_PROTAGONIST_TAGS[tag] === 'Antihero') traits.add('Antihero');
    if (KNOWN_PROTAGONIST_TAGS[tag] === 'Villain') traits.add('Villain');
  }

  const lower = synopsis.toLowerCase();
  if (lower.includes('weakest') || lower.includes('weak-to-strong') || lower.includes('lowest rank')) {
    traits.add('Weak to Strong');
  }
  if (lower.includes('overpowered') || lower.includes('unrivaled') || lower.includes('strongest')) {
    traits.add('Overpowered');
  }
  if (lower.includes('genius') || lower.includes('prodigy')) {
    traits.add('Genius');
  }
  if (lower.includes('ruthless') || lower.includes('merciless')) {
    traits.add('Ruthless');
  }
  if (lower.includes('cunning') || lower.includes('strategist') || lower.includes('calculat')) {
    traits.add('Intelligent');
  }
  if (lower.includes('cold') || lower.includes('stoic')) {
    traits.add('Cold');
  }

  return { traits: Array.from(traits), gender };
}

function inferThemesFromText(genres: string[], tags: string[], synopsis: string): string[] {
  const result = new Set<string>();
  for (const tag of tags) {
    const mapped = KNOWN_THEME_MAP[tag];
    if (mapped && !['Villain', 'Antihero'].includes(mapped)) {
      result.add(mapped);
    }
  }
  if (genres.includes('Martial Arts')) result.add('Murim');

  const lower = synopsis.toLowerCase();
  if (lower.includes('regress') || lower.includes('back in time') || lower.includes('sent back')) result.add('Regression');
  if (lower.includes('reincarnat') || lower.includes('reborn')) result.add('Reincarnation');
  if (lower.includes('revenge') || lower.includes('vengeance')) result.add('Revenge');
  if (lower.includes('system') || lower.includes('status window') || lower.includes('level up')) result.add('System');
  if (lower.includes('dungeon') || lower.includes('gate')) result.add('Dungeon');
  if (lower.includes('academy') || lower.includes('magic school')) result.add('Academy');
  if (lower.includes('murim') || lower.includes('sect') || lower.includes('martial')) result.add('Murim');
  if (lower.includes('cultivat') || lower.includes('qi')) result.add('Cultivation');
  if (lower.includes('necromanc') || lower.includes('shadow') || lower.includes('undead')) result.add('Necromancy');
  if (lower.includes('tower') && (lower.includes('climb') || lower.includes('floor'))) result.add('Tower');
  if (lower.includes('surviv')) result.add('Survival');
  if (lower.includes('apocalyp') || lower.includes('ruined world')) result.add('Apocalypse');
  if (lower.includes('time travel')) result.add('Time Travel');

  return Array.from(result);
}

function inferRomanceLevel(genres: string[], tags: string[]): RomanceLevel {
  if (genres.includes('Romance')) {
    if (tags.includes('Slow Burn') || tags.includes('Action')) return 'moderate';
    return 'heavy';
  }
  if (tags.includes('Romantic Subplot')) return 'minimal';
  if (genres.includes('Action') || genres.includes('Horror') || genres.includes('Thriller')) {
    return 'none';
  }
  return 'unknown';
}

function inferMoods(genres: string[], tags: string[]): string[] {
  const moods = new Set<string>();
  if (genres.includes('Action')) moods.add('Action-packed');
  if (genres.includes('Fantasy')) moods.add('Epic fantasy');
  if (genres.includes('Mystery') || genres.includes('Psychological')) moods.add('Mystery');
  if (genres.includes('Drama') || genres.includes('Romance')) moods.add('Emotional');
  if (genres.includes('Horror') || genres.includes('Thriller') || tags.includes('Gore')) moods.add('Dark');
  if (genres.includes('Slice of Life') || genres.includes('Comedy')) moods.add('Relaxing');
  return Array.from(moods);
}

function mapAniListStatus(status: string | null | undefined): PublicationStatus {
  switch (status) {
    case 'FINISHED':
      return 'completed';
    case 'RELEASING':
      return 'ongoing';
    case 'HIATUS':
      return 'hiatus';
    case 'CANCELLED':
      return 'cancelled';
    default:
      return 'unknown';
  }
}

function mapMangaDexStatus(status: string | null | undefined): PublicationStatus {
  switch (status) {
    case 'completed':
      return 'completed';
    case 'ongoing':
      return 'ongoing';
    case 'hiatus':
      return 'hiatus';
    case 'cancelled':
      return 'cancelled';
    default:
      return 'unknown';
  }
}

interface AniListMedia {
  id: number;
  title: { romaji?: string; english?: string; native?: string };
  synonyms?: string[];
  description?: string;
  genres?: string[];
  tags?: Array<{ name: string; isMediaSpoiler?: boolean; rank?: number }>;
  status?: string;
  chapters?: number | null;
  startDate?: { year?: number | null };
  averageScore?: number | null;
  popularity?: number | null;
  coverImage?: { extraLarge?: string; large?: string };
  bannerImage?: string | null;
  staff?: { edges?: Array<{ role?: string; node?: { name?: { full?: string } } }> };
  externalLinks?: Array<{ site?: string; url?: string; type?: string }>;
  siteUrl?: string;
}

const OFFICIAL_SITES = new Set([
  'WEBTOON',
  'LINE Webtoon',
  'Tapas',
  'Tappytoon',
  'Lezhin Comics',
  'Manta',
  'Pocket Comics',
  'KakaoPage',
  'Naver Webtoon',
  'Official Site',
]);

function normalizeAniListMedia(media: AniListMedia): ManhwaItem {
  const title = media.title?.english || media.title?.romaji || media.title?.native || `AniList #${media.id}`;
  const altSet = new Set<string>();
  if (media.title?.romaji && media.title.romaji !== title) altSet.add(media.title.romaji);
  if (media.title?.native && media.title.native !== title) altSet.add(media.title.native);
  for (const s of media.synonyms || []) {
    if (s && s !== title) altSet.add(s);
  }

  const synopsis = stripHtml(media.description);
  const genres = (media.genres || []).filter((g) => g !== 'Hentai' && g !== 'Ecchi');
  const tagNames = (media.tags || [])
    .filter((t) => !t.isMediaSpoiler && (t.rank ?? 50) >= 40)
    .map((t) => t.name);

  const staffEdges = media.staff?.edges || [];
  const storyAuthor =
    staffEdges.find((e) => e.role?.toLowerCase().includes('story'))?.node?.name?.full ||
    staffEdges[0]?.node?.name?.full ||
    'Unknown';
  const artistName =
    staffEdges.find((e) => e.role?.toLowerCase().includes('art'))?.node?.name?.full ||
    storyAuthor;

  const { traits, gender } = inferProtagonistFromText(tagNames, synopsis);
  const themes = inferThemesFromText(genres, tagNames, synopsis);
  const romanceLevel = inferRomanceLevel(genres, tagNames);
  const readingMoods = inferMoods(genres, tagNames);

  const contentWarnings = tagNames.filter((t) =>
    ['Gore', 'Violence', 'Psychological', 'Bullying', 'Suicide', 'Trauma'].includes(t)
  );

  const officialLinks: OfficialLink[] = [];
  for (const link of media.externalLinks || []) {
    if (link.url && link.site && (OFFICIAL_SITES.has(link.site) || link.type === 'STREAMING')) {
      officialLinks.push({ platform: link.site, url: link.url });
    }
  }

  const rawCover = media.coverImage?.extraLarge || media.coverImage?.large || '';
  const coverImage = rawCover ? `/api/media/cover?url=${encodeURIComponent(rawCover)}` : '';
  const rawBanner = media.bannerImage || '';
  const bannerImage = rawBanner ? `/api/media/cover?url=${encodeURIComponent(rawBanner)}` : '';

  return {
    id: `al_${media.id}`,
    title,
    alternativeTitles: Array.from(altSet).slice(0, 10),
    synopsis: synopsis || 'No verified synopsis provided by source.',
    author: storyAuthor,
    artist: artistName,
    genres,
    themes,
    protagonistTypes: traits,
    protagonistGender: gender,
    romanceLevel,
    publicationStatus: mapAniListStatus(media.status),
    chapterCount: media.chapters ?? null,
    releaseYear: media.startDate?.year ?? null,
    externalScore: media.averageScore ? Number((media.averageScore / 10).toFixed(1)) : null,
    popularity: media.popularity ?? null,
    artStyle: genres.includes('Action') || genres.includes('Fantasy') ? 'Full Color Webtoon' : 'Webtoon',
    readingMoods,
    contentWarnings,
    coverImage,
    bannerImage,
    officialLinks,
    officialUrl: officialLinks[0]?.url || '',
    officialPlatform: officialLinks[0]?.platform || '',
    sourceName: 'anilist',
    sourceId: String(media.id),
    sourceUrl: media.siteUrl || `https://anilist.co/manga/${media.id}`,
    lastVerifiedAt: new Date().toISOString(),
    verificationStatus: 'verified',
    isPublished: true,
  };
}

const ANILIST_LIST_QUERY = `
query ($page: Int, $perPage: Int, $search: String, $sort: [MediaSort]) {
  Page(page: $page, perPage: $perPage) {
    media(
      type: MANGA,
      countryOfOrigin: "KR",
      isAdult: false,
      search: $search,
      sort: $sort
    ) {
      id
      title { romaji english native }
      synonyms
      description(asHtml: false)
      genres
      tags { name isMediaSpoiler rank }
      status
      chapters
      startDate { year }
      averageScore
      popularity
      coverImage { extraLarge large }
      bannerImage
      siteUrl
      staff(perPage: 6) {
        edges {
          role
          node { name { full } }
        }
      }
      externalLinks {
        site
        url
        type
      }
    }
  }
}
`;

const ANILIST_BY_ID_QUERY = `
query ($id: Int) {
  Media(id: $id, type: MANGA) {
    id
    title { romaji english native }
    synonyms
    description(asHtml: false)
    genres
    tags { name isMediaSpoiler rank }
    status
    chapters
    startDate { year }
    averageScore
    popularity
    coverImage { extraLarge large }
    bannerImage
    siteUrl
    staff(perPage: 6) {
      edges {
        role
        node { name { full } }
      }
    }
    externalLinks {
      site
      url
      type
    }
  }
}
`;

const sourceMetrics: Record<'anilist' | 'mangadex', { status: 'healthy' | 'degraded' | 'offline'; lastCheckedAt: string; latencyMs: number | null }> = {
  anilist: { status: 'healthy', lastCheckedAt: new Date().toISOString(), latencyMs: null },
  mangadex: { status: 'healthy', lastCheckedAt: new Date().toISOString(), latencyMs: null },
};

export async function fetchAniListManhwa(options: {
  page?: number;
  perPage?: number;
  search?: string;
  sort?: string[];
} = {}): Promise<ManhwaItem[]> {
  const page = options.page ?? 1;
  const perPage = Math.min(options.perPage ?? 40, 50);
  const search = options.search?.trim() || undefined;
  const sort = options.sort ?? (search ? ['SEARCH_MATCH'] : ['POPULARITY_DESC']);
  const cacheKey = `al:${page}:${perPage}:${search ?? ''}:${sort.join(',')}`;

  const cached = getCached<ManhwaItem[]>(cacheKey);
  if (cached) return cached;

  const started = Date.now();
  try {
    const res = await fetch('https://graphql.anilist.co', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'User-Agent': 'PANELITH/1.0',
      },
      body: JSON.stringify({
        query: ANILIST_LIST_QUERY,
        variables: { page, perPage, search, sort },
      }),
      signal: AbortSignal.timeout(12000),
    });

    if (!res.ok) {
      sourceMetrics.anilist = { status: 'degraded', lastCheckedAt: new Date().toISOString(), latencyMs: Date.now() - started };
      throw new Error(`AniList HTTP ${res.status}`);
    }

    const json = (await res.json()) as { data?: { Page?: { media?: AniListMedia[] } } };
    const mediaList = json.data?.Page?.media || [];
    const normalized = mediaList.map(normalizeAniListMedia);
    sourceMetrics.anilist = { status: 'healthy', lastCheckedAt: new Date().toISOString(), latencyMs: Date.now() - started };
    setCached(cacheKey, normalized);
    return normalized;
  } catch (error) {
    sourceMetrics.anilist = { status: 'offline', lastCheckedAt: new Date().toISOString(), latencyMs: Date.now() - started };
    console.error('AniList adapter error:', error);
    return [];
  }
}

export async function fetchAniListById(anilistId: number): Promise<ManhwaItem | null> {
  const cacheKey = `al_id:${anilistId}`;
  const cached = getCached<ManhwaItem>(cacheKey);
  if (cached) return cached;

  try {
    const res = await fetch('https://graphql.anilist.co', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'User-Agent': 'PANELITH/1.0',
      },
      body: JSON.stringify({
        query: ANILIST_BY_ID_QUERY,
        variables: { id: anilistId },
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { data?: { Media?: AniListMedia } };
    if (!json.data?.Media) return null;
    const item = normalizeAniListMedia(json.data.Media);
    setCached(cacheKey, item);
    return item;
  } catch {
    return null;
  }
}

interface MangaDexManga {
  id: string;
  attributes: {
    title?: Record<string, string>;
    altTitles?: Array<Record<string, string>>;
    description?: Record<string, string>;
    status?: string;
    lastChapter?: string | null;
    year?: number | null;
    tags?: Array<{ attributes?: { name?: { en?: string }; group?: string } }>;
    links?: Record<string, string>;
  };
  relationships?: Array<{
    type: string;
    attributes?: { name?: string; fileName?: string };
  }>;
}

function normalizeMangaDexManga(item: MangaDexManga): ManhwaItem {
  const attrs = item.attributes || {};
  const title =
    attrs.title?.en ||
    attrs.title?.['ko-ro'] ||
    Object.values(attrs.title || {})[0] ||
    `MangaDex #${item.id}`;

  const altSet = new Set<string>();
  for (const alt of attrs.altTitles || []) {
    for (const val of Object.values(alt)) {
      if (val && val !== title) altSet.add(val);
    }
  }

  const synopsis = stripHtml(attrs.description?.en || Object.values(attrs.description || {})[0] || '');
  const genres: string[] = [];
  const rawTags: string[] = [];
  for (const tag of attrs.tags || []) {
    const name = tag.attributes?.name?.en;
    const group = tag.attributes?.group;
    if (!name) continue;
    if (group === 'genre') genres.push(name);
    else rawTags.push(name);
  }

  const authorRel = (item.relationships || []).find((r) => r.type === 'author');
  const artistRel = (item.relationships || []).find((r) => r.type === 'artist');
  const coverRel = (item.relationships || []).find((r) => r.type === 'cover_art');

  const rawCover = coverRel?.attributes?.fileName
    ? `https://uploads.mangadex.org/covers/${item.id}/${coverRel.attributes.fileName}.512.jpg`
    : '';
  const coverImage = rawCover ? `/api/media/cover?url=${encodeURIComponent(rawCover)}` : '';

  const parsedChapter = attrs.lastChapter ? Number(attrs.lastChapter) : null;
  const chapterCount = parsedChapter && Number.isFinite(parsedChapter) ? parsedChapter : null;

  const { traits, gender } = inferProtagonistFromText(rawTags, synopsis);
  const themes = inferThemesFromText(genres, rawTags, synopsis);
  const romanceLevel = inferRomanceLevel(genres, rawTags);
  const readingMoods = inferMoods(genres, rawTags);

  const officialLinks: OfficialLink[] = [];
  if (attrs.links?.engtl) {
    officialLinks.push({ platform: 'Official English', url: attrs.links.engtl });
  }
  if (attrs.links?.raw && attrs.links.raw.startsWith('http')) {
    officialLinks.push({ platform: 'Official Korean Raw', url: attrs.links.raw });
  }

  return {
    id: `md_${item.id}`,
    title,
    alternativeTitles: Array.from(altSet).slice(0, 10),
    synopsis: synopsis || 'No verified English synopsis available from MangaDex.',
    author: authorRel?.attributes?.name || 'Unknown',
    artist: artistRel?.attributes?.name || authorRel?.attributes?.name || 'Unknown',
    genres,
    themes,
    protagonistTypes: traits,
    protagonistGender: gender,
    romanceLevel,
    publicationStatus: mapMangaDexStatus(attrs.status),
    chapterCount,
    releaseYear: attrs.year ?? null,
    externalScore: null,
    popularity: null,
    artStyle: 'Webtoon',
    readingMoods,
    contentWarnings: [],
    coverImage,
    bannerImage: '',
    officialLinks,
    officialUrl: officialLinks[0]?.url || '',
    officialPlatform: officialLinks[0]?.platform || '',
    sourceName: 'mangadex',
    sourceId: item.id,
    sourceUrl: `https://mangadex.org/title/${item.id}`,
    lastVerifiedAt: new Date().toISOString(),
    verificationStatus: 'verified',
    isPublished: true,
  };
}

export async function fetchMangaDexManhwa(options: {
  limit?: number;
  offset?: number;
  title?: string;
} = {}): Promise<ManhwaItem[]> {
  const limit = Math.min(options.limit ?? 24, 40);
  const offset = options.offset ?? 0;
  const title = options.title?.trim() || '';
  const cacheKey = `md:${limit}:${offset}:${title}`;

  const cached = getCached<ManhwaItem[]>(cacheKey);
  if (cached) return cached;

  const started = Date.now();
  try {
    const params = new URLSearchParams();
    params.append('originalLanguage[]', 'ko');
    params.append('includes[]', 'cover_art');
    params.append('includes[]', 'author');
    params.append('includes[]', 'artist');
    params.append('contentRating[]', 'safe');
    params.append('contentRating[]', 'suggestive');
    params.set('limit', String(limit));
    params.set('offset', String(offset));
    if (title) {
      params.set('title', title);
    } else {
      params.set('order[followedCount]', 'desc');
    }

    const res = await fetch(`https://api.mangadex.org/manga?${params.toString()}`, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'PANELITH/1.0 (https://panelith.app)',
      },
      signal: AbortSignal.timeout(12000),
    });

    if (!res.ok) {
      sourceMetrics.mangadex = { status: 'degraded', lastCheckedAt: new Date().toISOString(), latencyMs: Date.now() - started };
      return [];
    }

    const json = (await res.json()) as { data?: MangaDexManga[] };
    const normalized = (json.data || []).map(normalizeMangaDexManga);
    sourceMetrics.mangadex = { status: 'healthy', lastCheckedAt: new Date().toISOString(), latencyMs: Date.now() - started };
    setCached(cacheKey, normalized);
    return normalized;
  } catch (error) {
    sourceMetrics.mangadex = { status: 'offline', lastCheckedAt: new Date().toISOString(), latencyMs: Date.now() - started };
    console.error('MangaDex adapter error:', error);
    return [];
  }
}

export async function fetchMangaDexById(uuid: string): Promise<ManhwaItem | null> {
  const cacheKey = `md_id:${uuid}`;
  const cached = getCached<ManhwaItem>(cacheKey);
  if (cached) return cached;

  try {
    const params = new URLSearchParams();
    params.append('includes[]', 'cover_art');
    params.append('includes[]', 'author');
    params.append('includes[]', 'artist');
    const res = await fetch(`https://api.mangadex.org/manga/${encodeURIComponent(uuid)}?${params.toString()}`, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'PANELITH/1.0',
      },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { data?: MangaDexManga };
    if (!json.data) return null;
    const item = normalizeMangaDexManga(json.data);
    setCached(cacheKey, item);
    return item;
  } catch {
    return null;
  }
}

export async function getUnifiedCatalog(options: {
  search?: string;
  page?: number;
  limit?: number;
} = {}): Promise<ManhwaItem[]> {
  const search = options.search?.trim();
  const page = options.page ?? 1;

  if (search) {
    const [alResults, mdResults] = await Promise.all([
      fetchAniListManhwa({ page, perPage: 30, search }),
      fetchMangaDexManhwa({ limit: 15, offset: (page - 1) * 15, title: search }),
    ]);
    return deduplicateCatalog([...alResults, ...mdResults]);
  }

  const cacheKey = `unified:p${page}`;
  const cached = getCached<ManhwaItem[]>(cacheKey);
  if (cached) return cached;

  const [alPopular, alTopRated, mdPopular] = await Promise.all([
    fetchAniListManhwa({ page, perPage: 40, sort: ['POPULARITY_DESC'] }),
    fetchAniListManhwa({ page, perPage: 30, sort: ['SCORE_DESC'] }),
    fetchMangaDexManhwa({ limit: 20, offset: (page - 1) * 20 }),
  ]);

  const combined = deduplicateCatalog([...alPopular, ...alTopRated, ...mdPopular]);
  setCached(cacheKey, combined);
  return combined;
}

function deduplicateCatalog(items: ManhwaItem[]): ManhwaItem[] {
  const seenTitles = new Set<string>();
  const result: ManhwaItem[] = [];
  for (const item of items) {
    const key = item.title.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!key || seenTitles.has(key)) continue;
    seenTitles.add(key);
    result.push(item);
  }
  return result;
}

export async function getManhwaById(id: string): Promise<ManhwaItem | null> {
  if (id.startsWith('al_')) {
    const numericId = Number(id.slice(3));
    if (Number.isInteger(numericId) && numericId > 0) {
      return fetchAniListById(numericId);
    }
  }
  if (id.startsWith('md_')) {
    const uuid = id.slice(3);
    if (/^[a-f0-9-]{36}$/i.test(uuid)) {
      return fetchMangaDexById(uuid);
    }
  }
  return null;
}

export function getExternalSourcesHealth(): ExternalSourceStatus[] {
  const cachedCount = Array.from(cache.values()).reduce((acc, entry) => {
    return acc + (Array.isArray(entry.data) ? entry.data.length : 1);
  }, 0);

  return [
    {
      id: 'anilist',
      name: 'AniList GraphQL API',
      baseUrl: 'https://graphql.anilist.co',
      status: sourceMetrics.anilist.status,
      attribution: 'Metadata & cover assets sourced from AniList (KR origin filter).',
      rateLimitNote: '90 requests / minute limit; cached 15 min.',
      lastCheckedAt: sourceMetrics.anilist.lastCheckedAt,
      cachedTitles: cachedCount,
      latencyMs: sourceMetrics.anilist.latencyMs,
    },
    {
      id: 'mangadex',
      name: 'MangaDex REST API v5',
      baseUrl: 'https://api.mangadex.org',
      status: sourceMetrics.mangadex.status,
      attribution: 'Metadata & cover assets sourced via MangaDex API (originalLanguage=ko).',
      rateLimitNote: '5 requests / second limit; cached 15 min.',
      lastCheckedAt: sourceMetrics.mangadex.lastCheckedAt,
      cachedTitles: cachedCount,
      latencyMs: sourceMetrics.mangadex.latencyMs,
    },
  ];
}
