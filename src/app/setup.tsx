import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { AuthShell } from '@/components/AuthShell';
import { ProfileForm, useProfileForm } from '@/components/ProfileForm';
import { Button, T } from '@/components/ui';
import { updatePrivate, updateProfile, uploadAvatar } from '@/lib/api';
import { openRules } from '@/lib/links';
import { useApp } from '@/providers/app';
import { colors } from '@/theme';

export default function Setup() {
  const { t, err, userId, lang, refreshProfile } = useApp();
  const [form, setForm] = useProfileForm();
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);

  async function save() {
    if (!userId) return;
    try {
      setBusy(true);
      let avatar_url: string | undefined;
      if (form.photoUri && !form.photoUri.startsWith('http')) avatar_url = await uploadAvatar(userId, form.photoUri);
      await updateProfile(userId, { name: form.name.trim(), ...(avatar_url ? { avatar_url } : {}) });
      await updatePrivate(userId, { gender: form.gender, lang, accepted_terms_at: new Date().toISOString() });
      await refreshProfile();
      router.replace('/home');
    } catch (e) {
      Alert.alert(err(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell title={t('setupTitle')} subtitle={t('setupSub')} showBack={false}>
      <ProfileForm value={form} onChange={setForm} />
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: agreed }}
        onPress={() => setAgreed((a) => !a)}
        style={{ flexDirection: 'row', gap: 12, alignItems: 'center', paddingHorizontal: 4, paddingVertical: 4 }}
      >
        <View
          style={{
            width: 26,
            height: 26,
            borderRadius: 8,
            backgroundColor: agreed ? colors.yellow : colors.glass10,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {agreed ? <Ionicons name="checkmark" size={18} color={colors.onYellow} /> : null}
        </View>
        <T size={13} style={{ flex: 1 }} lh={18}>
          {t('termsAccept')}
        </T>
      </Pressable>
      <Pressable onPress={() => openRules(lang)} accessibilityRole="link" style={{ paddingHorizontal: 42 }}>
        <T size={13} color={colors.yellow}>
          {t('termsRead')}
        </T>
      </Pressable>
      <Button title={t('start')} onPress={save} loading={busy} disabled={!form.name.trim() || !agreed} />
    </AuthShell>
  );
}
