-- A região é escolhida na criação do projeto Supabase (sa-east-1 / São Paulo).
create extension if not exists pgcrypto with schema extensions;

create or replace function public.sou_admin() returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false)
$$;
revoke all on function public.sou_admin() from public;
grant execute on function public.sou_admin() to authenticated;

create table if not exists public.marca_fichas (
  id uuid primary key default gen_random_uuid(), nome text not null,
  descricao text, segmento text, diretrizes jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.regras_publicidade (
  id uuid primary key default gen_random_uuid(), marca_id uuid references public.marca_fichas(id) on delete cascade,
  titulo text not null, descricao text not null, severidade text not null default 'media',
  ativa boolean not null default true, created_at timestamptz not null default now()
);
create table if not exists public.pecas_conteudo (
  id text primary key, marca_id uuid references public.marca_fichas(id) on delete set null,
  headline text, legenda text, media_url text,
  status text not null default 'rascunho' check (status in ('rascunho','em_revisao','pendente_cliente','aprovada_cliente','devolvida_cliente','liberada','devolvida')),
  aprovacao_token_hash text, aprovacao_expira_em timestamptz,
  feedback_cliente text, nota_admin text, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists pecas_aprovacao_token_idx on public.pecas_conteudo(aprovacao_token_hash) where aprovacao_token_hash is not null;

-- Comprimentos em bytes tornam a serialização inequívoca e igual à da Edge Function.
create or replace function public.hash_conteudo_peca(p_headline text, p_legenda text, p_media_url text)
returns text language sql immutable set search_path = '' as $$
  select encode(extensions.digest(convert_to(
    octet_length(convert_to(coalesce(p_headline,''),'UTF8'))::text || ':' || coalesce(p_headline,'') ||
    octet_length(convert_to(coalesce(p_legenda,''),'UTF8'))::text || ':' || coalesce(p_legenda,'') ||
    octet_length(convert_to(coalesce(p_media_url,''),'UTF8'))::text || ':' || coalesce(p_media_url,''), 'UTF8'), 'sha256'), 'hex')
$$;
create table if not exists public.revisoes_peca (
  id uuid primary key default gen_random_uuid(), peca_id text not null references public.pecas_conteudo(id) on delete cascade,
  content_hash text not null check (content_hash ~ '^[0-9a-f]{64}$'),
  resultado jsonb not null, modelo text not null, created_at timestamptz not null default now()
);
create index if not exists revisoes_peca_hash_idx on public.revisoes_peca(peca_id, content_hash, created_at desc);
create or replace function public.invalidar_aprovacao_peca() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (old.headline, old.legenda, old.media_url) is distinct from (new.headline, new.legenda, new.media_url) then
    new.status := 'rascunho'; new.aprovacao_token_hash := null; new.aprovacao_expira_em := null;
    new.feedback_cliente := null; new.nota_admin := null;
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists invalidar_aprovacao_peca on public.pecas_conteudo;
create trigger invalidar_aprovacao_peca before update on public.pecas_conteudo for each row execute function public.invalidar_aprovacao_peca();

create table if not exists public.campanhas_ads (
  id uuid primary key default gen_random_uuid(), marca_id uuid references public.marca_fichas(id) on delete set null,
  nome text not null, plataforma text, status text not null default 'rascunho', configuracao jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create table if not exists public.propostas_acao_ads (
  id uuid primary key default gen_random_uuid(), campanha_id uuid references public.campanhas_ads(id) on delete cascade,
  acao jsonb not null, proposal_token text not null, expira_em timestamptz not null,
  status text not null default 'pendente', created_at timestamptz not null default now()
);
comment on column public.propostas_acao_ads.proposal_token is 'HMAC-SHA256 dos campos da proposta, gerado no banco.';
-- Configure app.settings.proposal_hmac_secret no servidor com um segredo forte.
create or replace function public.assinar_proposta_ads() returns trigger
language plpgsql security definer set search_path = '' as $$
declare segredo text;
begin
  segredo := current_setting('app.settings.proposal_hmac_secret', true);
  if segredo is null or length(segredo) < 32 then
    raise exception 'Segredo HMAC de propostas não configurado';
  end if;
  new.proposal_token := encode(extensions.hmac(convert_to(new.id::text || ':' || coalesce(new.campanha_id::text, '') || ':' || new.expira_em::text || ':' || new.acao::text, 'UTF8'), convert_to(segredo, 'UTF8'), 'sha256'), 'hex');
  return new;
end $$;
revoke all on function public.assinar_proposta_ads() from public;
drop trigger if exists assinar_proposta_ads on public.propostas_acao_ads;
create trigger assinar_proposta_ads before insert or update of id, campanha_id, acao, expira_em, proposal_token on public.propostas_acao_ads for each row execute function public.assinar_proposta_ads();
create table if not exists public.leads_atribuicao (
  id uuid primary key default gen_random_uuid(), campanha_id uuid references public.campanhas_ads(id) on delete set null,
  nome text, email text, telefone text, dado_sensivel_lgpd jsonb,
  origem text, created_at timestamptz not null default now()
);
create table if not exists public.onboarding_scans (
  id uuid primary key default gen_random_uuid(), marca_id uuid references public.marca_fichas(id) on delete cascade,
  url text, status text not null default 'pendente', resultado jsonb, created_at timestamptz not null default now()
);
create table if not exists public.luna_skins (
  id uuid primary key default gen_random_uuid(), nome text, configuracao jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

do $$
declare t text; pol record;
begin
  foreach t in array array['marca_fichas','regras_publicidade','pecas_conteudo','revisoes_peca','campanhas_ads','propostas_acao_ads','leads_atribuicao','onboarding_scans','luna_skins'] loop
    execute format('alter table public.%I enable row level security', t);
    for pol in select policyname from pg_catalog.pg_policies where schemaname = 'public' and tablename = t loop
      execute format('drop policy %I on public.%I', pol.policyname, t);
    end loop;
    execute format('drop policy if exists authenticated_select on public.%I', t);
    execute format('create policy authenticated_select on public.%I for select to authenticated using (true)', t);
    execute format('drop policy if exists admin_insert on public.%I', t);
    execute format('create policy admin_insert on public.%I for insert to authenticated with check (public.sou_admin())', t);
    execute format('drop policy if exists admin_update on public.%I', t);
    execute format('create policy admin_update on public.%I for update to authenticated using (public.sou_admin()) with check (public.sou_admin())', t);
    execute format('drop policy if exists admin_delete on public.%I', t);
    execute format('create policy admin_delete on public.%I for delete to authenticated using (public.sou_admin())', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

create or replace function public.obter_lote_aprovacao_publica(p_token text)
returns table(id text, headline text, legenda text, media_url text, status text, feedback_cliente text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.headline, p.legenda, p.media_url, p.status, p.feedback_cliente
  from public.pecas_conteudo p
  where p_token is not null and length(p_token) >= 32
    and p.aprovacao_token_hash = encode(extensions.digest(convert_to(p_token,'UTF8'),'sha256'),'hex')
    and p.aprovacao_expira_em > now() and p.status in ('pendente_cliente','aprovada_cliente','devolvida_cliente')
$$;
create or replace function public.responder_peca_cliente(p_token text, p_peca_id text, p_decisao text, p_feedback text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if p_decisao not in ('aprovada', 'devolvida') or p_decisao is null then raise exception 'Decisão inválida'; end if;
  update public.pecas_conteudo p set status = case p_decisao when 'aprovada' then 'aprovada_cliente' else 'devolvida_cliente' end,
    feedback_cliente = left(p_feedback, 5000)
  where p.id = p_peca_id and p_token is not null and length(p_token) >= 32
    and p.aprovacao_token_hash = encode(extensions.digest(convert_to(p_token,'UTF8'),'sha256'),'hex')
    and p.aprovacao_expira_em > now() and p.status = 'pendente_cliente';
  return found;
end $$;
create or replace function public.fila_revisao_pendente()
returns setof public.pecas_conteudo language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.sou_admin() then raise exception 'Acesso negado' using errcode = '42501'; end if;
  return query select p.* from public.pecas_conteudo p where p.status in ('em_revisao','aprovada_cliente','devolvida_cliente') order by p.updated_at;
end $$;
create or replace function public.liberar_peca_admin(p_peca_id text, p_nota text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not public.sou_admin() then raise exception 'Acesso negado' using errcode = '42501'; end if;
  update public.pecas_conteudo p set status = 'liberada', nota_admin = left(p_nota, 5000)
  where p.id = p_peca_id and p.status = 'aprovada_cliente'
    and exists (select 1 from public.revisoes_peca r where r.peca_id = p.id and r.content_hash = public.hash_conteudo_peca(p.headline,p.legenda,p.media_url));
  return found;
end $$;
create or replace function public.devolver_peca_admin(p_peca_id text, p_nota text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not public.sou_admin() then raise exception 'Acesso negado' using errcode = '42501'; end if;
  update public.pecas_conteudo set status = 'devolvida', nota_admin = left(p_nota, 5000) where id = p_peca_id and status <> 'devolvida';
  return found;
end $$;
revoke all on function public.obter_lote_aprovacao_publica(text), public.responder_peca_cliente(text,text,text,text), public.fila_revisao_pendente(), public.liberar_peca_admin(text,text), public.devolver_peca_admin(text,text) from public;
grant execute on function public.obter_lote_aprovacao_publica(text), public.responder_peca_cliente(text,text,text,text) to anon, authenticated;
grant execute on function public.fila_revisao_pendente(), public.liberar_peca_admin(text,text), public.devolver_peca_admin(text,text) to authenticated;
