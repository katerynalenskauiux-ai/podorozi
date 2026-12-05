import { Ionicons } from '@expo/vector-icons';
import * as Application from 'expo-application';
import { router } from 'expo-router';
import { Alert, Pressable, Share, View } from 'react-native';

import { Card, Screen } from '@/components/layout';
import { Avatar, Chips, Divider, IconCircle, type IconName, Muted, Overline, SwitchRow, T, Tag } from '@/components/ui';
import { deleteAccount, updatePrivate } from '@/lib/api';
import { formatMoney, plural } from '@/lib/i18n';
import { openPrivacy, openRules, writeSupport } from '@/lib/links';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/providers/app';
import { colors } from '@/theme';

function LinkRow({ icon, title, subtitle, onPress, last, iconColor }: { icon: IconName; title: string; subtitle?: string; onPress: () => void; last?: boolean; iconColor?: string }) {
  return (
    <>
      <Pressable onPress={onPress} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 }}>
        <IconCircle icon={icon} color={iconColor ?? colors.text} />
        <View style={{ flex: 1 }}>
          <T size={15}>{title}</T>
          {subtitle ? <Muted size={12} lh={16}>{subtitle}</Muted> : null}
        </View>
        <Ionicons name="chevron-forward" size={16} color={colors.muted} />
      </Pressable>
      {last ? null : <Divider />}
    </>
  );
}

