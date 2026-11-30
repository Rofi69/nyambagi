# Welcome to your Expo app 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app

   ```bash
   npx expo start
   ```

## Architecture and session security

- Shared authentication state lives in the typed Zustand store at `src/stores/auth-store.ts`.
- Session credentials and recipient NIK are persisted with `expo-secure-store` through the native-only `src/services/secure-storage.ts` wrapper and `src/stores/auth-store.ts`; web usage is rejected instead of falling back to unencrypted storage.
- The store exposes hydration status and errors, and its async save/clear actions propagate storage failures.
- Inventory listings use Zustand `persist` with AsyncStorage, so local inventory remains available offline; sensitive credentials and NIK are excluded from this unencrypted cache.
- Shared domain contracts are exported from `src/types/index.ts`: `FoodItem` and `Coordinates` are the baseline shape for food listings and map integration. `expiresAt` is an ISO-8601 timestamp; `location` contains decimal-degree latitude and longitude.
- The home inventory screen uses `src/constants/mock-food-items.ts` demo entries. Search and category filters are local; after location permission is granted on the map screen, distances are calculated with Haversine and listings are sorted nearest-first.
- The map screen starts foreground location tracking only while focused. It shares the latest coordinates with the inventory and stores a manually requested location snapshot in SecureStore; distribution-point cache data is stored in the app's document directory. Web uses demo distances because native GPS tracking and `react-native-maps` are unavailable there.

## Validation and Android builds

The GitHub Actions workflow runs lint and TypeScript checks for pushes and pull requests:

```bash
npx expo lint
npx tsc --noEmit
```

EAS Build profiles are defined in `eas.json`. After linking the project to an Expo account, create an installable preview APK with:

```bash
npx eas-cli@latest build --platform android --profile preview
```

The `production` profile creates an Android App Bundle for store distribution.

Expo Go can preview the map without a project API key. For standalone Android builds, set `GOOGLE_MAPS_API_KEY` in the build environment to enable the `react-native-maps` Google Maps config plugin. Restrict that key to the app's Android package and signing certificate.

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **app-example** directory and create a blank **app** directory where you can start developing.

### Other setup steps

- To set up ESLint for linting, run `npx expo lint`, or follow our guide on ["Using ESLint and Prettier"](https://docs.expo.dev/guides/using-eslint/)
- If you'd like to set up unit testing, follow our guide on ["Unit Testing with Jest"](https://docs.expo.dev/develop/unit-testing/)
- Learn more about the TypeScript setup in this template in our guide on ["Using TypeScript"](https://docs.expo.dev/guides/typescript/)

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.
