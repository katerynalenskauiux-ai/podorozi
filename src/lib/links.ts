import * as WebBrowser from 'expo-web-browser';
import { Linking } from 'react-native';

import type { Lang } from './i18n';
import { LEGAL_URL, SUPPORT_EMAIL } from './supabase';

export function openRules(lang: Lang) {
  return WebBrowser.openBrowserAsync(`${LEGAL_URL}/${lang === 'uk' ? 'terms' : 'terms-en'}.html`);
}

export function openPrivacy(lang: Lang) {
  return WebBrowser.openBrowserAsync(`${LEGAL_URL}/${lang === 'uk' ? 'privacy' : 'privacy-en'}.html`);
}

export function writeSupport(userId?: string | null) {
  const subject = encodeURIComponent('poDorozi: підтримка');
  const body = encodeURIComponent(userId ? `\n\n—\nID: ${userId}` : '');
  return Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=${subject}&body=${body}`);
}

export function callPolice() {
  return Linking.openURL('tel:102');
}
