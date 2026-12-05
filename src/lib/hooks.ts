import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { fetchAirAlert, fetchMessages, fetchMyTrips, fetchTrip, type AlertState, type MyTrip } from './api';
import { supabase } from './supabase';
import type { Member, Message, Trip } from './types';

/** Поїздка з учасниками й чатом, оновлюється наживо через Supabase Realtime. */
export function useTrip(tripId: string | null | undefined) {
  const [trip, setTrip] = useState<Trip | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const uid = useRef(Math.random().toString(36).slice(2, 8)).current;

  const reload = useCallback(async () => {
    if (!tripId) return;
    try {
      const [{ trip: tr, members: ms }, msgs] = await Promise.all([fetchTrip(tripId), fetchMessages(tripId)]);
      setTrip(tr);
      setMembers(ms);
      setMessages(msgs);
      setError(null);
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  }, [tripId]);

  // Кілька змін поспіль (наприклад, join + перерахунок) збираємо в одне оновлення
  const reloadSoon = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(reload, 250);
  }, [reload]);

  useEffect(() => {
    if (!tripId) return;
    setLoading(true);
    reload();
    const channel = supabase
      .channel(`trip-${tripId}-${uid}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `trip_id=eq.${tripId}` }, (p) => {
        const msg = p.new as Message;
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
        if (msg.kind === 'system') reloadSoon();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'trips', filter: `id=eq.${tripId}` }, reloadSoon)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'trip_members', filter: `trip_id=eq.${tripId}` }, reloadSoon)
      .subscribe();
    return () => {
      if (timer.current) clearTimeout(timer.current);
      supabase.removeChannel(channel);
    };
  }, [tripId, reload, reloadSoon, uid]);

  return { trip, members, messages, loading, error, reload };
}

/** Список моїх поїздок; оновлюється щоразу, коли вкладка відкривається. */
export function useMyTrips(userId: string | null) {
  const [items, setItems] = useState<MyTrip[]>([]);
  const [loading, setLoading] = useState(true);
  const uid = useRef(Math.random().toString(36).slice(2, 8)).current;

  const reload = useCallback(async () => {
    if (!userId) return;
    try {
      setItems(await fetchMyTrips(userId));
    } catch {
      // лишаємо попередні дані
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  useEffect(() => {
    if (!userId) return;
    const channel = supabase
      .channel(`my-trips-${userId}-${uid}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, () => reload())
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, reload, uid]);

  return { items, loading, reload };
}

/** Стан повітряної тривоги в Києві, перевіряємо раз на хвилину. */
export function useAirAlert() {
  const [state, setState] = useState<AlertState>({ known: false });
  useEffect(() => {
    let alive = true;
    const tick = () => fetchAirAlert().then((s) => alive && setState(s));
    tick();
    const id = setInterval(tick, 60_000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);
  return state;
}

/** Секундомір для повторної відправки коду. */
export function useCountdown(seconds: number) {
  const [left, setLeft] = useState(seconds);
  useEffect(() => {
    if (left <= 0) return;
    const id = setTimeout(() => setLeft((l) => l - 1), 1000);
    return () => clearTimeout(id);
  }, [left]);
  return { left, restart: () => setLeft(seconds) };
}
