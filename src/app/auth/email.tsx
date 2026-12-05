import { router } from 'expo-router';
import { useState } from 'react';

import { AuthShell } from '@/components/AuthShell';
import { Button, Input, T } from '@/components/ui';
import { isEmail } from '@/lib/phone';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/providers/app';
import { colors } from '@/theme';

export default function EmailScreen() {
  const { t, err } = useApp();
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function send() {
    const email = value.trim().toLowerCase();
    if (!isEmail(email)) return setError(t('emailInvalid'));
    setBusy(true);
    setError(null);
    const { error: e } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
    setBusy(false);
    if (e) return setError(err(e));
    router.push({ pathname: '/auth/code', params: { mode: 'email', target: email } });
  }

  return (
    <AuthShell title={t('emailTitle')} subtitle={t('emailSub')}>
      <Input
        label={t('emailLabel')}
        icon="mail-outline"
        value={value}
        onChangeText={(v) => {
          setValue(v);
          setError(null);
        }}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        textContentType="emailAddress"
        autoComplete="email"
        autoFocus
        returnKeyType="done"
        onSubmitEditing={send}
        accessibilityLabel={t('emailLabel')}
      />
      {error ? (
        <T size={13} color={colors.red} accessibilityRole="alert">
          {error}
        </T>
      ) : null}
      <Button title={t('sendCode')} onPress={send} loading={busy} />
    </AuthShell>
  );
}
