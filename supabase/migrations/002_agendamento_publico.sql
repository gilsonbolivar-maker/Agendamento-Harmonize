begin;

create extension if not exists pgcrypto;

create table if not exists public.clinica_solicitacoes (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (char_length(nome) between 3 and 120),
  telefone text not null check (telefone ~ '^(1[1-9]|2[12478]|3[1-578]|4[1-9]|5[1345]|6[1-9]|7[134579]|8[1-9]|9[1-9])([2-5][0-9]{7}|9[0-9]{8})$'),
  servico_id bigint not null references public.clinica_servicos(id),
  inicio timestamptz not null,
  fim timestamptz not null check (fim > inicio),
  observacao text check (char_length(observacao) <= 500),
  consentimento_em timestamptz not null,
  status text not null default 'pendente' check (status in ('pendente','confirmada','recusada','expirada')),
  motivo_recusa text,
  criado_em timestamptz not null default now(),
  decidido_em timestamptz,
  ip_hash bytea,
  constraint clinica_solicitacoes_pendentes_sem_conflito
    exclude using gist (tstzrange(inicio, fim, '[)') with &&) where (status = 'pendente')
);

create index if not exists clinica_solicitacoes_inicio_idx on public.clinica_solicitacoes (inicio);
create index if not exists clinica_solicitacoes_status_idx on public.clinica_solicitacoes (status);
create index if not exists clinica_solicitacoes_telefone_idx on public.clinica_solicitacoes (telefone, criado_em);
create index if not exists clinica_solicitacoes_criado_idx on public.clinica_solicitacoes (criado_em);
create index if not exists clinica_solicitacoes_ip_idx on public.clinica_solicitacoes (ip_hash, criado_em)
  where ip_hash is not null;

alter table public.clinica_solicitacoes enable row level security;
revoke all on table public.clinica_solicitacoes from public, anon, authenticated;
grant select (id, nome, telefone, servico_id, inicio, fim, observacao, consentimento_em,
  status, motivo_recusa, criado_em, decidido_em) on public.clinica_solicitacoes to authenticated;
drop policy if exists solicitacoes_equipe_leitura on public.clinica_solicitacoes;
create policy solicitacoes_equipe_leitura on public.clinica_solicitacoes for select to authenticated
  using ((select public.harmonize_papel()) in ('dentista','assistente'));

-- Segredo local para o hash. Nenhum cliente tem acesso à tabela.
create table if not exists public.clinica_agenda_segredo (
  id boolean primary key default true check (id),
  sal uuid not null default gen_random_uuid()
);
alter table public.clinica_agenda_segredo enable row level security;
revoke all on table public.clinica_agenda_segredo from public, anon, authenticated;
insert into public.clinica_agenda_segredo (id) values (true) on conflict (id) do nothing;

-- Interna. Devolve expediente validado ou nenhuma linha se a configuração for inválida.
create or replace function public.agenda_expediente()
returns table (abre time, fecha time, passo integer, dias jsonb)
language plpgsql stable security definer set search_path = ''
as $$
declare
  cfg jsonb;
begin
  select dados into cfg from public.clinica_configuracao where id = 1;
  abre := coalesce((cfg->>'abre')::time, time '08:00');
  fecha := coalesce((cfg->>'fecha')::time, time '18:00');
  passo := coalesce((cfg->>'intervaloMin')::integer, 30);
  dias := coalesce(nullif(cfg->'diasAtendimento', 'null'::jsonb), '[1,2,3,4,5,6]'::jsonb);
  if abre < fecha and fecha < time '24:00' and passo between 5 and 1440
    and extract(second from abre) = 0 and jsonb_typeof(dias) = 'array' then
    return next;
  end if;
exception when invalid_text_representation or datetime_field_overflow or invalid_datetime_format or numeric_value_out_of_range then
  return;
end;
$$;

-- Anon. Devolve identificador, nome, área e duração dos procedimentos ativos.
create or replace function public.agenda_procedimentos()
returns table (id bigint, nome text, area text, duracao_min integer)
language sql stable security definer set search_path = ''
as $$
  select s.id, s.nome::text, s.area::text, s.duracao_min from public.clinica_servicos s
  where s.ativo and s.duracao_min between 1 and 1440 order by s.nome, s.id;
