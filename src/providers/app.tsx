import type { Session } from '@supabase/supabase-js';
import { getLocales } from 'expo-localization';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import { fetchPickupPoints, fetchProfiles, updatePrivate } from '@/lib/api';
import { errorText, type Key, type Lang, type Params, translate } from '@/lib/i18n';
import { registerForPush } from '@/lib/notifications';
import { isConfigured, supabase } from '@/lib/supabase';
import type { PickupPoint, PrivateProfile, Profile, TripDraft } from '@/lib/types';

type AppState = {
  ready: boolean;
  session: Session | null;
  userId: string | null;
  profile: Profile | null;
  priv: PrivateProfile | null;
  lang: Lang;
  t: (key: Key, params?: Params) => string;
  err: (e: unknown) => string;
  setLang: (lang: Lang) => Promise<void>;
  refreshProfile: () => Promise<void>;
  points: PickupPoint[];
  pointName: (id: string | null | undefined) => string;
  draft: TripDraft;
  setDraft: (patch: Partial<TripDraft>) => void;
  resetDraft: () => void;
  needsSetup: boolean;
};

// Мова за замовчуванням: українська, англійська для телефонів іноземців
const deviceCode = getLocales()[0]?.languageCode ?? 'uk';
const deviceLang: Lang = deviceCode === 'uk' || deviceCode === 'ru' ? 'uk' : 'en';

const emptyDraft: TripDraft = {
  pickupId: 'kyiv-pas',
  dest: null,
  party: 1,
  train: null,
  departInMin: 15,
  womenOnly: false,
};

const Ctx = createContext<AppState | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(!isConfigured);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [priv, setPriv] = useState<PrivateProfile | null>(null);
  const [langLocal, setLangLocal] = useState<Lang>(deviceLang);
  const [points, setPoints] = useState<PickupPoint[]>([]);
  const [draft, setDraftState] = useState<TripDraft>(emptyDraft);

  const userId = session?.user.id ?? null;
  const lang: Lang = priv?.lang ?? langLocal;

  const loadProfile = useCallback(async (uid: string) => {
    const res = await fetchProfiles(uid);
    setProfile(res.profile);
    setPriv(res.priv);
    if (res.priv) setDraftState((d) => ({ ...d, womenOnly: res.priv!.women_only && res.priv!.gender === 'f' }));
  }, []);

  useEffect(() => {
    if (!isConfigured) return;
    let alive = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!alive) return;
      setSession(data.session);
      if (data.session) await loadProfile(data.session.user.id).catch(() => undefined);
      setReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      if (s) loadProfile(s.user.id).catch(() => undefined);
      else {
        setProfile(null);
        setPriv(null);
      }
    });
    return () => {
      alive = false;
      sub.subscription.unsubscribe();
    };
  }, [loadProfile]);

  // Точки збору потрібні всім екранам
  useEffect(() => {
    if (!isConfigured || !session) return;
    fetchPickupPoints().then(setPoints).catch(() => undefined);
  }, [session]);

  // Push-токен: просимо дозвіл після того, як людина вже увійшла і заповнила профіль
  useEffect(() => {
    if (!userId || !priv?.accepted_terms_at || !priv.notify) return;
    registerForPush().then((token) => {
      if (token && token !== priv.push_token) updatePrivate(userId, { push_token: token }).catch(() => undefined);
    });
  }, [userId, priv?.accepted_terms_at, priv?.notify, priv?.push_token]);

  const t = useCallback((key: Key, params?: Params) => translate(lang, key, params), [lang]);
  const err = useCallback((e: unknown) => errorText(lang, e), [lang]);

  const setLang = useCallback(
    async (next: Lang) => {
      setLangLocal(next);
      if (userId) {
        setPriv((p) => (p ? { ...p, lang: next } : p));
        await updatePrivate(userId, { lang: next });
      }
    },
    [userId],
  );

  const refreshProfile = useCallback(async () => {
    if (userId) await loadProfile(userId);
  }, [userId, loadProfile]);

  const pointName = useCallback(
    (id: string | null | undefined) => {
      const p = points.find((x) => x.id === id);
      return p ? (lang === 'uk' ? p.name_uk : p.name_en) : '';
    },
    [points, lang],
  );

  const setDraft = useCallback((patch: Partial<TripDraft>) => setDraftState((d) => ({ ...d, ...patch })), []);
  const resetDraft = useCallback(
    () => setDraftState((d) => ({ ...emptyDraft, pickupId: d.pickupId, womenOnly: d.womenOnly })),
    [],
  );

  const needsSetup = !!session && (!profile?.name || !priv?.accepted_terms_at);

  const value = useMemo<AppState>(
    () => ({
      ready,
      session,
      userId,
      profile,
      priv,
      lang,
      t,
      err,
      setLang,
      refreshProfile,
      points,
      pointName,
      draft,
      setDraft,
      resetDraft,
      needsSetup,
    }),
    [ready, session, userId, profile, priv, lang, t, err, setLang, refreshProfile, points, pointName, draft, setDraft, resetDraft, needsSetup],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp outside AppProvider');
  return v;
}
