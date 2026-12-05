import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';

import { ProfileForm, useProfileForm } from '@/components/ProfileForm';
import { Button, Muted, T } from '@/components/ui';
import { updatePrivate, updateProfile, uploadAvatar } from '@/lib/api';
import { prettyUaPhone } from '@/lib/phone';
import { useApp } from '@/providers/app';
import { colors, inset } from '@/theme';

export default function ProfileEdit() {
  const { t, err, userId, session, priv, refreshProfile, setDraft } = useApp();
  const [form, setForm] = useProfileForm();
  const [busy, setBusy] = useState(false);
  const phone = session?.user.phone ? prettyUaPhone(`+${session.user.phone.replace(/^\+/, '')}`) : null;
  const email = session?.user.email;

  async function save() {
    if (!userId) return;
    try {
      setBusy(true);
      let avatar_url: string | undefined;
      if (form.photoUri && !form.photoUri.startsWith('http')) avatar_url = await uploadAvatar(userId, form.photoUri);
      await updateProfile(userId, { name: form.name.trim(), ...(avatar_url ? { avatar_url } : {}) });
      // Режим «Лише з жінками» вимикається, якщо стать змінено
      const womenOnly = form.gender === 'f' ? priv?.women_only ?? false : false;
      await updatePrivate(userId, { gender: form.gender, women_only: womenOnly });
      setDraft({ womenOnly });
      await refreshProfile();
      router.back();
    } catch (e) {
      Alert.alert(err(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.surface }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: inset, paddingTop: 18, gap: 10 }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 6 }}>
          <T size={18} weight="bold">
            {t('editProfile')}
          </T>
          <Pressable onPress={() => router.back()} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('close')}>
            <Ionicons name="close" size={24} color={colors.muted} />
          </Pressable>
        </View>
        <ProfileForm value={form} onChange={setForm} />
        {phone || email ? (
          <View style={{ backgroundColor: colors.glass07, borderRadius: 30, padding: 16, flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ flex: 1 }}>
              <Muted size={12}>{phone ? `${t('phoneLabel')} · ${t('safetyPhone').toLowerCase()}` : t('emailLabel')}</Muted>
              <T size={15}>{phone ?? email}</T>
            </View>
            {phone ? (
              <View style={{ backgroundColor: colors.glass10, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 }}>
                <T size={12} color={colors.muted}>
                  {t('phoneVerified')}
                </T>
              </View>
            ) : null}
          </View>
        ) : null}
        <Button title={t('save')} onPress={save} loading={busy} disabled={!form.name.trim()} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
