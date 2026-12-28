export interface LocalFacts {
  browser?: string;
  browserVersion?: string;
  os?: string;
  osVersion?: string;
  deviceType: 'Desktop' | 'Mobile' | 'Tablet';
  userAgent: string;
  languages: string[];
  timezone?: string;
  utcOffsetMinutes: number;
  readAt: number;
  screen: { width: number; height: number };
  viewport: { width: number; height: number };
  pixelRatio: number;
  colorDepth: number;
  cpuThreads?: number;
  memoryGb?: number;
  touchPoints: number;
  cookiesEnabled: boolean;
  doNotTrack?: boolean;
  globalPrivacyControl?: boolean;
}

type Brand = { brand: string; version: string };
type ClientHints = {
  brands?: Brand[];
  fullVersionList?: Brand[];
  platform?: string;
  platformVersion?: string;
};
type LocalNavigator = Navigator & {
  deviceMemory?: number;
  globalPrivacyControl?: boolean;
  brave?: { isBrave?: () => Promise<boolean> };
  userAgentData?: ClientHints & {
    getHighEntropyValues?: (hints: string[]) => Promise<ClientHints>;
  };
};

const attempt = <T>(read: () => T): T | undefined => {
  try {
    return read();
  } catch {
    return undefined;
  }
};
const localWindow = (win?: Window) => win ?? (typeof window === 'undefined' ? undefined : window);
const nonnegative = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : undefined);
const positive = (n: unknown) => {
  const value = nonnegative(n);
  return value !== undefined && value > 0 ? value : undefined;
};
const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : undefined);
const version = (value: unknown) => {
  const candidate = text(value);
  return candidate && /^\d+(?:[._]\d+)*$/.test(candidate) ? candidate.replace(/_/g, '.') : undefined;
};

