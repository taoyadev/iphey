/** The homepage's own connection request. Bodyless, first-party, never cached. */
export const CONNECTION_REQUEST = {
  method: 'POST',
  cache: 'no-store',
  credentials: 'omit',
  redirect: 'error',
  referrerPolicy: 'no-referrer',
} as const satisfies RequestInit;
export const CONNECTION_TIMEOUT_MS = 8000;

type EarlyWindow = { __ipheyConnection?: Promise<unknown> };

/** Inline script for the static HTML: asks for the visitor's IP before the application code has loaded. */
export function earlyConnectionScript(url: string): string {
  const init = JSON.stringify(CONNECTION_REQUEST);
  // A failed request is reported by the component that takes the promise, not as an unhandled rejection.
  return (
    `try{var i=${init};i.signal=AbortSignal.timeout(${CONNECTION_TIMEOUT_MS});` +
    `var p=fetch(${JSON.stringify(url)},i).then(function(r){if(!r.ok)throw new Error();return r.json()});` +
    `p.catch(function(){});window.__ipheyConnection=p}catch(e){}`
  );
}

/** Hands over the request started by the HTML once. Later calls return undefined, so a refresh always asks again. */
export function takeEarlyConnection(source: EarlyWindow = window as EarlyWindow): Promise<unknown> | undefined {
  const pending = source.__ipheyConnection;
  delete source.__ipheyConnection;
  return pending;
}
