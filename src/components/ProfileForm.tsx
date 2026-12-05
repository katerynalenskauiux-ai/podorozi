import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { pickImage } from '@/lib/api';
import type { Gender } from '@/lib/types';
import { useApp } from '@/providers/app';
import { colors, initials } from '@/theme';

import { Chips, Input, Muted, T } from './ui';

export type ProfileValues = { name: string; gender: Gender | null; photoUri: string | null };

export function useProfileForm() {
  const { profile, priv } = useApp();
  return useState<ProfileValues>({
    name: profile?.name ?? '',
    gender: priv?.gender ?? null,
    photoUri: profile?.avatar_url ?? null,
  });
}

export function ProfileForm({ value, onChange }: { value: ProfileValues; onChange: (v: ProfileValues) => void }) {
  const { t } = useApp();
  return (
    <View style={{ gap: 8 }}>
      <View style={{ alignItems: 'center', paddingBottom: 4 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={value.photoUri ? t('changePhoto') : t('addPhoto')}
          onPress={async () => {
            const uri = await pickImage(true);
            if (uri) onChange({ ...value, photoUri: uri });
          }}
        >
          <View style={{ width: 84, height: 84, borderRadius: 42, backgroundColor: colors.yellow, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
            {value.photoUri ? (
              <Image source={{ uri: value.photoUri }} style={{ width: 84, height: 84 }} contentFit="cover" />
            ) : (
              <T size={30} weight="bold" color={colors.onYellow}>
                {value.name.trim() ? initials(value.name) : '?'}
              </T>
            )}
          </View>
          <View
            style={{
              position: 'absolute',
              right: -2,
              bottom: -2,
              width: 30,
              height: 30,
              borderRadius: 15,
              backgroundColor: colors.text,
              borderWidth: 3,
              borderColor: '#2A2B2F',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name="camera-outline" size={15} color={colors.onYellow} />
          </View>
        </Pressable>
        <Muted size={12} align="center" style={{ marginTop: 8 }}>
          {t('photoHint')}
        </Muted>
      </View>
      <Input
        label={t('nameLabel')}
        placeholder={t('namePlaceholder')}
        value={value.name}
        maxLength={24}
        onChangeText={(name) => onChange({ ...value, name })}
        textContentType="givenName"
        autoComplete="name-given"
        accessibilityLabel={t('nameLabel')}
      />
      <View style={{ backgroundColor: colors.glass07, borderRadius: 30, padding: 16, gap: 8 }}>
        <Muted size={12}>{t('genderLabel')}</Muted>
        <Chips<Gender>
          value={value.gender}
          onChange={(gender) => onChange({ ...value, gender })}
          options={[
            { value: 'f', label: t('genderF') },
            { value: 'm', label: t('genderM') },
            { value: 'x', label: t('genderX') },
          ]}
        />
      </View>
    </View>
  );
}