function browserFromUA(ua: string): Pick<LocalFacts, 'browser' | 'browserVersion'> {
  // Chromium and iOS UAs contain compatibility tokens for other browsers.
  const patterns: [string, RegExp][] = [
    ['Brave', /\bBrave\/([\d.]+)/i],
    ['Edge', /\b(?:Edg|EdgA|EdgiOS|Edge)\/([\d.]+)/i],
    ['Opera', /\b(?:OPR|OPiOS|OPT)\/([\d.]+)/i],
    ['Samsung Internet', /\bSamsungBrowser\/([\d.]+)/i],
    ['Firefox', /\b(?:Firefox|FxiOS)\/([\d.]+)/i],
    ['Chrome', /\b(?:Chrome|CriOS)\/([\d.]+)/i],
    ['Chromium', /\bChromium\/([\d.]+)/i],
  ];
  for (const [browser, pattern] of patterns) {
    const match = ua.match(pattern);
    if (match) return { browser, browserVersion: version(match[1]) };
  }
  const legacyOpera = ua.match(/\bOpera[ /]([\d.]+)/i);
  const safariVersion = ua.match(/\bVersion\/([\d.]+)/i)?.[1];
  if (legacyOpera) return { browser: 'Opera', browserVersion: version(safariVersion ?? legacyOpera[1]) };
  if (safariVersion && /\bSafari\//i.test(ua)) return { browser: 'Safari', browserVersion: version(safariVersion) };
  return {};
}

function systemFromUA(ua: string, touchPoints: number): Pick<LocalFacts, 'os' | 'osVersion' | 'deviceType'> {
  const ios = ua.match(/(?:CPU(?: iPhone)? OS|iPhone OS) ([\d_]+)/i)?.[1];
  const desktopIPad = /\bMacintosh\b/i.test(ua) && touchPoints > 1;
  if (/\biPad\b/i.test(ua) || desktopIPad) return { os: 'iPadOS', osVersion: version(ios), deviceType: 'Tablet' };
  if (/\b(?:iPhone|iPod)\b/i.test(ua)) return { os: 'iOS', osVersion: version(ios), deviceType: 'Mobile' };
  const phone = ua.match(/Windows Phone(?: OS)? ([\d.]+)/i);
  if (phone) return { os: 'Windows Phone', osVersion: version(phone[1]), deviceType: 'Mobile' };
  const android = ua.match(/\bAndroid(?: ([\d.]+))?/i);
  if (android) {
    return { os: 'Android', osVersion: version(android[1]), deviceType: /\bMobile\b/i.test(ua) ? 'Mobile' : 'Tablet' };
  }
  const chromeOS = ua.match(/\bCrOS [^ ;]+ ([\d.]+)/i);
  if (chromeOS) return { os: 'ChromeOS', osVersion: version(chromeOS[1]), deviceType: 'Desktop' };
  const windows = ua.match(/Windows NT ([\d.]+)/i);
  if (windows) {
    const versions: Record<string, string> = {
      '6.0': 'Vista',
      '6.1': '7',
      '6.2': '8',
      '6.3': '8.1',
      '10.0': '10 or 11',
    };
    return { os: 'Windows', osVersion: versions[windows[1]], deviceType: 'Desktop' };
  }
  const mac = ua.match(/Mac OS X(?: ([\d_.]+))?/i);
  if (mac || /\bMacintosh\b/i.test(ua)) {
    const osVersion = version(mac?.[1]);
    return { os: 'macOS', osVersion: osVersion === '10.15.7' ? undefined : osVersion, deviceType: 'Desktop' };
  }
  return {
    os: /\bLinux\b/i.test(ua) ? 'Linux' : undefined,
    deviceType: /\bTablet\b/i.test(ua) ? 'Tablet' : /\bMobile\b/i.test(ua) ? 'Mobile' : 'Desktop',
  };
}

/** Passive reads only; no browser probes, storage or outbound requests. */
export function readLocalFacts(win?: Window): LocalFacts {
  const current = localWindow(win);
  const nav = attempt(() => current?.navigator as LocalNavigator | undefined);
  const display = attempt(() => current?.screen);
  const readAt = Date.now();
  const userAgent = text(attempt(() => nav?.userAgent)) ?? '';
  const touchPoints = nonnegative(attempt(() => nav?.maxTouchPoints)) ?? 0;
  const languages = (attempt(() => Array.from(nav?.languages ?? [])) ?? []).filter(tag => text(tag) !== undefined);
  const language = text(attempt(() => nav?.language));
  if (!languages.length && language) languages.push(language);
  const dnt =
    attempt(() => nav?.doNotTrack) ??
    attempt(() => (current as (Window & { doNotTrack?: string }) | undefined)?.doNotTrack);
  const gpc = attempt(() => nav?.globalPrivacyControl);
  return {
    ...browserFromUA(userAgent),
    ...systemFromUA(userAgent, touchPoints),
    userAgent,
    languages,
    timezone: current ? text(attempt(() => Intl.DateTimeFormat().resolvedOptions().timeZone)) : undefined,
    // Date#getTimezoneOffset has the opposite sign from the UTC offset.
    utcOffsetMinutes: current ? (attempt(() => -new Date(readAt).getTimezoneOffset()) ?? NaN) : NaN,
    readAt,
    screen: {
      width: nonnegative(attempt(() => display?.width)) ?? 0,
      height: nonnegative(attempt(() => display?.height)) ?? 0,
    },
    viewport: {
      width: nonnegative(attempt(() => current?.innerWidth)) ?? 0,
      height: nonnegative(attempt(() => current?.innerHeight)) ?? 0,
    },
    pixelRatio: positive(attempt(() => current?.devicePixelRatio)) ?? 0,
    colorDepth: positive(attempt(() => display?.colorDepth)) ?? 0,
    cpuThreads: positive(attempt(() => nav?.hardwareConcurrency)),
    memoryGb: positive(attempt(() => nav?.deviceMemory)),
    touchPoints,
    cookiesEnabled: attempt(() => nav?.cookieEnabled) === true,
    doNotTrack: dnt === '1' || dnt === 'yes' ? true : dnt === '0' || dnt === 'no' ? false : undefined,
    globalPrivacyControl: typeof gpc === 'boolean' ? gpc : undefined,
  };
}

const brandNames: [string, RegExp][] = [
  ['Brave', /^Brave$/i],
  ['Edge', /^Microsoft Edge$/i],
  ['Opera', /^Opera(?: GX)?$/i],
  ['Samsung Internet', /^Samsung Internet$/i],
  ['Firefox', /^Firefox$/i],
  ['Safari', /^Safari$/i],
  ['Chrome', /^Google Chrome$/i],
  ['Chromium', /^Chromium$/i],
];

function hintedBrowser(brands: Brand[] | undefined, only?: string) {
  if (!Array.isArray(brands)) return undefined;
  for (const [browser, pattern] of brandNames) {
    if (only && browser !== only) continue;
    const brand = brands.find(item => typeof item?.brand === 'string' && pattern.test(item.brand));
    if (brand) return { browser, browserVersion: version(brand.version) };
  }
  return undefined;
}

/** Refine the same snapshot using optional local UA client hints. */
export async function refineLocalFacts(facts: LocalFacts, win?: Window): Promise<LocalFacts> {
  try {
    const nav = localWindow(win)?.navigator as LocalNavigator | undefined;
    const data = nav?.userAgentData;
    let hints: ClientHints | undefined;
    try {
      hints = await data?.getHighEntropyValues?.(['fullVersionList', 'platformVersion']);
    } catch {
      // Low-entropy brands and the original UA remain available.
    }
    let brave = false;
    try {
      brave = (await nav?.brave?.isBrave?.()) === true;
    } catch {
      // Absence or failure does not establish the browser is not Brave.
    }
    const generic = !facts.browser || facts.browser === 'Chrome' || facts.browser === 'Chromium';
    const low = hintedBrowser(hints?.brands ?? data?.brands);
    const full = hintedBrowser(hints?.fullVersionList);
    const candidate = full ?? low;
    const browser = brave ? 'Brave' : generic && candidate ? candidate.browser : facts.browser;
    const exact = hintedBrowser(hints?.fullVersionList, browser);
    const basic = hintedBrowser(hints?.brands ?? data?.brands, browser);
    const browserVersion =
      browser === facts.browser
        ? (exact?.browserVersion ?? facts.browserVersion ?? basic?.browserVersion)
        : (exact?.browserVersion ?? basic?.browserVersion);
    let osVersion = facts.osVersion;
    const platform = text(hints?.platform ?? data?.platform);
    const platformVersion = version(hints?.platformVersion);
    if (platformVersion && facts.os === 'Windows' && platform === 'Windows') {
      // UA-CH reports the Windows platform contract version, not the marketing version.
      const major = Number(platformVersion.split('.')[0]);
      if (major >= 13) osVersion = '11';
      else if (major >= 1) osVersion = '10';
      else if (platformVersion === '0.1.0') osVersion = '7';
      else if (platformVersion === '0.2.0') osVersion = '8';
      else if (platformVersion === '0.3.0') osVersion = '8.1';
    } else if (
      platformVersion &&
      platformVersion !== '0.0.0' &&
      ((facts.os === 'macOS' && platform === 'macOS') ||
        (facts.os === 'Android' && platform === 'Android') ||
        (facts.os === 'ChromeOS' && platform === 'Chrome OS') ||
        (facts.os === 'iOS' && platform === 'iOS') ||
        (facts.os === 'iPadOS' && platform === 'iOS'))
    ) {
      osVersion = platformVersion;
    }
    if (browser === facts.browser && browserVersion === facts.browserVersion && osVersion === facts.osVersion)
      return facts;
    return { ...facts, browser, browserVersion, osVersion };
  } catch {
    return facts;
  }
}

export type MatchStatus = 'match' | 'differs' | 'unknown';
export interface Match {
  id: 'timezone' | 'language';
  label: string;
  status: MatchStatus;
  detail: string;
}

/** Offset of a named zone at one moment. Undefined when the zone is unknown. */
export function zoneOffsetMinutes(zone: string, readAt: number): number | undefined {
  return attempt(() => {
    const part = new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'longOffset' })
      .formatToParts(new Date(readAt))
      .find(item => item.type === 'timeZoneName')?.value;
    if (part === 'GMT' || part === 'UTC') return 0;
    const match = part?.match(/^(?:GMT|UTC)([+-])(\d{2}):(\d{2})$/);
    if (!match) return undefined;
    return (match[1] === '-' ? -1 : 1) * (Number(match[2]) * 60 + Number(match[3]));
  });
}

