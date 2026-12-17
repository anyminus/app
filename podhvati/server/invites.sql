-- Only opaque ciphertext. No account data, plaintext voice or link secrets.
create table public.podhvati_invites (
  digest text primary key check(digest ~ '^[0-9a-f]{64}$'),
  payload text not null check(octet_length(payload) between 100 and 176000),
  bucket text not null check(length(bucket)=64),
  created_at timestamptz not null default now()
);
alter table public.podhvati_invites enable row level security;
revoke all on public.podhvati_invites from public, anon, authenticated, service_role;
grant select,insert,delete on public.podhvati_invites to service_role;
create function public.podhvati_relay_v1(k text, b text, data text)
returns text language plpgsql security invoker set search_path = '' as $$
begin
  if data is null then
    return (select payload from public.podhvati_invites
            where digest=k and created_at > now()-interval '24 hours');
  end if;
  perform pg_advisory_xact_lock(697213816);
  delete from public.podhvati_invites where created_at <= now()-interval '24 hours';
  if (select count(*) from public.podhvati_invites)>=128 or
     (select count(*) from public.podhvati_invites where bucket=b and created_at>now()-interval '1 hour')>=12
     then return 'full'; end if;
  insert into public.podhvati_invites(digest,bucket,payload) values(k,b,data)
    on conflict do nothing;
  return 'ok';
end; $$;
revoke all on function public.podhvati_relay_v1(text,text,text) from public, anon, authenticated;
grant execute on function public.podhvati_relay_v1(text,text,text) to service_role;