$$;

-- Anon. Dias de atendimento dos próximos 30 dias (inclusive lotados). Nome próprio
-- para evitar sobrecarga no PostgREST. A contenção jsonb exige um array à direita.
create or replace function public.agenda_dias()
returns table (data date)
language sql stable security definer set search_path = ''
as $$
  select hoje.dia + n
  from (select (now() at time zone 'America/Bahia')::date as dia) hoje
  cross join generate_series(0, 29) as n
  cross join public.agenda_expediente() e
  where extract(dow from hoje.dia + n) <> 0
    and e.dias @> jsonb_build_array(extract(dow from hoje.dia + n)::integer)
  order by n;
$$;

-- Anon. Devolve somente HH:MM disponíveis, com intervalos semiabertos.
create or replace function public.agenda_horarios_livres(p_data date, p_servico_id bigint)
returns table (hora text)
language sql stable security definer set search_path = ''
as $$
  with candidatos as (
    select h.local, h.local at time zone 'America/Bahia' as inicio,
      (h.local + make_interval(mins => s.duracao_min)) at time zone 'America/Bahia' as fim
    from public.clinica_servicos s
    cross join public.agenda_expediente() e
    cross join lateral generate_series(
      case when p_data between (now() at time zone 'America/Bahia')::date and date '9999-12-31'
           then p_data + e.abre end,
      case when p_data between (now() at time zone 'America/Bahia')::date and date '9999-12-31'
           then p_data + e.fecha - make_interval(mins => s.duracao_min) end,
      make_interval(mins => e.passo)
    ) as h(local)
    where s.id = p_servico_id and s.ativo and s.duracao_min between 1 and 1440
      and extract(dow from h.local) <> 0
      and e.dias @> jsonb_build_array(extract(dow from h.local)::integer)
  )
  select to_char(c.local, 'HH24:MI') from candidatos c
  where c.inicio > now()
    and not exists (select 1 from public.clinica_marcacoes m
      where m.status::text is distinct from 'cancelado' and m.inicio < c.fim and m.fim > c.inicio)
    and not exists (select 1 from public.clinica_bloqueios b
      where b.inicio < c.fim and b.fim > c.inicio)
    and not exists (select 1 from public.clinica_solicitacoes r
      where r.status = 'pendente' and r.inicio < c.fim and r.fim > c.inicio)
  order by c.inicio;
$$;

-- Anon. Devolve true no aceite, inclusive para o honeypot, sem identificadores.
create or replace function public.agenda_solicitar(
  p_nome text, p_telefone text, p_data date, p_hora text, p_servico_id bigint,
  p_observacao text, p_consentimento boolean, p_honeypot text
)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  nome_limpo text := btrim(p_nome);
  telefone_limpo text;
  observacao_limpa text := nullif(btrim(p_observacao), '');
  ip inet;
  resumo_ip bytea;
  inicio_pedido timestamptz;
  duracao integer;
  recebido_em timestamptz;