function languageRegion(tag: string): string | undefined {
  return attempt(() => {
    const region =
      typeof Intl.Locale === 'function'
        ? new Intl.Locale(tag).region
        : tag.match(/^[a-z]{2,3}(?:-[a-z]{4})?-([a-z]{2})(?:-|$)/i)?.[1];
    return region && /^[a-z]{2}$/i.test(region) ? region.toUpperCase() : undefined;
  });
}

export function compareWithNetwork(facts: LocalFacts, network?: { timezone?: string; country?: string }): Match[] {
  const timezone: Match = { id: 'timezone', label: 'Time zone match', status: 'unknown', detail: 'Not provided' };
  const remoteOffset = network?.timezone ? zoneOffsetMinutes(network.timezone, facts.readAt) : undefined;
  if (remoteOffset !== undefined && Number.isFinite(facts.utcOffsetMinutes)) {
    timezone.status = remoteOffset === facts.utcOffsetMinutes ? 'match' : 'differs';
    timezone.detail = `Browser ${formatOffset(facts.utcOffsetMinutes)}; IP estimate ${formatOffset(remoteOffset)}.`;
  }
  const language: Match = { id: 'language', label: 'Language and region', status: 'unknown', detail: 'Not provided' };
  const country = network?.country?.trim().toUpperCase();
  const regions = [...new Set(facts.languages.map(languageRegion).filter((region): region is string => !!region))];
  if (country && /^[A-Z]{2}$/.test(country) && !['XX', 'ZZ'].includes(country) && regions.length) {
    language.status = regions.includes(country) ? 'match' : 'differs';
    language.detail = `Browser language regions: ${regions.join(', ')}; IP estimate: ${country}.`;
  }
  return [timezone, language];
}

export function countryName(code?: string): string | undefined {
  const country = text(code)?.toUpperCase();
  if (!country || !/^[A-Z]{2}$/.test(country) || ['XX', 'ZZ'].includes(country)) return undefined;
  return attempt(() => new Intl.DisplayNames(['en'], { type: 'region', fallback: 'none' }).of(country));
}

export function languageName(tag?: string): string | undefined {
  const language = text(tag);
  if (!language) return undefined;
  return (
    attempt(() => new Intl.DisplayNames(['en'], { type: 'language', languageDisplay: 'standard' }).of(language)) ??
    language
  );
}

export function formatOffset(minutes: number): string {
  if (!Number.isFinite(minutes) || !Number.isInteger(minutes)) return 'Not provided';
  const absolute = Math.abs(minutes);
  const hours = Math.floor(absolute / 60);
  const remainder = absolute % 60;
  return `UTC${minutes < 0 ? '-' : '+'}${hours}${remainder ? `:${String(remainder).padStart(2, '0')}` : ''}`;
}
