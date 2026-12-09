import { and, asc, count, eq, gt, inArray, lt, sql } from 'drizzle-orm';
import { db } from '@/db';
import { pushSubscriptions as subs, pushSettings as config, pushDispatches as sent } from '@/db/push-schema';
import { users, matches, teams } from '@/db/schema';
import { getCurrentUser } from './auth';
import { encryptedPush, pushKeys } from './push-crypto.server';
import { isPushEndpoint, isReminderDue, mayBroadcast, type PushKind, type subscribeSchema } from './push-rules';
import type { z } from 'zod';

function seed() { const v = process.env['PUSH_SIGNING_SEED']; if (!v) throw new Error('إعداد الإشعارات لم يكتمل بعد'); return v; }
async function member() { const me = await getCurrentUser(); if (!me || me.banned) throw new Error('سجّل دخولك لتفعيل إشعارات الهاتف'); return me; }
async function admin() { const me = await member(); if (!mayBroadcast(me)) throw new Error('إرسال الإشعارات متاح للإدارة المخوّلة فقط'); return me; }
export async function readPushState() {
  await member(); const [row] = await db.select().from(config).where(eq(config.id, 1));
  return { publicKey: (await pushKeys(seed())).publicKey, enabled: row?.enabled ?? true };
}
export async function savePushSubscription(input: z.infer<typeof subscribeSchema>) {
  const me = await member();
  const [existing] = await db.select({ userId: subs.userId }).from(subs).where(eq(subs.endpoint, input.endpoint)).limit(1);
  if (existing && existing.userId !== me.id) throw new Error('ألغِ اشتراك الحساب السابق على هذا الجهاز أولاً');
  const [{ total }] = await db.select({ total: count() }).from(subs).where(eq(subs.userId, me.id));
  if (!existing && total >= 10) throw new Error('وصل حسابك إلى حد عشرة أجهزة');
  await db.insert(subs).values({ userId: me.id, endpoint: input.endpoint, ...input.keys, ...input.preferences }).onConflictDoUpdate({ target: subs.endpoint, set: { ...input.keys, ...input.preferences }, setWhere: eq(subs.userId, me.id) });
  return { ok: true };
}
export async function deletePushSubscription(endpoint: string) {
  const me = await member(); await db.delete(subs).where(and(eq(subs.endpoint, endpoint), eq(subs.userId, me.id))); return { ok: true };
}
export async function readPushAdmin() {
  await admin(); const [row] = await db.select().from(config).where(eq(config.id, 1));
  const [{ total }] = await db.select({ total: count() }).from(subs);
  return { enabled: row?.enabled ?? true, devices: total };
}
export async function togglePush(enabled: boolean) { await admin(); await db.update(config).set({ enabled }).where(eq(config.id, 1)); return { ok: true }; }

/** Page through device rows and use at most six outbound sends. Failures never roll back a saved match/news item. */
export async function sendPush(kind: PushKind, message: { title: string; body: string; href: string }, key: string) {
  const [cfg] = await db.select().from(config).where(eq(config.id, 1));
  if (cfg?.enabled === false) return { delivered: 0, failed: 0, disabled: true };
  const secret = seed();
  const claimed = await db.insert(sent).values({ key }).onConflictDoNothing().returning({ key: sent.key });
  if (!claimed.length) return { delivered: 0, failed: 0, duplicate: true };
  let cursor: string | null = null, delivered = 0, failed = 0;
  for (;;) {
    const page = await db.select({ id: subs.id, endpoint: subs.endpoint, p256dh: subs.p256dh, auth: subs.auth }).from(subs).innerJoin(users, eq(users.id, subs.userId)).where(and(eq(subs[kind], true), eq(users.banned, false), ...(cursor ? [gt(subs.id, cursor)] : []))).orderBy(asc(subs.id)).limit(60);
    if (!page.length) break;
    for (let i = 0; i < page.length; i += 6) {
      await Promise.all(page.slice(i, i + 6).map(async device => {
        try {
          if (!isPushEndpoint(device.endpoint)) { failed++; return; }
          const payload = await encryptedPush(secret, device, { ...message, tag: key });
          const res = await fetch(device.endpoint, { ...payload, redirect: 'error', signal: AbortSignal.timeout(8000) });
          await res.arrayBuffer();
          if (res.status === 404 || res.status === 410) await db.delete(subs).where(eq(subs.id, device.id));
          if (res.ok) delivered++; else failed++;
        } catch { failed++; }
      }));
    }
    cursor = page[page.length - 1].id;
  }
  return { delivered, failed };
}
export async function safePush(kind: PushKind, message: { title: string; body: string; href: string }, key: string) {
  try { return await sendPush(kind, message, key); } catch { console.warn('Phone notification delivery unavailable'); return { delivered: 0, failed: 1 }; }
}
export async function broadcastPush(message: { title: string; body: string; href: string }) {
  const me = await admin();
  // One manual broadcast per minute, enforced atomically across concurrent requests.
  return sendPush('general', message, `admin:${me.id}:${Math.floor(Date.now() / 60000)}`);
}
export async function testPush(endpoint: string) {
  const me = await member(); const [device] = await db.select().from(subs).where(and(eq(subs.endpoint, endpoint), eq(subs.userId, me.id))).limit(1);
  if (!device) throw new Error('فعّل الإشعارات على هذا الجهاز أولاً');
  const [cfg] = await db.select().from(config).where(eq(config.id, 1)); if (cfg?.enabled === false) throw new Error('الإشعارات موقوفة من الإدارة');
  const key = `test:${device.id}:${Math.floor(Date.now() / 60000)}`;
  const claim = await db.insert(sent).values({ key }).onConflictDoNothing().returning(); if (!claim.length) throw new Error('انتظر دقيقة قبل تجربة أخرى');
  const payload = await encryptedPush(seed(), device, { title: 'إشعارات المنار', body: 'تم تفعيل تنبيهات الهاتف بنجاح.', href: '/notifications', tag: key });
  const response = await fetch(device.endpoint, { ...payload, redirect: 'error', signal: AbortSignal.timeout(8000) }); await response.arrayBuffer();
  if (!response.ok) throw new Error('لم يقبل الهاتف الإشعار؛ جرّب إلغاء التفعيل وإعادته');
  return { ok: true };
}
export async function sendMatchReminders(now = Date.now()) {
  // Date bounds keep unknown schedules and old fixtures out of the query.
  const date = new Date(now + 3 * 3600000).toISOString().slice(0, 10);
  const next = new Date(now + 4 * 3600000).toISOString().slice(0, 10);
  const candidates = await db.select({ id: matches.id, date: matches.date, time: matches.time, status: matches.status, homeId: matches.homeId, awayId: matches.awayId }).from(matches).where(and(eq(matches.status, 'scheduled'), inArray(matches.date, [date, next]))).limit(100);
  let reminders = 0;
  for (const match of candidates.filter(m => isReminderDue(m, now))) {
    const names = await db.select({ id: teams.id, name: teams.name }).from(teams).where(inArray(teams.id, [match.homeId, match.awayId]));
    const label = `${names.find(t => t.id === match.homeId)?.name ?? ''} × ${names.find(t => t.id === match.awayId)?.name ?? ''}`;
    const result = await safePush('reminders', { title: 'مباراة خلال الساعة القادمة', body: `${label} — الساعة ${match.time} بتوقيت بغداد`, href: `/matches/${match.id}` }, `reminder:${match.id}:${match.date}:${match.time}`);
    if (!('duplicate' in result)) reminders++;
  }
  await db.delete(sent).where(lt(sent.createdAt, new Date(now - 30 * 86400000)));
  return { reminders };
}
