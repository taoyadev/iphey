import { describe, expect, it, vi } from 'vitest';
import {
  compareWithNetwork,
  countryName,
  formatOffset,
  languageName,
  readLocalFacts,
  refineLocalFacts,
  zoneOffsetMinutes,
} from '../live-facts';
import type { LocalFacts } from '../live-facts';

const chromeMac =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const safariMac =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15';
const chromeWindows =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const iphone =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';
const android =
  'Mozilla/5.0 (Linux; Android 14; SM-S928B) AppleWebKit/537.36 (KHTML, like Gecko)';

function browserWindow(userAgent: string, navigator: Record<string, unknown> = {}): Window {
  return {
    navigator: {
      userAgent,
      languages: ['en-US', 'en'],
      hardwareConcurrency: 8,
      deviceMemory: 8,
      maxTouchPoints: 0,
      cookieEnabled: true,
      doNotTrack: '1',
      globalPrivacyControl: false,
      ...navigator,
    },
    screen: { width: 1920, height: 1080, colorDepth: 24 },
    innerWidth: 1280,
    innerHeight: 720,
    devicePixelRatio: 2,
  } as unknown as Window;
}

describe('passive local facts', () => {
  it.each([
    [chromeMac, 'Chrome', '131.0.0.0', 'macOS', undefined, 'Desktop'],
    [safariMac, 'Safari', '18.2', 'macOS', undefined, 'Desktop'],
    [
      chromeWindows + ' Edg/131.0.2903.112',
      'Edge', '131.0.2903.112', 'Windows', '10 or 11', 'Desktop',
    ],
    [
      chromeWindows + ' OPR/115.0.0.0',
      'Opera', '115.0.0.0', 'Windows', '10 or 11', 'Desktop',
    ],
    [
      android + ' SamsungBrowser/27.0 Chrome/125.0.6422.165 Mobile Safari/537.36',
      'Samsung Internet', '27.0', 'Android', '14', 'Mobile',
    ],
    [
      'Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0',
      'Firefox', '133.0', 'Linux', undefined, 'Desktop',
    ],
    [
      iphone + ' Version/18.2 Mobile/15E148 Safari/604.1',
      'Safari', '18.2', 'iOS', '18.2', 'Mobile',
    ],
    [
      iphone + ' CriOS/131.0.6778.134 Mobile/15E148 Safari/604.1',
      'Chrome', '131.0.6778.134', 'iOS', '18.2', 'Mobile',
    ],
    [
      iphone + ' FxiOS/133.0 Mobile/15E148 Safari/605.1.15',
      'Firefox', '133.0', 'iOS', '18.2', 'Mobile',
    ],
    [
      iphone + ' EdgiOS/131.0.2903.106 Mobile/15E148 Safari/605.1.15',
      'Edge', '131.0.2903.106', 'iOS', '18.2', 'Mobile',
    ],
    [
      iphone + ' OPT/2.6.0 Mobile/15E148 Safari/604.1',
      'Opera', '2.6.0', 'iOS', '18.2', 'Mobile',
    ],
    [
      android + ' Chrome/131.0.0.0 Mobile Safari/537.36 EdgA/131.0.2903.87',
      'Edge', '131.0.2903.87', 'Android', '14', 'Mobile',
    ],
    [
      'Mozilla/5.0 (iPad; CPU OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1',
      'Safari', '18.2', 'iPadOS', '18.2', 'Tablet',
    ],
    [
      'Mozilla/5.0 (Linux; Android 13; SM-X700) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      'Chrome', '131.0.0.0', 'Android', '13', 'Tablet',
    ],
    [
      'Mozilla/5.0 (X11; CrOS x86_64 16093.68.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.6778.96 Safari/537.36',
      'Chrome', '131.0.6778.96', 'ChromeOS', '16093.68.0', 'Desktop',
    ],
  ] as const)('interprets %s', (ua, browser, browserVersion, os, osVersion, deviceType) => {
    const facts = readLocalFacts(browserWindow(ua));
    expect([facts.browser, facts.browserVersion, facts.os, facts.osVersion, facts.deviceType]).toEqual([
      browser, browserVersion, os, osVersion, deviceType,
    ]);
  });

  it('recognizes desktop-mode iPad and reads passive settings without changing them', () => {
    const facts = readLocalFacts(browserWindow(safariMac, { maxTouchPoints: 5, doNotTrack: '0' }));
    expect(facts).toMatchObject({
      os: 'iPadOS',
      deviceType: 'Tablet',
      userAgent: safariMac,
      languages: ['en-US', 'en'],
      screen: { width: 1920, height: 1080 },
      viewport: { width: 1280, height: 720 },
      pixelRatio: 2,
      colorDepth: 24,
      cpuThreads: 8,
      memoryGb: 8,
      touchPoints: 5,
      cookiesEnabled: true,
      doNotTrack: false,
      globalPrivacyControl: false,
    });
    expect(facts.osVersion).toBeUndefined();
    expect(facts.utcOffsetMinutes).toBe(-new Date(facts.readAt).getTimezoneOffset());
  });

  it('refines Chrome, macOS and Windows using real client hint brand/platform shapes', async () => {
    const data = {
      brands: [{ brand: 'Not_A Brand', version: '24' }, { brand: 'Google Chrome', version: '131' }],
      platform: 'macOS',
      getHighEntropyValues: vi.fn(async () => ({
        platform: 'macOS',
        platformVersion: '15.2.0',
        fullVersionList: [{ brand: 'Google Chrome', version: '131.0.6778.140' }],
      })),
    };
    const win = browserWindow(chromeMac, { userAgentData: data });
    const original = readLocalFacts(win);
    const refined = await refineLocalFacts(original, win);
    expect(data.getHighEntropyValues).toHaveBeenCalledWith(['fullVersionList', 'platformVersion']);
    expect(refined).toMatchObject({ browser: 'Chrome', browserVersion: '131.0.6778.140', osVersion: '15.2.0', readAt: original.readAt });
    expect(original.osVersion).toBeUndefined();
    const windows = browserWindow(chromeWindows, {
      userAgentData: {
        platform: 'Windows',
        getHighEntropyValues: async () => ({ platform: 'Windows', platformVersion: '15.0.0' }),
      },
    });
    expect((await refineLocalFacts(readLocalFacts(windows), windows)).osVersion).toBe('11');
  });

  it('recognizes Brave without reporting its Chrome engine version as a Brave version', async () => {
    const win = browserWindow(chromeMac, {
      brave: { isBrave: async () => true },
      userAgentData: {
        brands: [{ brand: 'Chromium', version: '131' }],
        getHighEntropyValues: async () => ({ fullVersionList: [{ brand: 'Chromium', version: '131.0.6778.140' }] }),
      },
    });
    const result = await refineLocalFacts(readLocalFacts(win), win);
    expect(result.browser).toBe('Brave');
    expect(result.browserVersion).toBeUndefined();
    const branded = browserWindow(chromeMac, {
      userAgentData: { brands: [{ brand: 'Chromium', version: '131' }, { brand: 'Brave', version: '131' }] },
    });
    expect((await refineLocalFacts(readLocalFacts(branded), branded)).browser).toBe('Brave');
  });

  it('retains an identifiable browser and falls back when optional APIs are absent or fail', async () => {
    const edge = browserWindow(chromeWindows + ' Edg/131.0.2903.112', {
      userAgentData: {
        brands: [{ brand: 'Chromium', version: '131' }],
        getHighEntropyValues: async () => { throw new Error('Hints denied'); },
      },
      brave: { isBrave: async () => { throw new Error('Unavailable'); } },
    });
    const original = readLocalFacts(edge);
    expect(await refineLocalFacts(original, edge)).toBe(original);
    const empty = {} as Window;
    const facts = readLocalFacts(empty);
    expect(facts).toMatchObject({ userAgent: '', languages: [], screen: { width: 0, height: 0 } });
    expect(facts.cpuThreads).toBeUndefined();
    expect(facts.memoryGb).toBeUndefined();
    expect(facts.doNotTrack).toBeUndefined();
    expect(facts.globalPrivacyControl).toBeUndefined();
    expect(await refineLocalFacts(facts, empty)).toBe(facts);
    expect(() => readLocalFacts()).not.toThrow();
    const blocked = browserWindow(chromeMac, { languages: undefined, language: 'en-GB', doNotTrack: null });
    expect(readLocalFacts(blocked).languages).toEqual(['en-GB']);
    expect(readLocalFacts(blocked).doNotTrack).toBeUndefined();
  });
});

