import { router } from 'expo-router';
import { View } from 'react-native';

import { EmptyState, Screen } from '@/components/layout';
import { TripRoom } from '@/components/TripRoom';
import { Button, Loading } from '@/components/ui';
import { useMyTrips } from '@/lib/hooks';
import { ACTIVE_STATUSES } from '@/lib/types';
import { useApp } from '@/providers/app';

/** Вкладка «Поїздки»: активна кімната або порожній стан. */
export default function Trips() {
  const { t, userId } = useApp();
  const { items, loading } = useMyTrips(userId);
  const active = items.find((i) => ACTIVE_STATUSES.includes(i.trip.status) && (i.me.state === 'joined' || i.me.state === 'arrived'));

  if (loading && items.length === 0) return <Loading />;
  if (active) return <TripRoom key={active.trip.id} tripId={active.trip.id} />;
  return (
    <Screen title={t('tabTrips')}>
      <EmptyState icon="git-pull-request-outline" title={t('noActiveTrip')} text={t('noActiveTripSub')}>
        <View style={{ alignSelf: 'stretch', marginTop: 6 }}>
          <Button title={t('newTrip')} onPress={() => router.navigate('/home')} />
        </View>
      </EmptyState>
    </Screen>
  );
}
