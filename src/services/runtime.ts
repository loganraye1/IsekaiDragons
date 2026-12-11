// Where the app is running. Native-only services (purchases, ads, crash
// reports) switch themselves off in Expo Go and on the web, so both keep working.
import Constants, { ExecutionEnvironment } from "expo-constants";
import { Platform } from "react-native";

/** True in Expo Go, which can't load our own native modules. */
export const inExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

/** True in our own build (the development build, TestFlight or the store). */
export const inOwnBuild = Platform.OS !== "web" && !inExpoGo;
