import * as AppleAuthentication from 'expo-apple-authentication';
import Constants from 'expo-constants';
import * as Crypto from 'expo-crypto';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Platform, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Backdrop, Logo } from '@/components/layout';
import { Button, Glass, Muted, T } from '@/components/ui';
import { updateProfile } from '@/lib/api';
import { openPrivacy, openRules } from '@/lib/links';
import { PHONE_AUTH, supabase } from '@/lib/supabase';
import { useApp } from '@/providers/app';
import { colors, inset, radius } from '@/theme';

export default function Welcome() {
  const { t, lang } = useApp();
  const ins = useSafeAreaInsets();
  const [appleOk, setAppleOk] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // В Expo Go вхід через Apple не працює (інший ідентифікатор застосунку)
    if (Platform.OS === 'ios' && Constants.executionEnvironment !== 'storeClient') AppleAuthentication.isAvailableAsync().then(setAppleOk).catch(() => setAppleOk(false));
  }, []);

  async function signInWithApple() {
    try {
      setBusy(true);
      const rawNonce = Crypto.randomUUID();
      const hashed = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, rawNonce);
      const cred = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
        nonce: hashed,
      });
      if (!cred.identityToken) throw new Error('no token');
      const { data, error } = await supabase.auth.signInWithIdToken({
        provider: 'apple',
        token: cred.identityToken,
        nonce: rawNonce,
      });
      if (error) throw error;
      // Apple віддає ім'я лише під час першого входу
      const given = cred.fullName?.givenName?.trim();
      if (given && data.user) await updateProfile(data.user.id, { name: given.slice(0, 24) }).catch(() => undefined);
      router.replace('/');
    } catch (e: unknown) {
      const code = (e as { code?: string })?.code;
      if (code !== 'ERR_REQUEST_CANCELED') Alert.alert(t('appleFailed'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Backdrop photo="bridge" />
      <View style={{ position: 'absolute', top: ins.top + 14, left: 24, right: 24, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Logo />
        <Glass radius={16} intensity={20} tint={0.05} stroke>
          <T size={11} style={{ paddingHorizontal: 12, paddingVertical: 6 }}>
            {t('photoCredit')}
          </T>
        </Glass>
      </View>

      <View style={{ flex: 1, justifyContent: 'flex-end', paddingBottom: Math.max(ins.bottom, inset) }}>
        <View style={{ paddingHorizontal: 24, marginBottom: 24 }}>
          <T size={34} weight="bold" lh={36} style={{ letterSpacing: -0.8 }}>
            {t('welcomeTitle')}
          </T>
          <T size={16} weight="regular" color={colors.textSoft} lh={23} style={{ marginTop: 12 }}>
            {t('welcomeText')}
          </T>
        </View>

        <Glass radius={radius.sheet} intensity={30} tint={0.1} stroke style={{ marginHorizontal: inset }}>
          <View style={{ padding: 16, gap: 8 }}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {[
                [t('welcomeStat1'), t('welcomeStat1Sub')],
                [t('welcomeStat2'), t('welcomeStat2Sub')],
              ].map(([big, small]) => (
                <View key={big} style={{ flex: 1, backgroundColor: colors.glass07, borderRadius: 28, paddingVertical: 12, paddingHorizontal: 20 }}>
                  <T size={20} weight="bold">
                    {big}
                  </T>
                  <Muted size={12}>{small}</Muted>
                </View>
              ))}
            </View>
            {PHONE_AUTH ? <Button title={t('continuePhone')} onPress={() => router.push('/auth/phone')} style={{ marginTop: 2 }} /> : null}
            {appleOk ? (
              <AppleAuthentication.AppleAuthenticationButton
                buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
                buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.WHITE}
                cornerRadius={27}
                style={{ height: 54, width: '100%', opacity: busy ? 0.5 : 1 }}
                onPress={busy ? () => undefined : signInWithApple}
              />
            ) : null}
            <Button variant={PHONE_AUTH ? 'glass' : 'yellow'} title={t('continueEmail')} onPress={() => router.push('/auth/email')} />
            <Muted size={12} align="center" lh={17} style={{ paddingTop: 4 }}>
              {t('privacyLine')}
            </Muted>
            <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 16 }}>
              <Pressable onPress={() => openRules(lang)} hitSlop={8} accessibilityRole="link">
                <T size={12} color={colors.yellow}>
                  {t('rules')}
                </T>
              </Pressable>
              <Pressable onPress={() => openPrivacy(lang)} hitSlop={8} accessibilityRole="link">
                <T size={12} color={colors.yellow}>
                  {t('privacy')}
                </T>
              </Pressable>
            </View>
          </View>
        </Glass>
      </View>
    </View>
  );
}
