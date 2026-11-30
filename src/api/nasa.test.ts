import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { server } from '../test/server';
import { fetchApod } from './nasa';

const APOD_BASE = 'https://science.nasa.gov/wp-json/wp/v2/apod-basic';
const APOD_URL = `${APOD_BASE}/240704`;

const RESPONSE = {
  date: '2024-07-04',
  title: 'A Galaxy',
  explanation: '<p>A <b>distant</b> galaxy.</p>',
  media_type: 'image',
  hdurl: 'https://img.test/galaxy.jpg',
  permalink: 'https://apod.test/240704',
  copyright: 'A. Stronomer',
};

describe('fetchApod', () => {
  it('maps the snake_case response onto the Apod shape', async () => {
    server.use(http.get(APOD_URL, () => HttpResponse.json(RESPONSE)));

    await expect(fetchApod('2024-07-04')).resolves.toEqual({
      date: '2024-07-04',
      title: 'A Galaxy',
      explanation: 'A distant galaxy.',
      mediaType: 'image',
      imageUrl: 'https://img.test/galaxy.jpg',
      alt: undefined,
      credit: undefined,
      copyright: 'A. Stronomer',
      sourceUrl: 'https://apod.test/240704',
    });
  });

  it('rejects dates before the archive starts without calling the API', async () => {
    let called = false;
    server.use(
      http.get(`${APOD_BASE}/:id`, () => {
        called = true;
        return HttpResponse.json({});
      }),
    );

    await expect(fetchApod('1995-06-15')).rejects.toMatchObject({
      kind: 'not-found',
    });
    expect(called).toBe(false);
  });

  it('fetches the first archive date', async () => {
    server.use(
      http.get(`${APOD_BASE}/950616`, () =>
        HttpResponse.json({ ...RESPONSE, date: '1995-06-16' }),
      ),
    );

    await expect(fetchApod('1995-06-16')).resolves.toMatchObject({
      date: '1995-06-16',
    });
  });

  it('rejects a response whose date differs from the requested one', async () => {
    server.use(
      http.get(`${APOD_BASE}/240704`, () =>
        HttpResponse.json({ ...RESPONSE, date: '2025-07-04' }),
      ),
    );

    await expect(fetchApod('2024-07-04')).rejects.toMatchObject({
      kind: 'not-found',
    });
  });
});
