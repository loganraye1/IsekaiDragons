// idle-core entry: mounts the idle debug screen. The roguelite app (App.tsx)
// stays in the repo, unmounted, so nothing of it is lost.
import { registerRootComponent } from "expo";
import IdleScreen from "./src/screens/IdleScreen";
import { initAds } from "./src/services/ads";
import { initAnalytics } from "./src/services/analytics";
import { initCrashReports } from "./src/services/crash";
import { initPurchases } from "./src/services/purchases";

// Native services; each is a no-op on the web, in Expo Go, or until its key is set.
initCrashReports();
initAnalytics();
void initPurchases();
void initAds();

registerRootComponent(IdleScreen);
