import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { AuthShell } from '@/components/AuthShell';
import { Button, T } from '@/components/ui';
import { useCountdown } from '@/lib/hooks';
import { prettyUaPhone } from '@/lib/phone';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/providers/app';
import { colors, fonts } from '@/theme';

const LEN = 6;

export default function CodeScreen() {
  const { t, err } = useApp();
  const { mode, target } = useLocalSearchParams<{ mode: 'sms' | 'email'; target: string }>();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const input = useRef<TextInput>(null);
  const { left, restart } = useCountdown(45);

  async function verify(value = code) {
    if (value.length !== LEN) return;
    setBusy(true);
    setError(null);
    const { error: e } =
      mode === 'email'
        ? await supabase.auth.verifyOtp({ email: target, token: value, type: 'email' })
        : await supabase.auth.verifyOtp({ phone: target, token: value, type: 'sms' });
    setBusy(false);
    if (e) {
      setError(t('codeWrong'));
      setCode('');
      return;
    }
    router.replace('/');
  }

  async function resend() {
    const { error: e } =
      mode === 'email'
        ? await supabase.auth.signInWithOtp({ email: target })
        : await supabase.auth.signInWithOtp({ phone: target });
    if (e) setError(err(e));
    else restart();
  }

  return (
    <AuthShell
      title={mode === 'email' ? t('codeTitleEmail') : t('codeTitleSms')}
      subtitle={t('codeSentTo', { target: mode === 'email' ? target : prettyUaPhone(target ?? '') })}
    >
      <Pressable onPress={() => input.current?.focus()} accessibilityLabel={t('codeTitleSms')}>
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8 }}>
          {Array.from({ length: LEN }).map((_, i) => (
            <View
              key={i}
              style={{
                width: 46,
                height: 58,
                borderRadius: 20,
                backgroundColor: colors.glass07,
                borderWidth: 1,
                borderColor: i === code.length ? colors.yellow : 'transparent',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <T size={24} weight="bold">
                {code[i] ?? ''}
              </T>
            </View>
          ))}
        </View>
      </Pressable>
      <TextInput
        ref={input}
        value={code}
        onChangeText={(v) => {
          const clean = v.replace(/\D/g, '').slice(0, LEN);
          setCode(clean);
          setError(null);
          if (clean.length === LEN) verify(clean);
        }}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        autoFocus
        maxLength={LEN}
        style={{ position: 'absolute', opacity: 0, height: 1, width: 1, fontFamily: fonts.medium }}
        accessibilityLabel={t('codeTitleSms')}
      />
      {error ? (
        <T size={13} color={colors.red} align="center" accessibilityRole="alert">
          {error}
        </T>
      ) : null}
      <Button title={t('confirm')} onPress={() => verify()} loading={busy} disabled={code.length !== LEN} />
      {left > 0 ? (
        <T size={13} color={colors.muted} align="center">
          {t('resendIn', { s: left })}
        </T>
      ) : (
        <Button variant="ghost" title={t('resend')} onPress={resend} height={40} />
      )}
    </AuthShell>
  );
}
