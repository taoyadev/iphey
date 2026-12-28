/** The homepage's own connection request. Bodyless, first-party, never cached. */
export const CONNECTION_REQUEST = {
  method: 'POST',
  cache: 'no-store',
  credentials: 'omit',
  redirect: 'error',
  referrerPolicy: 'no-referrer',
} as const satisfies RequestInit;
export const CONNECTION_TIMEOUT_MS = 8000;
export const CONNECTION_SOURCE = 'HTTP request at Cloudflare';

type EarlyWindow = { __ipheyConnection?: Promise<unknown> };
type Paint = { id: string; v4: string; v6: string };

// Runs in the page as plain text, so it may only use its arguments and browser globals.
function start(url: string, init: RequestInit, timeout: number, source: string, paint: Paint) {
  try {
    init.signal = AbortSignal.timeout(timeout);
    const reply = fetch(url, init).then(response => {
      if (!response.ok) throw new Error();
      return response.json();
    });
    (window as EarlyWindow).__ipheyConnection = reply;
    reply
      .then(({ ip }) => {
        const target = document.getElementById(paint.id);
        // Once the dashboard has taken over, this element is gone or no longer waiting.
        if (!target || ip.status !== 'observed' || ip.source !== source) return;
        const groups = /^[0-9a-f:.]{3,45}$/i.test(ip.value) ? ip.value.split(':') : [];
        if (!groups.length) return;
        target.className += ' ' + (groups.length > 1 ? paint.v6 : paint.v4);
        if (groups.length < 7) target.textContent = ip.value;
        else
          target.append(groups.slice(0, 4).join(':') + ':', document.createElement('wbr'), groups.slice(4).join(':'));
      })
      // The dashboard reports failures from the same promise.
      .catch(() => {});
  } catch {
    /* The dashboard sends the request itself. */
  }
}

/** Inline script for the static HTML: asks for the visitor's IP and shows it before the application code has loaded. */
export function earlyConnectionScript(url: string, paint: Paint): string {
  const args = [url, CONNECTION_REQUEST, CONNECTION_TIMEOUT_MS, CONNECTION_SOURCE, paint];
  return `(${start.toString()})(${args.map(value => JSON.stringify(value)).join(',')})`;
}

/** Hands over the request started by the HTML once. Later calls return undefined, so a refresh always asks again. */
export function takeEarlyConnection(source: EarlyWindow = window as EarlyWindow): Promise<unknown> | undefined {
  const pending = source.__ipheyConnection;
  delete source.__ipheyConnection;
  return pending;
}