begin
  if coalesce(p_honeypot, '') <> '' then return true; end if;
  if p_telefone ~ '^\+?[0-9() .-]{10,24}$' then
    telefone_limpo := regexp_replace(p_telefone, '[^0-9]', '', 'g');
    if char_length(telefone_limpo) in (12, 13) and left(telefone_limpo, 2) = '55' then
      telefone_limpo := substr(telefone_limpo, 3);
    elsif left(p_telefone, 1) = '+' then
      telefone_limpo := null;
    end if;
  end if;

  if nome_limpo is null or char_length(nome_limpo) not between 3 and 120
    or nome_limpo ~ '[[:cntrl:]]' or nome_limpo !~ '[^[:space:]]'
    or telefone_limpo is null or telefone_limpo !~ '^(1[1-9]|2[12478]|3[1-578]|4[1-9]|5[1345]|6[1-9]|7[134579]|8[1-9]|9[1-9])([2-5][0-9]{7}|9[0-9]{8})$'
    or char_length(observacao_limpa) > 500 or p_consentimento is distinct from true
    or p_data is null or p_hora is null or p_hora !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
    or p_servico_id is null then
    raise exception using errcode = 'P0001', message = 'Confira os dados da solicitação.';
  end if;

  -- Preferir um único IP de proxy; no Supabase costuma vir em x-forwarded-for.
  begin
    ip := nullif(btrim(coalesce(
      nullif(current_setting('request.headers', true)::jsonb->>'x-real-ip', ''),
      split_part(coalesce(current_setting('request.headers', true)::jsonb->>'cf-connecting-ip', ''), ',', 1),
      split_part(coalesce(current_setting('request.headers', true)::jsonb->>'x-forwarded-for', ''), ',', 1)
    )), '')::inet;
  exception when invalid_text_representation then
    ip := null;
  end;
  if ip is not null then
    select sha256(convert_to(s.sal::text || ':' || host(ip), 'UTF8')) into resumo_ip
    from public.clinica_agenda_segredo s where s.id;
  end if;

  -- Mesma trava da agenda privada. Serializa intervalos e limites de volume.
  perform pg_advisory_xact_lock(73457001);
  update public.clinica_trava_agenda set versao = not versao where id;
  recebido_em := clock_timestamp();

  if (select count(*) from public.clinica_solicitacoes
        where telefone = telefone_limpo and criado_em > recebido_em - interval '24 hours') >= 3
    or (resumo_ip is not null and (select count(*) from public.clinica_solicitacoes
        where ip_hash = resumo_ip and criado_em > recebido_em - interval '1 hour') >= 8) then
    raise exception using errcode = 'P0001', message = 'Não foi possível enviar a solicitação. Tente novamente mais tarde.';
  end if;

  select s.duracao_min into duracao from public.clinica_servicos s
    where s.id = p_servico_id and s.ativo for share;
  if found and exists (select 1 from public.agenda_horarios_livres(p_data, p_servico_id) h where h.hora = p_hora) then
    inicio_pedido := (p_data + p_hora::time) at time zone 'America/Bahia';
  end if;
  if inicio_pedido is null or inicio_pedido <= clock_timestamp() then
    raise exception using errcode = 'P0001', message = 'Esse horário ficou indisponível. Escolha outro horário.';
  end if;

  insert into public.clinica_solicitacoes
    (nome, telefone, servico_id, inicio, fim, observacao, consentimento_em, criado_em, ip_hash)
  values
    (nome_limpo, telefone_limpo, p_servico_id, inicio_pedido, inicio_pedido + make_interval(mins => duracao),
     observacao_limpa, recebido_em, recebido_em, resumo_ip);
  return true;
exception when exclusion_violation then
  raise exception using errcode = 'P0001', message = 'Esse horário ficou indisponível. Escolha outro horário.';
when serialization_failure or foreign_key_violation or check_violation then
  raise exception using errcode = 'P0001', message = 'Não foi possível enviar a solicitação. Atualize os horários e tente novamente.';
end;
$$;

