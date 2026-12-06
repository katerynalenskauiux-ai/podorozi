// Статус повітряної тривоги в Києві для банера на карті.
// Джерело: alerts.in.ua (потрібен безкоштовний токен: https://devs.alerts.in.ua).
// Токен зберігається як секрет: `supabase secrets set ALERTS_IN_UA_TOKEN=...`.
// Без токена функція чесно відповідає { known: false }, і застосунок банер не показує.

const KYIV_CITY_UID = 31; // м. Київ у класифікаторі alerts.in.ua
let cache: { at: number; body: Record<string, unknown> } | null = null;

Deno.serve(async () => {
  const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'max-age=20' };
  if (cache && Date.now() - cache.at < 20_000) return new Response(JSON.stringify(cache.body), { headers });

  const token = Deno.env.get('ALERTS_IN_UA_TOKEN');
  if (!token) return new Response(JSON.stringify({ known: false }), { headers });

  try {
    const res = await fetch(
      `https://api.alerts.in.ua/v1/iot/active_air_raid_alerts/${KYIV_CITY_UID}.json`,
      { headers: { Authorization: `Bearer ${token}` } },
    );
    if (!res.ok) throw new Error(`alerts.in.ua ${res.status}`);
    // Відповідь — рядок: "A" тривога, "P" часткова тривога в області, "N" немає
    const status = String(await res.json()).replace(/"/g, '');
    const body = { known: true, active: status === 'A', partial: status === 'P', checked_at: new Date().toISOString() };
    cache = { at: Date.now(), body };
    return new Response(JSON.stringify(body), { headers });
  } catch (e) {
    return new Response(JSON.stringify({ known: false, error: String(e) }), { headers });
  }
});
