// Extends app.json. The web build for GitHub Pages is served from a sub-path
// (https://<user>.github.io/IsekaiDragons/), so its asset URLs need that prefix.
// Set EXPO_BASE_URL only for that build (the deploy workflow does); local dev,
// Expo Go and EAS builds leave it unset and are served from "/".
module.exports = ({ config }) => ({
  ...config,
  experiments: {
    ...config.experiments,
    ...(process.env.EXPO_BASE_URL ? { baseUrl: process.env.EXPO_BASE_URL } : {})
  }
});