describe('comparisons at the observation instant', () => {
  const snapshot = (date: string, timezone: string, utcOffsetMinutes: number, languages = ['en-US']): LocalFacts => ({
    ...readLocalFacts(browserWindow(chromeMac)),
    timezone,
    utcOffsetMinutes,
    readAt: Date.parse(date),
    languages,
  });

  it('matches equal offsets across distinct names, including DST dates', () => {
    const winter = snapshot('2026-01-15T12:00:00Z', 'America/New_York', -300);
    const summer = snapshot('2026-07-15T12:00:00Z', 'America/New_York', -240);
    expect(compareWithNetwork(winter, { timezone: 'America/Toronto' })[0].status).toBe('match');
    expect(compareWithNetwork(summer, { timezone: 'America/Toronto' })[0].status).toBe('match');
    expect(compareWithNetwork(winter, { timezone: 'America/Panama' })[0].status).toBe('match');
    expect(compareWithNetwork(summer, { timezone: 'America/Panama' })[0].status).toBe('differs');
    expect(compareWithNetwork(winter, { timezone: 'Europe/London' })[0].status).toBe('differs');
  });

  it('compares half-hour offsets and formats the correct sign', () => {
    const india = snapshot('2026-07-15T12:00:00Z', 'Asia/Kolkata', 330);
    const newfoundland = snapshot('2026-01-15T12:00:00Z', 'America/St_Johns', -210);
    expect(compareWithNetwork(india, { timezone: 'Asia/Colombo' })[0]).toMatchObject({ status: 'match', detail: 'Browser UTC+5:30; IP estimate UTC+5:30.' });
    expect(compareWithNetwork(newfoundland, { timezone: 'America/St_Johns' })[0].status).toBe('match');
    expect(formatOffset(-210)).toBe('UTC-3:30');
    expect(formatOffset(480)).toBe('UTC+8');
    expect(formatOffset(345)).toBe('UTC+5:45');
    expect(formatOffset(0)).toBe('UTC+0');
    expect(formatOffset(NaN)).toBe('Not provided');
  });

  it('uses explicit regions only and distinguishes unknown from different', () => {
    const facts = snapshot('2026-01-15T12:00:00Z', 'Europe/London', 0, ['en', 'zh-Hant-TW', 'en-GB']);
    expect(compareWithNetwork(facts, { timezone: 'Etc/UTC', country: 'TW' }).map(row => row.status)).toEqual(['match', 'match']);
    expect(compareWithNetwork(facts, { country: 'FR' }).map(row => row.status)).toEqual(['unknown', 'differs']);
    expect(compareWithNetwork({ ...facts, languages: ['en', 'zh-Hant'] }, { country: 'GB' })[1].status).toBe('unknown');
    expect(compareWithNetwork(facts, { timezone: 'Not/AZone' })[0].status).toBe('unknown');
    expect(compareWithNetwork(facts).map(row => row.status)).toEqual(['unknown', 'unknown']);
    expect(countryName('gb')).toBe('United Kingdom');
    expect(countryName('ZZ')).toBeUndefined();
    expect(countryName()).toBeUndefined();
  });

  it('handles missing Intl APIs without inventing a zone or country name', () => {
    const facts = snapshot('2026-01-15T12:00:00Z', 'Europe/London', 0);
    vi.stubGlobal('Intl', {});
    try {
      expect(readLocalFacts(browserWindow(chromeMac)).timezone).toBeUndefined();
      expect(compareWithNetwork(facts, { timezone: 'Europe/London' })[0].status).toBe('unknown');
      expect(countryName('US')).toBeUndefined();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('labels shown on the homepage', () => {
  it('names languages with their region and keeps unusable tags readable', () => {
    expect(languageName('zh-CN')).toBe('Chinese (China)');
    expect(languageName('de')).toBe('German');
    expect(languageName('not_a_tag')).toBe('not_a_tag');
    expect(languageName('')).toBeUndefined();
  });
  it('reads a zone offset at the given moment and rejects unknown zones', () => {
    expect(zoneOffsetMinutes('America/Los_Angeles', Date.UTC(2026, 11, 28))).toBe(-480);
    expect(zoneOffsetMinutes('America/Los_Angeles', Date.UTC(2026, 6, 1))).toBe(-420);
    expect(zoneOffsetMinutes('Nowhere/Else', Date.UTC(2026, 6, 1))).toBeUndefined();
  });
});
