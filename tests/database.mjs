import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

const db = new PGlite();
const staff = '00000000-0000-4000-8000-000000000001';
const customerA = '00000000-0000-4000-8000-000000000002';
const customerB = '00000000-0000-4000-8000-000000000003';
const anonymous = '00000000-0000-4000-8000-000000000004';
const create = 'select public.ogex_create_shipment($1,$2,$3,$4,$5,$6) as number';
const input = ['00000000-0000-4000-8000-000000000099', 'customer-a@example.test', 'Lagos', 'Abuja', 'Books', '2035-01-14'];
const detailQuery = 'select public.ogex_shipment_detail($1) as detail';
const advance = 'select public.ogex_advance_shipment($1,$2,$3,$4) as changed';

async function asUser(id, statement, params = [], role = 'authenticated') {
  return db.transaction(async tx => {
    await tx.exec(role === 'anon' ? 'set local role anon' : 'set local role authenticated');
    await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [id]);
    return (await tx.query(statement, params)).rows;
  });
}

try {
  // Only the Supabase-provided Auth schema and API roles are fixtures.
  await db.exec(`
    create role anon nologin;
    create role authenticated nologin;
    create schema auth;
    create table auth.users (id uuid primary key, email text unique, raw_user_meta_data jsonb, email_confirmed_at timestamptz);
    create function auth.uid() returns uuid language sql stable
    as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  `);
  const migration = await readFile(new URL('../supabase/migrations/20261201000100_operational_shipments.sql', import.meta.url), 'utf8');
  await db.exec(migration);

  await db.query(`
    insert into auth.users values
      ($1,'staff@example.test','{"full_name":"Staff"}',now()),
      ($2,'customer-a@example.test','{"full_name":"Customer A"}',now()),
      ($3,'customer-b@example.test','{"full_name":"Customer B","role":"staff"}',now()),
      ($4,'unconfirmed@example.test',null,null)
  `, [staff, customerA, customerB, anonymous]);
  await db.query("update public.profiles set role='staff' where id=$1", [staff]);
  assert.deepEqual(await asUser(customerB, 'select role from public.profiles'), [{ role: 'customer' }]);
  assert.deepEqual(await asUser(customerA, "select * from public.ogex_search_shipments('')"), []);

  await assert.rejects(() => asUser(customerA, "update public.profiles set role='staff'"), { code: '42501' });
  await assert.rejects(() => asUser(customerA, create, input), { code: '42501' });
  await assert.rejects(() => asUser(customerA, "select public.ogex_find_customer('customer-b@example.test')"), { code: '42501' });
  assert.deepEqual(await asUser(staff, 'select public.ogex_find_customer($1) as email', ['CUSTOMER-A@example.test']), [{ email: input[1] }]);
  assert.deepEqual(await asUser(staff, 'select public.ogex_find_customer($1) as email', ['unconfirmed@example.test']), [{ email: null }]);
  await assert.rejects(() => asUser(staff, create, [input[0], 'unconfirmed@example.test', ...input.slice(2)]), { code: 'OG001' });

  const [{ number }] = await asUser(staff, create, input);
  assert.match(number, /^OGX-\d{8,}$/);
  assert.deepEqual(await asUser(staff, create, input), [{ number }]);
  const [{ detail }] = await asUser(customerA, detailQuery, [number]);
  assert.equal(detail.shipment.tracking_number, number);
  assert.deepEqual(detail.events.map(event => event.status), ['Packed']);
  assert.equal((await asUser(staff, 'select id from public.shipments')).length, 1);
  assert.equal((await asUser(customerA, 'select * from public.ogex_search_shipments($1)', ['LAgoS'])).length, 1);
  assert.equal((await asUser(customerA, 'select * from public.ogex_search_shipments($1)', ['abu'])).length, 1);
  assert.equal((await asUser(customerA, 'select * from public.ogex_search_shipments($1)', [number])).length, 1);
  assert.deepEqual(await asUser(customerA, 'select * from public.ogex_search_shipments($1)', ['missing']), []);
  assert.deepEqual(await asUser(customerB, 'select * from public.ogex_search_shipments($1)', [number]), []);
  assert.deepEqual(await asUser(customerB, detailQuery, [number]), [{ detail: null }]);
  assert.deepEqual(await asUser(customerB, 'select tracking_number from public.shipments where tracking_number=$1', [number]), []);
  assert.deepEqual(await asUser(customerB, 'select id from public.tracking_events where shipment_id=$1', [detail.shipment.id]), []);
  await assert.rejects(() => asUser(anonymous, detailQuery, [number], 'anon'), { code: '42501' });
  await assert.rejects(() => asUser(customerA, advance, [number, 'Packed', null, null]), { code: '42501' });
  await assert.rejects(() => asUser(customerA, "update public.shipments set status='Delivered'"), { code: '42501' });
  await assert.rejects(() => asUser(staff, "update public.shipments set status='Delivered'"), { code: '42501' });

  await assert.rejects(() => asUser(staff, advance, [number, 'Shipped', null, null]), { code: 'OG002' });
  await assert.rejects(() => asUser(staff, advance, [number, 'Packed', null, 'x'.repeat(501)]), { code: '23514' });
  assert.equal((await asUser(customerA, detailQuery, [number]))[0].detail.shipment.status, 'Packed');
  assert.deepEqual(await asUser(staff, advance, [number, 'Packed', 'Lagos hub', 'Left the hub']), [{ changed: true }]);
  assert.deepEqual(await asUser(staff, advance, [number, 'Packed', 'Other location', 'Duplicate']), [{ changed: false }]);
  const updated = (await asUser(customerA, detailQuery, [number]))[0].detail;
  assert.equal(updated.shipment.status, 'Shipped');
  assert.deepEqual(updated.events.map(event => event.status), ['Packed', 'Shipped']);
  assert.equal(updated.events[1].location, 'Lagos hub');
  assert.equal(updated.events[1].note, 'Left the hub');
  assert.ok(new Date(updated.events[1].occurred_at) >= new Date(updated.events[0].occurred_at));
  await asUser(staff, advance, [number, 'Shipped', null, null]);
  await asUser(staff, advance, [number, 'In Transit', null, null]);
  await assert.rejects(() => asUser(staff, advance, [number, 'Delivered', null, null]), { code: 'OG002' });
  assert.deepEqual((await asUser(customerA, detailQuery, [number]))[0].detail.events.map(event => event.status),
    ['Packed', 'Shipped', 'In Transit', 'Delivered']);
  console.log('Verified PostgreSQL migration, role and row policies, search, shipment creation, rollback, and idempotent progression.');
} finally {
  await db.close();
}
