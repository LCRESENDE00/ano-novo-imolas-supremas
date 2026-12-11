-- ════════════════════════════════════════════════════════════════
-- ANO NOVO DAS IMOLAS SUPREMAS — schema completo (Supabase / Postgres)
-- Rode este arquivo inteiro no SQL Editor do Supabase. Pode ser rodado de novo
-- (para atualizar) sem apagar dados: as políticas são recriadas e as tabelas preservadas.
-- Em seguida rode supabase/seed.sql (ideias de brindes e configurações).
-- Use um projeto Supabase dedicado à festa: o bloco abaixo recria TODAS as políticas do schema public.
-- ════════════════════════════════════════════════════════════════

create extension if not exists pgcrypto;

-- Remove políticas anteriores para que o arquivo possa ser executado mais de uma vez.
do $$
declare r record;
begin
  for r in select policyname, tablename from pg_policies where schemaname = 'public' loop
    execute format('drop policy if exists %I on public.%I', r.policyname, r.tablename);
  end loop;
  for r in select policyname from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname like 'storage: %' loop
    execute format('drop policy if exists %I on storage.objects', r.policyname);
  end loop;
end $$;

-- ───────────────────────── PERFIS ─────────────────────────
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 120),
  email text,
  notification_email text check (notification_email is null or notification_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  role text not null default 'participant' check (role in ('participant', 'admin')),
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, email, notification_email)
  values (new.id, coalesce(left(new.raw_user_meta_data->>'full_name', 120), ''), new.email, new.email)
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create or replace trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;
create policy "perfil: ler o próprio ou admin" on public.profiles for select using (id = auth.uid() or public.is_admin());
create policy "perfil: editar o próprio" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());
-- Usuário comum só pode alterar nome e e-mail de notificação (nunca o papel).
revoke update on public.profiles from authenticated, anon;
grant update (full_name, notification_email) on public.profiles to authenticated;

-- Preenche user_id e author_name automaticamente em tabelas de conteúdo.
create or replace function public.set_author()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null then
    new.user_id := auth.uid();
  end if;
  select coalesce(nullif(full_name, ''), split_part(email, '@', 1)) into new.author_name
    from public.profiles where id = new.user_id;
  new.author_name := coalesce(new.author_name, 'Participante');
  return new;
end $$;

-- ───────────────────────── ATIVIDADE (últimas atualizações) ─────────────────────────
create table if not exists public.activity_log (
  id bigint generated always as identity primary key,
  kind text not null,
  message text not null,
  created_at timestamptz not null default now()
);
alter table public.activity_log enable row level security;
create policy "atividade: participantes leem" on public.activity_log for select to authenticated using (true);

create or replace function public.log_activity(p_kind text, p_message text)
returns void language sql security definer set search_path = public as $$
  insert into public.activity_log (kind, message) values (p_kind, left(p_message, 300));
$$;
revoke execute on function public.log_activity(text, text) from public, anon, authenticated;

-- ───────────────────────── CONFIGURAÇÕES ─────────────────────────
create table if not exists public.app_settings (
  key text primary key,
  value text not null default '',
  updated_at timestamptz not null default now()
);
alter table public.app_settings enable row level security;
create policy "config: participantes leem" on public.app_settings for select to authenticated using (true);
create policy "config: admin escreve" on public.app_settings for all using (public.is_admin()) with check (public.is_admin());

-- Configurações só do admin (ex.: e-mails de notificação)
create table if not exists public.admin_settings (
  key text primary key,
  value text not null default '',
  updated_at timestamptz not null default now()
);
alter table public.admin_settings enable row level security;
create policy "config admin: só admin" on public.admin_settings for all using (public.is_admin()) with check (public.is_admin());

