import { router } from 'expo-router';
import { useState } from 'react';

import { AuthShell } from '@/components/AuthShell';
import { Button, Input, T } from '@/components/ui';
import { isEmail } from '@/lib/phone';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/providers/app';
import { colors } from '@/theme';

/**
 * Вхід через пошту й пароль. Якщо акаунта ще немає, він створюється тут же.
 * Працює без налаштованої пошти (SMTP): листи не потрібні.
 */
export default function EmailScreen() {
  const { t, err } = useApp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    const e = email.trim().toLowerCase();
    if (!isEmail(e)) return setError(t('emailInvalid'));
    if (password.length < 8) return setError(t('passwordShort'));
    setBusy(true);
    setError(null);
    const signIn = await supabase.auth.signInWithPassword({ email: e, password });
    if (!signIn.error) {
      setBusy(false);
      return router.replace('/');
    }
    if (/invalid login credentials/i.test(signIn.error.message)) {
      const signUp = await supabase.auth.signUp({ email: e, password });
      setBusy(false);
      if (signUp.error) {
        return setError(/already registered|already exists/i.test(signUp.error.message) ? t('passwordWrong') : err(signUp.error));
      }
      if (!signUp.data.session) return setError(t('emailConfirmNeeded'));
      return router.replace('/');
    }
    setBusy(false);
    setError(err(signIn.error));
  }

  return (
    <AuthShell title={t('emailTitle')} subtitle={t('emailPasswordSub')}>
      <Input
        label={t('emailLabel')}
        icon="mail-outline"
        value={email}
        onChangeText={(v) => {
          setEmail(v);
          setError(null);
        }}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        textContentType="username"
        autoComplete="email"
        autoFocus
        returnKeyType="next"
        accessibilityLabel={t('emailLabel')}
      />
      <Input
        label={t('passwordLabel')}
        icon="lock-closed-outline"
        value={password}
        onChangeText={(v) => {
          setPassword(v);
          setError(null);
        }}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        textContentType="password"
        autoComplete="password"
        returnKeyType="done"
        onSubmitEditing={submit}
        accessibilityLabel={t('passwordLabel')}
      />
      {error ? (
        <T size={13} color={colors.red} accessibilityRole="alert">
          {error}
        </T>
      ) : null}
      <Button title={t('continueBtn')} onPress={submit} loading={busy} />
    </AuthShell>
  );
}