export default function Profile() {
  const { t, lang, setLang, profile, priv, userId, refreshProfile, setDraft, err } = useApp();
  if (!profile || !priv || !userId) return null;

  const rating = profile.rating_count > 0 ? (profile.rating_sum / profile.rating_count).toFixed(1).replace('.', lang === 'uk' ? ',' : '.') : null;
  const isF = priv.gender === 'f';

  async function toggleWomen(v: boolean) {
    await updatePrivate(userId!, { women_only: v }).catch((e) => Alert.alert(err(e)));
    setDraft({ womenOnly: v });
    refreshProfile();
  }

  async function toggleNotify(v: boolean) {
    await updatePrivate(userId!, { notify: v, ...(v ? {} : { push_token: null }) }).catch((e) => Alert.alert(err(e)));
    refreshProfile();
  }

  function confirmDelete() {
    Alert.alert(t('deleteAccount'), t('deleteConfirm'), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('delete'),
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteAccount();
            Alert.alert(t('deleted'));
            router.replace('/welcome');
          } catch (e) {
            Alert.alert(err(e));
          }
        },
      },
    ]);
  }

  return (
    <Screen photo="bridge">
      <Card>
        <View style={{ alignItems: 'center' }}>
          <Pressable
            onPress={() => router.push('/profile-edit')}
            accessibilityRole="button"
            accessibilityLabel={t('editProfile')}
            style={{ position: 'absolute', right: 0, top: 0, width: 40, height: 40, borderRadius: 20, backgroundColor: colors.glass10, alignItems: 'center', justifyContent: 'center' }}
          >
            <Ionicons name="pencil-outline" size={18} color={colors.text} />
          </Pressable>
          <Avatar id={profile.id} name={profile.name} url={profile.avatar_url} size={72} me ring={false} />
          <T size={20} weight="bold" style={{ marginTop: 10 }}>
            {profile.name}
          </T>
          <Muted size={13} style={{ marginTop: 4 }}>
            {rating ? t('ratingTrips', { rating, trips: plural(lang, 'trips', profile.trips_done) }) : `${t('noRating')} · ${plural(lang, 'trips', profile.trips_done)}`}
          </Muted>
        </View>
      </Card>

      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ flex: 1 }}>
            <Muted size={13}>{t('savedTotal')}</Muted>
            <T size={26} weight="bold" color={colors.yellow}>
              {formatMoney(priv.saved_total, lang)} ₴
            </T>
          </View>
          {priv.women_only && isF ? <Tag text={t('womenOnly')} /> : null}
        </View>
      </Card>

      <Card>
        <Overline style={{ paddingBottom: 4 }}>{t('whyTitle')}</Overline>
        <T size={14} weight="regular" lh={21}>
          {t('whyText')}
        </T>
      </Card>

      <Card pad={16}>
        <Overline style={{ paddingBottom: 4 }}>{t('safetyTitle')}</Overline>
        <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center', paddingVertical: 10 }}>
          <IconCircle icon="shield-checkmark-outline" color={colors.yellow} />
          <View style={{ flex: 1 }}>
            <T size={15}>{t('safetyShelter')}</T>
            <Muted size={12} lh={16}>{t('safetyShelterSub')}</Muted>
          </View>
        </View>
        <Divider />
        <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center', paddingVertical: 10 }}>
          <IconCircle icon="lock-closed-outline" />
          <View style={{ flex: 1 }}>
            <T size={15}>{t('safetyPhone')}</T>
            <Muted size={12} lh={16}>{t('safetyPhoneSub')}</Muted>
          </View>
        </View>
        <Divider />
        <SwitchRow
          icon="woman-outline"
          title={t('womenOnly')}
          subtitle={isF ? t('womenOnlySub') : t('womenOnlyNeedsF')}
          value={priv.women_only && isF}
          disabled={!isF}
          onChange={toggleWomen}
        />
        <Divider />
        <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center', paddingVertical: 10 }}>
          <IconCircle icon="star-outline" />
          <View style={{ flex: 1 }}>
            <T size={15}>{t('safetyRating')}</T>
            <Muted size={12} lh={16}>{t('safetyRatingSub')}</Muted>
          </View>
        </View>
      </Card>

      <Card pad={16}>
        <LinkRow icon="share-outline" iconColor={colors.yellow} title={t('invite')} subtitle={t('inviteSub')} onPress={() => Share.share({ message: t('inviteText') })} />
        <LinkRow icon="chatbubble-outline" title={t('writeSupport')} subtitle={t('writeSupportSub')} onPress={() => writeSupport(userId)} />
        <LinkRow icon="document-text-outline" title={t('rules')} onPress={() => openRules(lang)} />
        <LinkRow icon="lock-closed-outline" title={t('privacy')} onPress={() => openPrivacy(lang)} />
        <LinkRow icon="ban-outline" title={t('blockedUsers')} onPress={() => router.push('/blocked')} last />
      </Card>

      <Card pad={16}>
        <Overline style={{ paddingBottom: 8 }}>{t('settingsTitle')}</Overline>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6 }}>
          <IconCircle icon="language-outline" />
          <T size={15} style={{ flex: 1 }}>
            {t('language')}
          </T>
          <Chips<'uk' | 'en'>
            value={lang}
            onChange={(l) => setLang(l)}
            options={[
              { value: 'uk', label: 'Українська' },
              { value: 'en', label: 'English' },
            ]}
          />
        </View>
        <Divider />
        <SwitchRow icon="notifications-outline" title={t('notifications')} subtitle={t('notificationsSub')} value={priv.notify} onChange={toggleNotify} />
      </Card>

      <Card>
        <Overline style={{ paddingBottom: 4 }}>{t('aboutTitle')}</Overline>
        <T size={14} weight="regular" lh={21}>
          {t('aboutText')}
        </T>
        <Muted size={12} style={{ marginTop: 10 }}>
          {t('version', { v: Application.nativeApplicationVersion ?? '1.0.0' })}
        </Muted>
      </Card>

      <Card pad={16}>
        <LinkRow icon="log-out-outline" title={t('signOut')} onPress={() => supabase.auth.signOut().then(() => router.replace('/welcome'))} />
        <LinkRow icon="trash-outline" iconColor={colors.red} title={t('deleteAccount')} onPress={confirmDelete} last />
      </Card>
    </Screen>
  );
}