-- ───────────────────────── BEBIDAS (carrinho compartilhado) ─────────────────────────
create table if not exists public.drinks (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  image_url text check (image_url is null or image_url ~ '^https://'),
  unit_price numeric(10,2) not null check (unit_price >= 0 and unit_price <= 100000),
  quantity int not null default 1 check (quantity between 1 and 999),
  store text check (store is null or store in ('loja1', 'loja2', 'outra')),
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  author_name text,
  created_at timestamptz not null default now()
);
create or replace trigger drinks_author before insert on public.drinks for each row execute function public.set_author();
alter table public.drinks enable row level security;
create policy "bebidas: participantes leem" on public.drinks for select to authenticated using (true);
create policy "bebidas: participantes adicionam" on public.drinks for insert to authenticated with check (user_id = auth.uid());
create policy "bebidas: dono ou admin altera" on public.drinks for update using (user_id = auth.uid() or public.is_admin()) with check (user_id = auth.uid() or public.is_admin());
create policy "bebidas: dono ou admin remove" on public.drinks for delete using (user_id = auth.uid() or public.is_admin());

-- ───────────────────────── CONTRIBUIÇÕES / PIX ─────────────────────────
create table if not exists public.contributions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  full_name text not null,
  email text not null,
  whatsapp text not null,
  amount numeric(10,2) not null check (amount > 0 and amount <= 100000),
  receipt_path text not null,
  receipt_mime text not null,
  status text not null default 'pendente' check (status in ('pendente', 'aprovado', 'rejeitado')),
  admin_note text,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles on delete set null
);
create table if not exists public.contribution_items (
  id bigint generated always as identity primary key,
  contribution_id uuid not null references public.contributions on delete cascade,
  drink_id uuid references public.drinks on delete set null,
  drink_name text not null,
  quantity int not null,
  unit_price numeric(10,2) not null
);
alter table public.contributions enable row level security;
alter table public.contribution_items enable row level security;
-- Inserção e aprovação acontecem SOMENTE no servidor (service role), após validar o comprovante.
create policy "contribuição: dono ou admin lê" on public.contributions for select using (user_id = auth.uid() or public.is_admin());
create policy "itens: dono ou admin lê" on public.contribution_items for select using (
  public.is_admin() or exists (select 1 from public.contributions c where c.id = contribution_id and c.user_id = auth.uid())
);

-- ───────────────────────── CONVIDADOS ─────────────────────────
create table if not exists public.guests (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  phone_hint text,               -- ex.: "•••• 4321" (nunca o número completo)
  is_self boolean not null default false,
  companions int not null default 0 check (companions between 0 and 20),
  status text not null default 'pendente' check (status in ('pendente', 'confirmado', 'recusado')),
  notes text check (notes is null or char_length(notes) <= 500),
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  author_name text,
  created_at timestamptz not null default now()
);
create or replace trigger guests_author before insert on public.guests for each row execute function public.set_author();

-- Telefones ficam numa tabela separada, visível só para quem cadastrou e para o admin.
create table if not exists public.guest_contacts (
  guest_id uuid primary key references public.guests on delete cascade,
  phone text not null check (phone ~ '^\+?[0-9]{10,15}$')
);

create or replace function public.set_phone_hint()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    update public.guests set phone_hint = null where id = old.guest_id;
    return old;
  end if;
  update public.guests set phone_hint = '•••• ' || right(new.phone, 4) where id = new.guest_id;
  return new;
end $$;
create or replace trigger guest_contacts_hint after insert or update or delete on public.guest_contacts
  for each row execute function public.set_phone_hint();

alter table public.guests enable row level security;
alter table public.guest_contacts enable row level security;
create policy "convidados: participantes leem" on public.guests for select to authenticated using (true);
create policy "convidados: participantes cadastram" on public.guests for insert to authenticated with check (user_id = auth.uid());
create policy "convidados: dono ou admin altera" on public.guests for update using (user_id = auth.uid() or public.is_admin()) with check (user_id = auth.uid() or public.is_admin());
create policy "convidados: dono ou admin remove" on public.guests for delete using (user_id = auth.uid() or public.is_admin());
create policy "contatos: dono ou admin" on public.guest_contacts for all using (
  public.is_admin() or exists (select 1 from public.guests g where g.id = guest_id and g.user_id = auth.uid())
) with check (
  public.is_admin() or exists (select 1 from public.guests g where g.id = guest_id and g.user_id = auth.uid())
);

