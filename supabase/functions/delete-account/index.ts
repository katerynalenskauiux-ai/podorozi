// Видалення акаунта з застосунку (вимога App Store 5.1.1(v)).
// Користувач викликає функцію зі своїм токеном; функція спершу виводить його з активних
// поїздок, потім видаляє його з auth. Профіль, приватні дані й членства видаляються каскадно.
import { createClient } from 'jsr:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: cors });

  const url = Deno.env.get('SUPABASE_URL')!;
  const anon = Deno.env.get('SUPABASE_ANON_KEY')!;
  const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const authHeader = req.headers.get('Authorization') ?? '';

  const asUser = createClient(url, anon, { global: { headers: { Authorization: authHeader } } });
  const { data: userData, error: userError } = await asUser.auth.getUser();
  if (userError || !userData.user) {
    return Response.json({ error: 'unauthorized' }, { status: 401, headers: cors });
  }

  const { error: prepError } = await asUser.rpc('prepare_account_deletion');
  if (prepError) return Response.json({ error: prepError.message }, { status: 400, headers: cors });

  const admin = createClient(url, service);
  // Фото профілю
  const { data: files } = await admin.storage.from('avatars').list(userData.user.id);
  if (files?.length) {
    await admin.storage.from('avatars').remove(files.map((f) => `${userData.user!.id}/${f.name}`));
  }
  const { error } = await admin.auth.admin.deleteUser(userData.user.id);
  if (error) return Response.json({ error: error.message }, { status: 500, headers: cors });

  return Response.json({ ok: true }, { headers: cors });
});
