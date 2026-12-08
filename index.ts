// idle-core entry: mounts the idle debug screen. The roguelite app (App.tsx)
// stays in the repo, unmounted, so nothing of it is lost.
import { registerRootComponent } from "expo";
import IdleScreen from "./src/screens/IdleScreen";

registerRootComponent(IdleScreen);