-- ───────────────────────── MÚSICAS ─────────────────────────
create table if not exists public.songs (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 160),
  artist text check (artist is null or char_length(artist) <= 120),
  url text check (url is null or url ~* '^https://([a-z0-9-]+\.)*(spotify\.com|youtube\.com|youtu\.be|soundcloud\.com)/'),
  kind text not null default 'musica' check (kind in ('musica', 'playlist', 'set')),
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  author_name text,
  created_at timestamptz not null default now()
);
create or replace trigger songs_author before insert on public.songs for each row execute function public.set_author();
create table if not exists public.song_likes (
  song_id uuid references public.songs on delete cascade,
  user_id uuid default auth.uid() references public.profiles on delete cascade,
  primary key (song_id, user_id)
);
alter table public.songs enable row level security;
alter table public.song_likes enable row level security;
create policy "músicas: leem" on public.songs for select to authenticated using (true);
create policy "músicas: adicionam" on public.songs for insert to authenticated with check (user_id = auth.uid());
create policy "músicas: dono ou admin remove" on public.songs for delete using (user_id = auth.uid() or public.is_admin());
create policy "curtidas música: leem" on public.song_likes for select to authenticated using (true);
create policy "curtidas música: curtir" on public.song_likes for insert to authenticated with check (user_id = auth.uid());
create policy "curtidas música: descurtir" on public.song_likes for delete using (user_id = auth.uid());

-- ───────────────────────── IDEIAS ─────────────────────────
create table if not exists public.ideas (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('melhoria', 'decoracao', 'bebidas', 'comidas', 'brincadeiras', 'atividades', 'outras')),
  title text not null check (char_length(title) between 1 and 140),
  description text check (description is null or char_length(description) <= 1000),
  status text not null default 'recebida' check (status in ('recebida', 'em_analise', 'aprovada', 'recusada')),
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  author_name text,
  created_at timestamptz not null default now()
);
create or replace trigger ideas_author before insert on public.ideas for each row execute function public.set_author();
create table if not exists public.idea_likes (
  idea_id uuid references public.ideas on delete cascade,
  user_id uuid default auth.uid() references public.profiles on delete cascade,
  primary key (idea_id, user_id)
);
alter table public.ideas enable row level security;
alter table public.idea_likes enable row level security;
create policy "ideias: leem" on public.ideas for select to authenticated using (true);
create policy "ideias: enviam" on public.ideas for insert to authenticated with check (user_id = auth.uid() and status = 'recebida');
create policy "ideias: admin muda status" on public.ideas for update using (public.is_admin()) with check (public.is_admin());
create policy "ideias: dono ou admin remove" on public.ideas for delete using (user_id = auth.uid() or public.is_admin());
create policy "curtidas ideia: leem" on public.idea_likes for select to authenticated using (true);
create policy "curtidas ideia: curtir" on public.idea_likes for insert to authenticated with check (user_id = auth.uid());
create policy "curtidas ideia: descurtir" on public.idea_likes for delete using (user_id = auth.uid());

