import { Pressable, View } from 'react-native';

import { formatTime } from '@/lib/i18n';
import { systemText } from '@/lib/trip-utils';
import type { Member, Message } from '@/lib/types';
import { useApp } from '@/providers/app';
import { colors } from '@/theme';

import { Avatar, T } from './ui';

export function SystemLine({ msg }: { msg: Message }) {
  const { t, lang } = useApp();
  return (
    <View style={{ alignSelf: 'center', marginVertical: 2, paddingHorizontal: 12, paddingVertical: 5, borderRadius: 14, backgroundColor: 'rgba(230,192,79,0.14)', maxWidth: '92%' }}>
      <T size={12} color={colors.yellow} align="center">
        {systemText(msg, lang, t)}
      </T>
    </View>
  );
}

export function Bubble({
  msg,
  members,
  compact,
  onLongPress,
}: {
  msg: Message;
  members: Member[];
  compact?: boolean;
  onLongPress?: (msg: Message) => void;
}) {
  const { userId, lang, t } = useApp();
  if (msg.kind === 'system') return <SystemLine msg={msg} />;
  const me = msg.user_id === userId;
  const author = members.find((m) => m.user_id === msg.user_id)?.profile;
  const name = author?.name || '—';
  const size = compact ? 26 : 30;
  return (
    <Pressable
      onLongPress={me || !onLongPress ? undefined : () => onLongPress(msg)}
      delayLongPress={350}
      accessibilityLabel={`${me ? t('you') : name}: ${msg.body}`}
      style={{ flexDirection: me ? 'row-reverse' : 'row', alignItems: 'flex-end', gap: 8 }}
    >
      {me ? null : <Avatar id={msg.user_id ?? 'x'} name={name} url={author?.avatar_url} size={size} ring={false} />}
      <View
        style={{
          maxWidth: compact ? 260 : 270,
          paddingHorizontal: compact ? 12 : 14,
          paddingVertical: compact ? 6 : 9,
          borderRadius: compact ? 16 : 20,
          borderBottomRightRadius: me ? 5 : compact ? 16 : 20,
          borderBottomLeftRadius: me ? (compact ? 16 : 20) : 5,
          backgroundColor: me ? colors.yellow : 'rgba(255,255,255,0.12)',
        }}
      >
        {me ? null : (
          <T size={compact ? 11 : 12} weight="bold" color={colors.muted}>
            {name}
          </T>
        )}
        <T size={14} lh={compact ? 19 : 20} color={me ? colors.onYellow : colors.text}>
          {msg.body}
        </T>
        {compact ? null : (
          <T size={10} color={me ? colors.onYellow : colors.text} align="right" style={{ opacity: 0.6, marginTop: 2 }}>
            {formatTime(msg.created_at, lang)}
          </T>
        )}
      </View>
    </Pressable>
  );
}
