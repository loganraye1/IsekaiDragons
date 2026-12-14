// Player analytics: web stand-in. The real one is analytics.native.ts (PostHog).
export type Props = Record<string, string | number | boolean | null>;
export function initAnalytics() {}
export function track(_event: string, _props?: Props) {}
export function setPlayerProps(_props: Props) {}
