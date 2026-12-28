/** Shared by the dashboard and the inline script that shows the address before the application code runs. */
export const EARLY_ADDRESS_ID = 'early-ip';
const base = 'select-all font-semibold text-white [overflow-wrap:anywhere]';
export const IPV4_CLASS = `${base} max-w-full text-[clamp(2.1rem,11vw,4.25rem)] leading-tight tabular-nums tracking-[-0.03em]`;
export const IPV6_CLASS = `${base} font-mono max-w-[min(23ch,100%)] text-[clamp(1.15rem,5.9vw,2.2rem)] leading-[1.2] tracking-tight`;
