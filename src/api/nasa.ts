import { stripHtml } from '../lib/html';
import { AlmanacError, fetchJson } from './http';

export interface Apod {
  date: string;
  title: string;
  explanation: string;
  mediaType: 'image' | 'video';
  imageUrl?: string;
  alt?: string;
  credit?: string;
  copyright?: string;
  sourceUrl: string;
}

interface ApodResponse {
  date: string;
  title: string;
  explanation: string;
  media_type: 'image' | 'video';
  hdurl?: string;
  alt?: string;
  credit?: string;
  copyright?: string;
  permalink: string;
}

const BASE = 'https://science.nasa.gov/wp-json/wp/v2/apod-basic';
const SOURCE = 'NASA APOD';

// First APOD entry (apod.nasa.gov/apod/ap950616.html); earlier dates have no data.
export const APOD_FIRST_DATE = '1995-06-16';

function toApodId(date: string): string {
  return date.replace(/-/g, '').slice(2);
}

const DISPLAY_WIDTH = 1200;

function toDisplayImage(url: string | undefined): string | undefined {
  if (!url) return url;
  try {
    const parsed = new URL(url);
    const w = Number(parsed.searchParams.get('w'));
    const h = Number(parsed.searchParams.get('h'));
    if (!w || !h || w <= DISPLAY_WIDTH) return url;
    parsed.searchParams.set('w', String(DISPLAY_WIDTH));
    parsed.searchParams.set('h', String(Math.round((DISPLAY_WIDTH * h) / w)));
    return parsed.toString();
  } catch {
    return url;
  }
}

function toApod(response: ApodResponse): Apod {
  return {
    date: response.date,
    title: response.title,
    explanation: stripHtml(response.explanation),
    mediaType: response.media_type,
    imageUrl: toDisplayImage(response.hdurl),
    alt: response.alt,
    credit: response.credit,
    copyright: response.copyright,
    sourceUrl: response.permalink,
  };
}

export async function fetchApod(
  date: string,
  signal?: AbortSignal,
): Promise<Apod> {
  // The endpoint takes YYMMDD ids, so a pre-1995 date would silently map onto
  // a 2000s entry (1925-05-01 -> 250501 -> 2025-05-01).
  if (date < APOD_FIRST_DATE) {
    throw new AlmanacError(
      SOURCE,
      'not-found',
      `No APOD before ${APOD_FIRST_DATE}`,
    );
  }

  const response = await fetchJson<ApodResponse>(
    `${BASE}/${toApodId(date)}`,
    SOURCE,
    signal,
  );

  if (response.date !== date) {
    throw new AlmanacError(SOURCE, 'not-found', `No APOD for ${date}`);
  }

  return toApod(response);
}
