import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, FlatList, KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Bubble } from '@/components/Chat';
import { Backdrop } from '@/components/layout';
import { ReportSheet } from '@/components/RoomSheets';
import { Glass, IconButton, Muted, T } from '@/components/ui';
import { blockUser, markRead, sendMessage } from '@/lib/api';
import { useTrip } from '@/lib/hooks';
import { formatTime } from '@/lib/i18n';
import { chatOpen, peopleCount, pointTitle } from '@/lib/trip-utils';
import type { Message } from '@/lib/types';
import { useApp } from '@/providers/app';
import { colors, fonts, inset } from '@/theme';

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, lang, userId, points, err } = useApp();
  const ins = useSafeAreaInsets();
  const { trip, members, messages } = useTrip(id);
  const [text, setText] = useState('');
  const [report, setReport] = useState<Message | null>(null);
  const list = useRef<FlatList<Message>>(null);

  useEffect(() => {
    if (messages.length) markRead(id).catch(() => undefined);
  }, [messages.length, id]);

  const me = members.find((m) => m.user_id === userId);
  const canWrite = !!trip && chatOpen(trip) && (me?.state === 'joined' || me?.state === 'arrived');
  const point = points.find((p) => p.id === trip?.pickup_id);

  async function send(body: string) {
    const v = body.trim();
    if (!v || !userId || !trip) return;
    setText('');
    try {
      await sendMessage(trip.id, userId, v);
    } catch (e) {
      setText(v);
      Alert.alert(err(e));
    }
  }

  function onLongPress(msg: Message) {
    const author = members.find((m) => m.user_id === msg.user_id)?.profile?.name ?? '';
    Alert.alert(author, msg.body, [
      { text: t('reportMessage'), onPress: () => setReport(msg) },
      {
        text: t('blockUser'),
        style: 'destructive',
        onPress: () =>
          Alert.alert(t('blockUser'), t('blockConfirm', { name: author }), [
            { text: t('cancel'), style: 'cancel' },
            { text: t('blockUser'), style: 'destructive', onPress: () => msg.user_id && blockUser(msg.user_id).catch((e) => Alert.alert(err(e))) },
          ]),
      },
      { text: t('cancel'), style: 'cancel' },
    ]);
  }

  const quick = [t('quick1'), t('quick2'), t('quick3'), t('quick4')];

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Backdrop photo="podil" blur={14} dim="flat" />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={{ paddingTop: ins.top + 6, paddingHorizontal: inset }}>
          <Glass radius={30} intensity={40} tint={0.12}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 8, paddingRight: 16 }}>
              <IconButton icon="chevron-back" label={t('back')} onPress={() => router.back()} />
              <View style={{ flex: 1 }}>
                <T size={15} numberOfLines={1}>
                  {pointTitle(point, lang)} → {me?.dest_label ?? ''}
                </T>
                {trip ? (
                  <Muted size={12}>
                    {peopleCount(members)} · {t('depart')} {formatTime(trip.depart_at, lang)}
                  </Muted>
                ) : null}
              </View>
              <Pressable
                onPress={() => router.navigate({ pathname: '/trip/[id]', params: { id } })}
                style={{ backgroundColor: colors.yellowSoft, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12 }}
                accessibilityRole="button"
              >
                <T size={12} color={colors.yellow}>
                  {t('tabTrips')}
                </T>
              </Pressable>
            </View>
          </Glass>
        </View>

        <FlatList
          ref={list}
          data={messages}
          keyExtractor={(m) => String(m.id)}
          renderItem={({ item }) => <Bubble msg={item} members={members} onLongPress={onLongPress} />}
          contentContainerStyle={{ padding: inset, gap: 6 }}
          ListHeaderComponent={
            <Muted size={12} align="center" style={{ paddingVertical: 6 }}>
              {t('chatOpened')}
            </Muted>
          }
          onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}
          keyboardShouldPersistTaps="handled"
        />

        {canWrite ? (
          <View style={{ paddingHorizontal: inset, paddingBottom: Math.max(ins.bottom, 10), gap: 8 }}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }} keyboardShouldPersistTaps="handled">
              {quick.map((q) => (
                <Pressable key={q} onPress={() => send(q)} style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18, backgroundColor: colors.glass10 }} accessibilityRole="button">
                  <T size={13}>{q}</T>
                </Pressable>
              ))}
            </ScrollView>
            <Glass radius={32} intensity={40} tint={0.12}>
              <View style={{ flexDirection: 'row', gap: 8, padding: 8 }}>
                <TextInput
                  value={text}
                  onChangeText={setText}
                  placeholder={t('chatPlaceholder')}
                  placeholderTextColor={colors.muted}
                  keyboardAppearance="dark"
                  multiline
                  maxLength={1000}
                  style={{
                    flex: 1,
                    backgroundColor: 'rgba(255,255,255,0.08)',
                    borderWidth: 1,
                    borderColor: colors.stroke,
                    borderRadius: 24,
                    paddingHorizontal: 14,
                    paddingTop: 11,
                    paddingBottom: 11,
                    maxHeight: 120,
                    fontFamily: fonts.medium,
                    fontSize: 14,
                    color: colors.text,
                  }}
                />
                <Pressable
                  onPress={() => send(text)}
                  disabled={!text.trim()}
                  accessibilityRole="button"
                  accessibilityLabel="send"
                  style={{ width: 44, height: 44, alignSelf: 'flex-end', borderRadius: 22, backgroundColor: colors.yellow, opacity: text.trim() ? 1 : 0.5, alignItems: 'center', justifyContent: 'center' }}
                >
                  <Ionicons name="arrow-up" size={20} color={colors.onYellow} />
                </Pressable>
              </View>
            </Glass>
          </View>
        ) : (
          <Muted size={12} align="center" style={{ padding: 16, paddingBottom: ins.bottom + 16 }}>
            {t('chatClosed')}
          </Muted>
        )}
      </KeyboardAvoidingView>
      {report?.user_id ? (
        <ReportSheet visible={!!report} onClose={() => setReport(null)} targetId={report.user_id} tripId={id} messageId={report.id} />
      ) : null}
    </View>
  );
}
