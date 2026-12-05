import 'react-native-url-polyfill/auto';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import Constants from 'expo-constants';
import { AppState, Platform } from 'react-native';

type Extra = {
  supabaseUrl?: string;
  supabaseAnonKey?: string;
  supportEmail?: string;
  legalBaseUrl?: string;
};
const extra = (Constants.expoConfig?.extra ?? {}) as Extra;

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? extra.supabaseUrl ?? '';
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? extra.supabaseAnonKey ?? '';

export const isConfigured = url.startsWith('https://') && anonKey.length > 20;
// Вхід за номером потребує SMS-провайдера (Twilio тощо). Без нього: EXPO_PUBLIC_PHONE_AUTH=off
export const PHONE_AUTH = (process.env.EXPO_PUBLIC_PHONE_AUTH ?? 'on') !== 'off';
export const SUPPORT_EMAIL = process.env.EXPO_PUBLIC_SUPPORT_EMAIL ?? extra.supportEmail ?? '';
export const LEGAL_URL = (process.env.EXPO_PUBLIC_LEGAL_URL ?? extra.legalBaseUrl ?? '').replace(/\/$/, '');

export const supabase = createClient(
  isConfigured ? url : 'https://not-configured.supabase.co',
  isConfigured ? anonKey : 'not-configured-anon-key-placeholder',
  {
    auth: {
      storage: AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  },
);

// Оновлюємо токен лише поки застосунок відкритий
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}

export async function functionUrl(name: string): Promise<string> {
  return `${url}/functions/v1/${name}`;
}
