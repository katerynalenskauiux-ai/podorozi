import type { ExpoConfig } from 'expo/config';

// Ідентифікатор застосунку в App Store. Якщо зміните його, змініть і в App Store Connect.
const BUNDLE_ID = process.env.APP_BUNDLE_ID ?? 'com.katerynalenska.podorozi';

const config: ExpoConfig = {
  name: 'poDorozi',
  slug: 'podorozi',
  scheme: 'podorozi',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  userInterfaceStyle: 'dark',
  backgroundColor: '#17181B',
  ios: {
    bundleIdentifier: BUNDLE_ID,
    buildNumber: '1',
    supportsTablet: false,
    usesAppleSignIn: true,
    config: { usesNonExemptEncryption: false },
    infoPlist: {
      CFBundleDevelopmentRegion: 'uk',
      CFBundleLocalizations: ['uk', 'en'],
      NSLocationWhenInUseUsageDescription:
        'poDorozi показує точки збору поруч із вами та відстань до укриття. Location is used to show pickup points and shelters near you.',
      NSPhotoLibraryUsageDescription:
        'Щоб додати фото профілю або скріншот замовлення таксі. To add a profile photo or a taxi order screenshot.',
      NSCameraUsageDescription: 'Щоб зробити фото профілю. To take a profile photo.',
    },
  },
  android: {
    package: BUNDLE_ID,
    adaptiveIcon: {
      foregroundImage: './assets/images/adaptive-icon.png',
      backgroundColor: '#1B1C1F',
    },
    permissions: ['ACCESS_COARSE_LOCATION', 'ACCESS_FINE_LOCATION'],
    config: {
      googleMaps: { apiKey: process.env.GOOGLE_MAPS_ANDROID_KEY ?? '' },
    },
  },
  web: { favicon: './assets/images/favicon.png' },
  plugins: [
    'expo-router',
    'expo-localization',
    'expo-apple-authentication',
    [
      'expo-splash-screen',
      {
        backgroundColor: '#17181B',
        image: './assets/images/splash-icon.png',
        imageWidth: 120,
      },
    ],
    [
      'expo-location',
      {
        locationWhenInUsePermission:
          'poDorozi показує точки збору поруч із вами та відстань до укриття.',
      },
    ],
    [
      'expo-image-picker',
      {
        photosPermission: 'Щоб додати фото профілю або скріншот замовлення таксі.',
        cameraPermission: 'Щоб зробити фото профілю.',
      },
    ],
    ['expo-notifications', { color: '#E6C04F' }],
  ],
  experiments: { typedRoutes: false },
  extra: {
    // Публічні ключі проєкту podorozi в Supabase (безпечні: доступ обмежують правила RLS).
    supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL ?? 'https://rypfejirabxozayqdhzl.supabase.co',
    supabaseAnonKey:
      process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? 'sb_publishable_bK1cFRKexz427lUpEtiXTg_r2FvKQGv',
    supportEmail: process.env.EXPO_PUBLIC_SUPPORT_EMAIL ?? 'kateryna.lenska.uiux@gmail.com',
    legalBaseUrl:
      process.env.EXPO_PUBLIC_LEGAL_URL ?? 'https://katerynalenskauiux-ai.github.io/podorozi',
    eas: { projectId: process.env.EAS_PROJECT_ID },
  },
};

export default config;
