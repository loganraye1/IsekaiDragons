// idle-core entry: mounts the idle debug screen. The roguelite app (App.tsx)
// stays in the repo, unmounted, so nothing of it is lost.
import { registerRootComponent } from "expo";
import { createElement } from "react";
import { CrashGuard, installErrorCatcher } from "./src/screens/CrashGuard";
import IdleScreen from "./src/screens/IdleScreen";
import { initAds } from "./src/services/ads";
import { initAnalytics } from "./src/services/analytics";
import { initCrashReports } from "./src/services/crash";
import { initPurchases } from "./src/services/purchases";

// Native services; each is a no-op on the web, in Expo Go, or until its key is set.
initCrashReports();
installErrorCatcher();
initAnalytics();
void initPurchases();
void initAds();

// A code error shows its message instead of closing the game (src/screens/CrashGuard.tsx).
registerRootComponent(function Root() {
  return createElement(CrashGuard, null, createElement(IdleScreen));
});
