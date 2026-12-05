import { useLocalSearchParams } from 'expo-router';

import { TripRoom } from '@/components/TripRoom';

export default function TripScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <TripRoom tripId={id} showBack />;
}
