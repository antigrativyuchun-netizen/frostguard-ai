begin;
select plan(8);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-000000000001', 'frostguard-a@example.invalid'),
  ('00000000-0000-4000-8000-000000000002', 'frostguard-b@example.invalid')
on conflict (id) do nothing;

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000001';

insert into public.checklist_items (id, user_id, title, category, completed)
values ('10000000-0000-4000-8000-000000000001', auth.uid(), 'User A private task', 'Test', false);

select is((select count(*)::int from public.checklist_items where user_id = auth.uid()), 1, 'User A sees own checklist');

set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000002';
select is((select count(*)::int from public.checklist_items), 0, 'User B cannot read User A checklist');

update public.checklist_items
set completed = true
where id = '10000000-0000-4000-8000-000000000001';
select is((select count(*)::int from public.checklist_items where id = '10000000-0000-4000-8000-000000000001'), 0, 'User B cannot update User A checklist');

delete from public.checklist_items
where id = '10000000-0000-4000-8000-000000000001';
select is((select count(*)::int from public.checklist_items where id = '10000000-0000-4000-8000-000000000001'), 0, 'User B cannot delete User A checklist');

insert into public.checklist_items (id, user_id, title, category, completed)
values ('10000000-0000-4000-8000-000000000002', auth.uid(), 'User B private task', 'Test', false);
select is((select count(*)::int from public.checklist_items where user_id = auth.uid()), 1, 'User B can create and read own checklist');

insert into public.community_demo_incidents (user_id, category, fictional_location)
values (auth.uid(), 'Power outage', 'Fictional B District');
select is((select count(*)::int from public.community_demo_incidents where user_id = auth.uid()), 1, 'User B can create private demo incident');

set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000001';
select is((select count(*)::int from public.community_demo_incidents), 0, 'User A cannot read User B demo incident');

set local role anon;
set local request.jwt.claim.sub = '';
select is((select count(*)::int from public.checklist_items), 0, 'Unauthenticated visitors cannot read private checklist');

select * from finish();
rollback;