-- ───────────────────────── MEMÓRIAS (fotos e vídeos) ─────────────────────────
create table if not exists public.memories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  author_name text,
  caption text check (caption is null or char_length(caption) <= 300),
  media_path text not null unique,
  media_type text not null check (media_type in ('image', 'video')),
  mime text not null,
  size_bytes bigint not null,
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create or replace trigger memories_author before insert on public.memories for each row execute function public.set_author();
create table if not exists public.memory_likes (
  memory_id uuid references public.memories on delete cascade,
  user_id uuid default auth.uid() references public.profiles on delete cascade,
  primary key (memory_id, user_id)
);
create table if not exists public.memory_comments (
  id uuid primary key default gen_random_uuid(),
  memory_id uuid not null references public.memories on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  author_name text,
  created_at timestamptz not null default now()
);
create or replace trigger memory_comments_author before insert on public.memory_comments for each row execute function public.set_author();
alter table public.memories enable row level security;
alter table public.memory_likes enable row level security;
alter table public.memory_comments enable row level security;
-- Inserção de memórias só pelo servidor (após validar o arquivo).
create policy "memórias: leem visíveis" on public.memories for select to authenticated using (hidden = false or user_id = auth.uid() or public.is_admin());
create policy "memórias: admin modera" on public.memories for update using (public.is_admin()) with check (public.is_admin());
create policy "memórias: dono ou admin remove" on public.memories for delete using (user_id = auth.uid() or public.is_admin());
create policy "curtidas memória: leem" on public.memory_likes for select to authenticated using (true);
create policy "curtidas memória: curtir" on public.memory_likes for insert to authenticated with check (user_id = auth.uid());
create policy "curtidas memória: descurtir" on public.memory_likes for delete using (user_id = auth.uid());
create policy "comentários: leem" on public.memory_comments for select to authenticated using (true);
create policy "comentários: comentam" on public.memory_comments for insert to authenticated with check (user_id = auth.uid());
create policy "comentários: dono ou admin remove" on public.memory_comments for delete using (user_id = auth.uid() or public.is_admin());

-- ───────────────────────── VOTAÇÃO SECRETA ─────────────────────────
-- Modelo: "ballots" registra QUEM já votou (sem o candidato);
-- "votes" registra O VOTO (sem quem votou, sem horário). Não há ligação entre as duas.
create table if not exists public.polls (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 120),
  description text,
  status text not null default 'aberta' check (status in ('aberta', 'encerrada')),
  created_at timestamptz not null default now(),
  closed_at timestamptz
);
create table if not exists public.poll_candidates (
  id uuid primary key default gen_random_uuid(),
  poll_id uuid not null references public.polls on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  unique (poll_id, name)
);
create table if not exists public.ballots (
  poll_id uuid not null references public.polls on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  primary key (poll_id, user_id)
);
create table if not exists public.votes (
  id uuid primary key default gen_random_uuid(),
  poll_id uuid not null references public.polls on delete cascade,
  candidate_id uuid not null references public.poll_candidates on delete cascade
);
alter table public.polls enable row level security;
alter table public.poll_candidates enable row level security;
alter table public.ballots enable row level security;
alter table public.votes enable row level security;
create policy "votações: leem" on public.polls for select to authenticated using (true);
create policy "votações: admin gerencia" on public.polls for all using (public.is_admin()) with check (public.is_admin());
create policy "candidatos: leem" on public.poll_candidates for select to authenticated using (true);
create policy "candidatos: admin gerencia" on public.poll_candidates for all using (public.is_admin()) with check (public.is_admin());
create policy "cédula: ver só a própria" on public.ballots for select using (user_id = auth.uid());
-- "votes" não tem NENHUMA política: ninguém (nem o admin) lê ou escreve pela API.

-- Impede reabrir votação encerrada e marca a data de encerramento.
create or replace function public.guard_poll_status()
returns trigger language plpgsql as $$
begin
  if old.status = 'encerrada' and new.status <> 'encerrada' then
    raise exception 'Uma votação encerrada não pode ser reaberta.';
  end if;
  if old.status = 'aberta' and new.status = 'encerrada' then
    new.closed_at := now();
  end if;
  return new;
end $$;
create or replace trigger polls_guard before update on public.polls for each row execute function public.guard_poll_status();

