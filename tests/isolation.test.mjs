import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {PGlite} from '@electric-sql/pglite'

test('PostgreSQL: migración, permisos y aislamiento entre dos cuentas',async t=>{
  const db = new PGlite()
  t.after(()=>db.close())
  const one=crypto.randomUUID(), two=crypto.randomUUID(), section=crypto.randomUUID(), photo=crypto.randomUUID()+'.jpg'
  // Minimal Supabase-managed objects. All application schema and policies come from the real migration.
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth; create schema storage;
    create table auth.users(id uuid primary key);
    insert into auth.users values ('${one}'), ('${two}');
    create function auth.uid() returns uuid language sql stable as $$
      select current_setting('request.jwt.claim.sub',true)::uuid
    $$;
    create table storage.buckets(id text primary key,name text,public boolean,file_size_limit int,allowed_mime_types text[]);
    create table storage.objects(bucket_id text,name text);
    alter table storage.objects enable row level security;
    grant usage on schema auth,storage to authenticated;
    grant select,insert,delete on storage.objects to authenticated;
  `)
  await db.exec(await readFile('supabase/migrations/20261228164158_inventario.sql','utf8'))
  const q=async sql=>(await db.query(sql)).rows
  const as=async uid=>db.exec("set role authenticated; set request.jwt.claim.sub = '"+uid+"';")
  const put=(uid,key)=>q("insert into storage.objects values ('inventory-photos','"+uid+"/"+key+"')")
  const bucket=await q("select * from storage.buckets")
  assert.equal(bucket[0].public,false)
  await as(one)
  await q(`insert into inventory_sections(id,name,icon,color) values ('${section}','Guitarras','guitar','blue') returning id`)
  await put(one,photo)
  await q(`insert into inventory_items(section_id,name,photos) values ('${section}','Strat',array['${photo}']) returning id`)
  assert.deepEqual(await q('select revision,owner_id from inventory_items'),[{revision:1,owner_id:one}])
  assert.deepEqual(await q('update inventory_items set quantity=3 where revision=1 returning revision'),[{revision:2}])
  assert.deepEqual(await q('update inventory_items set quantity=9 where revision=1 returning id'),[])
  assert.deepEqual(await q('delete from storage.objects returning name'),[])
  await assert.rejects(q('delete from inventory_sections'),/foreign key/i)
  await assert.rejects(q("update inventory_items set photos=array['..\/test.jpg']"),/check constraint/i)
  await assert.rejects(q("update inventory_items set quantity=-1"),/check constraint/i)
  await assert.rejects(q("insert into inventory_sections(name,icon,color) values ('guitarras','box','gold')"),/duplicate key/i)
  await as(two)
  for(const table of ['inventory_sections','inventory_items','storage.objects']) {
    assert.deepEqual(await q('select * from '+table),[])
    assert.deepEqual(await q('delete from '+table+' returning *'),[])
  }
  await assert.rejects(put(one,photo),/row-level security/i)
  await assert.rejects(put(two,'file.svg'),/row-level security/i)
  await assert.rejects(q(`insert into inventory_items(name,section_id) values ('Oops','${section}')`),/foreign key/i)
  await assert.rejects(q(`insert into inventory_items(name,owner_id) values ('Oops','${one}')`),/permission denied/i)
  await as(one)
  assert.equal((await q('select * from storage.objects')).length,1)
  await q('delete from inventory_items')
  assert.equal((await q('delete from storage.objects returning *')).length,1)
  assert.equal((await q('delete from inventory_sections returning *')).length,1)
  await db.exec('set role anon')
  await assert.rejects(q('select * from inventory_items'),/permission denied/i)
})