-- Equipe autenticada. Pendentes, ou também as decididas dos últimos 7 dias.
create or replace function public.harmonize_listar_solicitacoes(p_incluir_decididas boolean default false)
returns table (
  id uuid, nome text, telefone text, servico_id bigint, procedimento text,
  inicio timestamptz, fim timestamptz, observacao text, status text,
  motivo_recusa text, criado_em timestamptz, decidido_em timestamptz
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if coalesce(public.harmonize_papel(), '') not in ('dentista','assistente') then
    raise insufficient_privilege;
  end if;
  return query
    select r.id, r.nome, r.telefone, r.servico_id, s.nome::text, r.inicio, r.fim, r.observacao,
      r.status, r.motivo_recusa, r.criado_em, r.decidido_em
    from public.clinica_solicitacoes r join public.clinica_servicos s on s.id = r.servico_id
    where r.status = 'pendente'
      or (p_incluir_decididas and r.decidido_em >= now() - interval '7 days')
    order by case when r.status = 'pendente' then 0 else 1 end, r.inicio, r.id;
end;
$$;

-- Equipe autenticada. Confirma atomicamente e devolve o ID da marcação.
create or replace function public.harmonize_confirmar_solicitacao(p_id uuid)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  pedido public.clinica_solicitacoes%rowtype;
  paciente uuid;
  pacientes uuid[];
  marcacao uuid := gen_random_uuid();
  duracao integer;
begin
  if coalesce(public.harmonize_papel(), '') not in ('dentista','assistente') then
    raise insufficient_privilege;
  end if;
  perform pg_advisory_xact_lock(73457001);
  select * into pedido from public.clinica_solicitacoes
    where id = p_id and status = 'pendente' for update;
  if not found then raise exception 'Solicitação pendente não encontrada.'; end if;
  if pedido.inicio <= clock_timestamp() then raise exception 'O horário solicitado já passou.'; end if;
  select s.duracao_min into duracao from public.clinica_servicos s
    where s.id = pedido.servico_id and s.ativo for share;
  if not found or duracao is null or pedido.fim <> pedido.inicio + make_interval(mins => duracao) then
    raise exception 'O procedimento foi alterado. Recuse o pedido e combine um novo horário.';
  end if;

  -- Normaliza cadastros antigos com máscara ou DDI. Ambiguidade exige revisão.
  pacientes := array(
    select p.id from public.clinica_pacientes p
    where p.nome <> 'Paciente anonimizado'
      and regexp_replace(p.telefone, '[^0-9]', '', 'g') in (pedido.telefone, '55' || pedido.telefone)
    order by p.id
    limit 2
    for share
  );
  if cardinality(pacientes) > 1 then
    raise exception 'Há mais de um cadastro com esse telefone. Revise os cadastros antes de confirmar.';
  end if;
  paciente := pacientes[1];
  if paciente is null then
    paciente := gen_random_uuid();
    insert into public.clinica_pacientes (id, nome, telefone)
      values (paciente, pedido.nome, pedido.telefone);
  end if;
  insert into public.clinica_marcacoes (id, paciente_id, servico_id, inicio, fim, observacao, status)
    values (marcacao, paciente, pedido.servico_id, pedido.inicio, pedido.fim, pedido.observacao, 'marcado');
  update public.clinica_solicitacoes set status = 'confirmada', decidido_em = clock_timestamp() where id = p_id;
  return marcacao;
exception when exclusion_violation then
  raise exception 'O horário conflita com uma marcação ou bloqueio. Atualize a agenda antes de decidir.';
end;
$$;

-- Equipe autenticada. Recusa uma pendente e devolve void.
create or replace function public.harmonize_recusar_solicitacao(p_id uuid, p_motivo text default null)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if coalesce(public.harmonize_papel(), '') not in ('dentista','assistente') then
    raise insufficient_privilege;
  end if;
  if char_length(btrim(p_motivo)) > 500 then raise exception 'Use até 500 caracteres no motivo.'; end if;
  perform pg_advisory_xact_lock(73457001);
  update public.clinica_solicitacoes
    set status = 'recusada', decidido_em = clock_timestamp(), motivo_recusa = nullif(btrim(p_motivo), '')
    where id = p_id and status = 'pendente';
  if not found then raise exception 'Solicitação pendente não encontrada.'; end if;
end;
$$;

revoke all on function public.agenda_expediente() from public, anon, authenticated;
revoke all on function public.agenda_procedimentos() from public, anon, authenticated;
revoke all on function public.agenda_dias() from public, anon, authenticated;
revoke all on function public.agenda_horarios_livres(date, bigint) from public, anon, authenticated;
revoke all on function public.agenda_solicitar(text, text, date, text, bigint, text, boolean, text) from public, anon, authenticated;
revoke all on function public.harmonize_listar_solicitacoes(boolean) from public, anon, authenticated;
revoke all on function public.harmonize_confirmar_solicitacao(uuid) from public, anon, authenticated;
revoke all on function public.harmonize_recusar_solicitacao(uuid, text) from public, anon, authenticated;

grant execute on function public.agenda_procedimentos() to anon, authenticated;
grant execute on function public.agenda_dias() to anon, authenticated;
grant execute on function public.agenda_horarios_livres(date, bigint) to anon, authenticated;
grant execute on function public.agenda_solicitar(text, text, date, text, bigint, text, boolean, text) to anon, authenticated;
grant execute on function public.harmonize_listar_solicitacoes(boolean) to authenticated;
grant execute on function public.harmonize_confirmar_solicitacao(uuid) to authenticated;
grant execute on function public.harmonize_recusar_solicitacao(uuid, text) to authenticated;

commit;