create or replace function public.cast_vote(p_poll uuid, p_candidate uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Faça login para votar.'; end if;
  if not exists (select 1 from polls where id = p_poll and status = 'aberta') then
    raise exception 'Esta votação não está aberta.';
  end if;
  if not exists (select 1 from poll_candidates where id = p_candidate and poll_id = p_poll) then
    raise exception 'Candidato inválido.';
  end if;
  begin
    insert into ballots (poll_id, user_id) values (p_poll, auth.uid());
  exception when unique_violation then
    raise exception 'Você já votou nesta votação.';
  end;
  insert into votes (poll_id, candidate_id) values (p_poll, p_candidate);
end $$;
revoke execute on function public.cast_vote(uuid, uuid) from public, anon;
grant execute on function public.cast_vote(uuid, uuid) to authenticated;

-- Resultado agregado: só existe depois do encerramento. Nunca revela quem votou em quem.
create or replace function public.poll_results(p_poll uuid)
returns table (candidate_id uuid, name text, total bigint)
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Faça login.'; end if;
  if not exists (select 1 from polls where id = p_poll and status = 'encerrada') then
    raise exception 'O resultado só aparece depois que o administrador encerrar a votação.';
  end if;
  return query
    select c.id, c.name, count(v.id)
    from poll_candidates c left join votes v on v.candidate_id = c.id
    where c.poll_id = p_poll
    group by c.id, c.name
    order by count(v.id) desc, c.name;
end $$;
revoke execute on function public.poll_results(uuid) from public, anon;
grant execute on function public.poll_results(uuid) to authenticated;

-- Quantas pessoas já votaram (sem parcial por candidato).
create or replace function public.poll_turnout(p_poll uuid)
returns bigint language sql stable security definer set search_path = public as $$
  select count(*) from ballots where poll_id = p_poll and auth.uid() is not null;
$$;
revoke execute on function public.poll_turnout(uuid) from public, anon;
grant execute on function public.poll_turnout(uuid) to authenticated;

-- ───────────────────────── BRINDES ─────────────────────────
create table if not exists public.gifts (
  id uuid primary key default gen_random_uuid(),
  title text not null unique,
  description text not null,
  emoji text not null default '🎁',
  is_mystery boolean not null default false,
  sort int not null default 0
);
create table if not exists public.gift_votes (
  gift_id uuid references public.gifts on delete cascade,
  user_id uuid default auth.uid() references public.profiles on delete cascade,
  primary key (gift_id, user_id)
);
alter table public.gifts enable row level security;
alter table public.gift_votes enable row level security;
create policy "brindes: leem" on public.gifts for select to authenticated using (true);
create policy "brindes: admin gerencia" on public.gifts for all using (public.is_admin()) with check (public.is_admin());
create policy "voto brinde: leem" on public.gift_votes for select to authenticated using (true);
create policy "voto brinde: votar" on public.gift_votes for insert to authenticated with check (user_id = auth.uid());
create policy "voto brinde: desfazer" on public.gift_votes for delete using (user_id = auth.uid());

-- ───────────────────────── LOG DE E-MAILS ─────────────────────────
create table if not exists public.email_log (
  id bigint generated always as identity primary key,
  to_email text not null,
  subject text not null,
  kind text not null,
  status text not null check (status in ('enviado', 'falhou', 'nao_configurado')),
  error text,
  created_at timestamptz not null default now()
);
alter table public.email_log enable row level security;
create policy "e-mails: só admin lê" on public.email_log for select using (public.is_admin());

-- ───────────────────────── PAINEL (estatísticas) ─────────────────────────
create or replace function public.dashboard_stats()
returns json language sql stable security definer set search_path = public as $$
  select case when auth.uid() is null then null else json_build_object(
    'confirmed_people', coalesce((select sum(1 + companions) from guests where status = 'confirmado'), 0),
    'total_people',     coalesce((select sum(1 + companions) from guests where status <> 'recusado'), 0),
    'raised_approved',  coalesce((select sum(amount) from contributions where status = 'aprovado'), 0),
    'raised_pending',   coalesce((select sum(amount) from contributions where status = 'pendente'), 0),
    'cart_total',       coalesce((select sum(unit_price * quantity) from drinks), 0),
    'cart_items',       coalesce((select sum(quantity) from drinks), 0),
    'participants',     (select count(*) from profiles)
  ) end;
$$;
revoke execute on function public.dashboard_stats() from public, anon;
grant execute on function public.dashboard_stats() to authenticated;

-- ───────────────────────── GATILHOS DE ATIVIDADE ─────────────────────────
create or replace function public.activity_trigger()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  case tg_table_name
    when 'drinks' then perform log_activity('bebida', coalesce(new.author_name, 'Alguém') || ' adicionou ' || new.quantity || 'x ' || new.name || ' ao carrinho 🍾');
    when 'guests' then
      if new.is_self then perform log_activity('convidado', new.name || ' entrou na lista de convidados 🥂');
      else perform log_activity('convidado', coalesce(new.author_name, 'Alguém') || ' vai levar ' || new.name || ' ✨'); end if;
    when 'songs' then perform log_activity('musica', coalesce(new.author_name, 'Alguém') || ' sugeriu ' || new.title || coalesce(' — ' || new.artist, '') || ' 🎶');
    when 'ideas' then perform log_activity('ideia', coalesce(new.author_name, 'Alguém') || ' mandou uma ideia: ' || new.title || ' 💡');
    when 'memories' then perform log_activity('memoria', coalesce(new.author_name, 'Alguém') || ' publicou uma nova memória 📸');
    when 'polls' then
      if tg_op = 'INSERT' then perform log_activity('votacao', 'Nova votação aberta: ' || new.title || ' 🗳️');
      elsif old.status = 'aberta' and new.status = 'encerrada' then perform log_activity('votacao', 'Votação encerrada: ' || new.title || ' — resultado revelado! 🏆'); end if;
    else null;
  end case;
  return new;
end $$;
create or replace trigger drinks_activity after insert on public.drinks for each row execute function public.activity_trigger();
create or replace trigger guests_activity after insert on public.guests for each row execute function public.activity_trigger();
create or replace trigger songs_activity after insert on public.songs for each row execute function public.activity_trigger();
create or replace trigger ideas_activity after insert on public.ideas for each row execute function public.activity_trigger();
create or replace trigger memories_activity after insert on public.memories for each row execute function public.activity_trigger();
create or replace trigger polls_activity after insert or update on public.polls for each row execute function public.activity_trigger();

-- ───────────────────────── AUTORIA IMUTÁVEL ─────────────────────────
-- Em qualquer UPDATE, mantém o dono e o nome do autor originais (ninguém "assina" por outra pessoa).
create or replace function public.keep_author()
returns trigger language plpgsql as $$
begin
  new.user_id := old.user_id;
  new.author_name := old.author_name;
  return new;
end $$;
create or replace trigger drinks_keep_author before update on public.drinks for each row execute function public.keep_author();
create or replace trigger guests_keep_author before update on public.guests for each row execute function public.keep_author();
create or replace trigger songs_keep_author before update on public.songs for each row execute function public.keep_author();
create or replace trigger ideas_keep_author before update on public.ideas for each row execute function public.keep_author();
create or replace trigger memories_keep_author before update on public.memories for each row execute function public.keep_author();
create or replace trigger memory_comments_keep_author before update on public.memory_comments for each row execute function public.keep_author();

-- ───────────────────────── STORAGE ─────────────────────────
-- receipts: comprovantes PIX (privado) · memories: fotos/vídeos (privado) · public-images: bebidas e fotos do site (público)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('receipts', 'receipts', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']),
  ('memories', 'memories', false, 52428800, array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/webm', 'video/quicktime']),
  ('public-images', 'public-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Cada usuário só envia arquivos para a própria pasta: <bucket>/<user_id>/arquivo
create policy "storage: enviar na própria pasta" on storage.objects for insert to authenticated with check (
  bucket_id in ('receipts', 'memories', 'public-images') and (storage.foldername(name))[1] = auth.uid()::text
);
create policy "storage: ler própria pasta privada ou admin" on storage.objects for select to authenticated using (
  bucket_id in ('receipts', 'memories') and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
);
create policy "storage: apagar própria pasta ou admin" on storage.objects for delete to authenticated using (
  bucket_id in ('receipts', 'memories', 'public-images') and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
);
