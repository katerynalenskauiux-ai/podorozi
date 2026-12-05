import { router } from 'expo-router';
import { useState } from 'react';

import { AuthShell } from '@/components/AuthShell';
import { Button, Input, T } from '@/components/ui';
import { normalizeUaPhone } from '@/lib/phone';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/providers/app';
import { colors } from '@/theme';

export default function PhoneScreen() {
  const { t, err } = useApp();
  const [value, setValue] = useState('+380 ');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function send() {
    const phone = normalizeUaPhone(value);
    if (!phone) return setError(t('phoneInvalid'));
    setBusy(true);
    setError(null);
    const { error: e } = await supabase.auth.signInWithOtp({ phone });
    setBusy(false);
    if (e) return setError(err(e));
    router.push({ pathname: '/auth/code', params: { mode: 'sms', target: phone } });
  }

  return (
    <AuthShell title={t('phoneTitle')} subtitle={t('phoneSub')}>
      <Input
        label={t('phoneLabel')}
        icon="call-outline"
        value={value}
        onChangeText={(v) => {
          setValue(v);
          setError(null);
        }}
        keyboardType="phone-pad"
        textContentType="telephoneNumber"
        autoComplete="tel"
        autoFocus
        returnKeyType="done"
        onSubmitEditing={send}
        accessibilityLabel={t('phoneLabel')}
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
