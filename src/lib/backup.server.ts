import { getTableColumns, getTableName, sql } from 'drizzle-orm';
import type { PgTable } from 'drizzle-orm/pg-core';
import { db } from '@/db';
import * as s from '@/db/schema';

// Dependency order: parents are inserted before children. Sessions and typing
// signals are transient; password hashes and provider auth IDs are not restored.
const definitions = [
  ['teams', s.teams], ['tournaments', s.tournaments], ['seasons', s.seasons], ['users', s.users], ['players', s.players],
  ['playerSquads', s.playerSquads], ['careers', s.careers], ['matches', s.matches], ['matchEvents', s.matchEvents],
  ['lineups', s.lineups], ['news', s.news], ['gallery', s.gallery], ['polls', s.polls], ['pollVotes', s.pollVotes],
  ['motmVotes', s.motmVotes], ['referees', s.referees], ['invites', s.invites], ['siteSettings', s.siteSettings],
  ['posts', s.posts], ['comments', s.comments], ['interactions', s.interactions], ['stories', s.stories], ['highlights', s.highlights],
  ['notes', s.notes], ['follows', s.follows], ['friendRequests', s.friendRequests], ['conversations', s.conversations],
  ['conversationMembers', s.conversationMembers], ['messages', s.messages], ['messageReads', s.messageReads],
  ['notifications', s.notifications], ['pinnedMessages', s.pinnedMessages], ['announcements', s.announcements],
  ['transferRequests', s.transferRequests], ['transferHistory', s.transferHistory],
] as const;
const aliases: Record<string, string> = { events: 'matchEvents', settings: 'siteSettings', squads: 'playerSquads', transfers: 'transferRequests' };
const stableKeys: Record<string, string[]> = {
  users: ['email'], teams: ['name'], players: ['name', 'teamId'], tournaments: ['name'], matches: ['homeId', 'awayId', 'tournamentId'],
  posts: ['userId'], conversations: ['kind', 'ownerId'], polls: ['question'], news: ['title'], referees: ['name'],
};
const key = (row: Record<string, unknown>, fields: string[]) => fields.map(field => String(row[field] ?? '').trim().toLowerCase()).join('|');
const tableFor = (name: string) => definitions.find(([key]) => key === name)?.[1] as PgTable | undefined;

export function backupRows(input: unknown): Record<string, Record<string, unknown>[]> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('ملف النسخة الاحتياطية غير صالح');
  const data = input as Record<string, unknown>;
  if (data.app !== 'manar-football' && data.app !== 'fuhud-football') throw new Error('هذا الملف ليس نسخة منصة المنار الرياضية');
  if (!Array.isArray(data.teams)) throw new Error('النسخة لا تحتوي على بيانات الفرق');
  const result: Record<string, Record<string, unknown>[]> = {};
  for (const [name, table] of definitions) {
    const source = data[name] ?? data[aliasesFor(name)] ?? [];
    if (!Array.isArray(source)) throw new Error(`بيانات الجدول ${name} غير صالحة`);
    const columns = getTableColumns(table);
    const rows = source.map((raw, index) => {
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error(`سجل غير صالح في ${name}: ${index + 1}`);
      const row = raw as Record<string, unknown>;
      if (!Number.isSafeInteger(row.id) || Number(row.id) < 1 || Number(row.id) > 2147483647) throw new Error(`معرّف غير صالح في ${name}: ${index + 1}`);
      const clean: Record<string, unknown> = {};
      for (const [field, column] of Object.entries(columns)) {
        if (!(field in row) || (name === 'users' && (field === 'passwordHash' || field === 'authId'))) continue;
        const value = row[field];
        if (value !== null && value !== undefined && column.columnType === 'PgTimestamp' && typeof value === 'string') {
          const date = new Date(value);
          if (Number.isNaN(date.getTime())) throw new Error(`تاريخ غير صالح في ${name}: ${field}`);
          clean[field] = date;
        } else clean[field] = value;
      }
      return clean;
    });
    result[name] = rows;
  }
  return result;
}

function aliasesFor(name: string) { return Object.keys(aliases).find(alias => aliases[alias] === name) || name; }

const optionalTables = new Set(['playerSquads', 'transferRequests', 'transferHistory']);
const optionalColumns: Record<string, string[]> = { teams: ['administrators', 'assistantCoaches'], players: ['achievements'], matchEvents: ['recordedName'] };
const missingSchema = (error: unknown) => /does not exist|undefined (column|table)|42P01|42703/i.test(error instanceof Error ? error.message : String(error));
const missingTable = (error: unknown) => /relation .* does not exist|undefined table|42P01|could not find the table/i.test(error instanceof Error ? error.message : String(error));

async function readTable(name: string, table: PgTable) {
  try { return await db.select().from(table); }
  catch (error) {
    if (!missingSchema(error)) throw error;
    if (optionalTables.has(name) && missingTable(error)) return null;
    const columns = getTableColumns(table);
    const omitted = (optionalColumns[name] || []).filter(field => columns[field]);
    if (!omitted.length) throw error;
    const selection = Object.fromEntries(Object.entries(columns).filter(([field]) => !omitted.includes(field)));
    return db.select(selection).from(table);
  }
}

export async function exportBackup() {
  const data: Record<string, unknown> = { app: 'manar-football', version: 2, exportedAt: new Date().toISOString() };
  const skippedTables: string[] = [];
  for (const [name, table] of definitions) {
    const rows = await readTable(name, table);
    if (rows === null) { skippedTables.push(name); data[name] = []; continue; }
    data[name] = name === 'users' ? rows.map(row => { const { passwordHash: _password, ...safe } = row as Record<string, unknown>; return safe; }) : rows;
  }
  if (skippedTables.length) data.skippedTables = skippedTables;
  return data;
}

async function preflight(name: string, rows: Record<string, unknown>[]) {
  const fields = stableKeys[name];
  if (!fields || !rows.length) return;
  const table = tableFor(name)!;
  const existing = await db.select().from(table);
  const map = new Map(existing.map(row => [Number((row as Record<string, unknown>).id), row as Record<string, unknown>]));
  for (const row of rows) {
    const current = map.get(Number(row.id));
    if (current && key(current, fields) !== key(row, fields)) throw new Error(`تعذّر الاستيراد: المعرّف ${row.id} في ${name} مرتبط ببيانات مختلفة. لم يتم تعديل البيانات.`);
  }
}

export async function importBackup(input: unknown) {
  const data = backupRows(input);
  for (const [name, table] of definitions) {
    if (!data[name].length) continue;
    try { await db.select({ id: sql<number>`id` }).from(table).limit(1); }
    catch (error) { if (missingTable(error)) throw new Error(`جدول ${name} غير موجود في قاعدة البيانات. طبّق الترحيلات قبل الاستيراد.`); throw error; }
    await preflight(name, data[name]);
  }
  let imported = 0;
  const skipped: Record<string, number> = {};
  for (const [name, table] of definitions) {
    const rows = data[name];
    if (!rows.length) continue;
    const unique = [...new Map(rows.map(row => [row.id, row])).values()];
    const inserted = await db.insert(table).values(unique as never[]).onConflictDoNothing().returning({ id: sql<number>`id` });
    imported += inserted.length;
    skipped[name] = unique.length - inserted.length;
    const tableName = getTableName(table);
    await db.execute(sql`select setval(pg_get_serial_sequence(${`public.${tableName}`}, 'id'), greatest(coalesce(max(id), 1), 1), exists(select 1 from ${sql.identifier(tableName)})) from ${sql.identifier(tableName)}`);
  }
  return { imported, skipped };
}
