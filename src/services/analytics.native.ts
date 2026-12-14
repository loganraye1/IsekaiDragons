// Player analytics through PostHog, to read the soft launch: Day-1 / Day-7
// return (from "Application Opened"), how far players get (evolves, chapters,
// guardians), and what they buy or watch. Off until EXPO_PUBLIC_POSTHOG_KEY is
// set, in development, in Expo Go and on the web. Anonymous: a random id per
// install, no sign-in id, no IP location, no session recording.
import PostHog from "posthog-react-native";
import { inOwnBuild } from "./runtime";

export type Props = Record<string, string | number | boolean | null>;

let ph: PostHog | null = null;

export function initAnalytics() {
  const key = process.env.EXPO_PUBLIC_POSTHOG_KEY;
  if (ph || !key || !inOwnBuild || __DEV__) return;
  ph = new PostHog(key, {
    host: process.env.EXPO_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com",
    captureAppLifecycleEvents: true,
    disableGeoip: true,
    personProfiles: "identified_only",
    enableSessionReplay: false
  });
}

export function track(event: string, props?: Props) {
  ph?.capture(event, props);
}

/** Sent with every later event (the dragon's form and depth), so any event can be split by progress. */
export function setPlayerProps(props: Props) {
  ph?.register(props);
}
