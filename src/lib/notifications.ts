import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

/** Дозвіл на сповіщення і Expo push-токен. null — якщо не дали або це симулятор. */
export async function registerForPush(): Promise<string | null> {
  if (!Device.isDevice || Platform.OS === 'web') return null;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'poDorozi',
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
  const current = await Notifications.getPermissionsAsync();
  let granted = current.granted;
  if (!granted) granted = (await Notifications.requestPermissionsAsync()).granted;
  if (!granted) return null;
  const projectId =
    (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId ??
    Constants.easConfig?.projectId;
  try {
    const token = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
    return token.data;
  } catch {
    return null;
  }
}

/** Слухач натискань на сповіщення: повертає trip_id. */
export function onNotificationTap(cb: (tripId: string) => void) {
  const sub = Notifications.addNotificationResponseReceivedListener((res) => {
    const tripId = res.notification.request.content.data?.trip_id;
    if (typeof tripId === 'string') cb(tripId);
  });
  return () => sub.remove();
}
