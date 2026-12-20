-- ====================================================================================
-- C · Compra da assessora com valor, correção com histórico e foto da nota
-- RASCUNHO PARA REVISAO. NAO FOI APLICADO NO BANCO REAL. Testado so no banco de teste local.
-- ====================================================================================
-- Pedido do dono (20/12): a assessora DEVE pôr o valor da compra, pode corrigir se errou, e o casal
-- vê o histórico de cada mudança. Pode anexar a foto da nota.
--
-- O que este arquivo faz:
--  1. produto.lanc_historico: cada gasto criado, mudado ou apagado deixa uma linha (quem, quando, antes, depois).
--     Vale para TODOS os gastos, de qualquer pessoa. Só o casal lê. Ninguém grava direto: só o gatilho.
--  2. lancamentos.nota_caminho: a foto da nota de uma compra "da casa" (a da feira continua na feira).
--  3. produto.compra_da_equipe_anotar(...): a assessora anota o que comprou, o valor e a foto.
--  4. produto.compra_da_equipe_corrigir(...): ela corrige o valor ou o nome de uma compra DELA, até 7 dias.
--  5. produto.minhas_compras_equipe(familia): as compras DELA dos últimos 30 dias, com o valor que ela digitou.
--     Nunca totais, limites nem compras de outra pessoa.
--  6. Feira: ninguém liga a feira a um gasto de outra família, e a assessora não religa a feira à mão.
--  7. casa_da_equipe: a assessora deixa de ver o nome das compras do casal (o casal continua vendo tudo).
--  8. Registro de uso (eventos): quem está logado só grava os tipos que o app usa.
--
-- O que NAO muda: a assessora continua sem ler gastos, limites, cartões e salários. As funções antigas
-- (produto.lancar etc.) continuam iguais; o que elas gravarem também entra no histórico.
-- COMO DESFAZER: C_desfazer.sql (mesma pasta).
-- ====================================================================================

-- 1) histórico de cada gasto ---------------------------------------------------------
create table if not exists produto.lanc_historico (
  id bigint generated always as identity primary key,
  familia_id uuid not null references produto.familias(id) on delete cascade,
  lancamento_id uuid not null,
  quem uuid,
  acao text not null check (acao in ('criou', 'mudou', 'apagou', 'voltou')),
  antes jsonb,
  depois jsonb,
  quando timestamptz not null default now()
);
create index if not exists lanc_historico_lanc_idx on produto.lanc_historico (lancamento_id, quando);
alter table produto.lanc_historico enable row level security;
revoke all on produto.lanc_historico from anon, authenticated;
grant select on produto.lanc_historico to authenticated;
drop policy if exists lanc_historico_ver on produto.lanc_historico;
create policy lanc_historico_ver on produto.lanc_historico for select to authenticated
  using (familia_id in (select produto.familias_com_papel('casal')));

create or replace function produto._lanc_foto(l produto.lancamentos) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object('valor', l.valor, 'descricao', l.descricao, 'data', l.data,
                            'envelope_id', l.envelope_id, 'cartao_id', l.cartao_id, 'apagado_em', l.apagado_em)
$$;

create or replace function produto._lanc_historico_gatilho() returns trigger
language plpgsql security definer set search_path = '' as $$
declare a text;
begin
  if tg_op = 'INSERT' then
    insert into produto.lanc_historico (familia_id, lancamento_id, quem, acao, antes, depois)
      values (new.familia_id, new.id, (select auth.uid()), 'criou', null, produto._lanc_foto(new));
    return new;
  end if;
  if produto._lanc_foto(new) is not distinct from produto._lanc_foto(old) then return new; end if;
  a := case when old.apagado_em is null and new.apagado_em is not null then 'apagou'
            when old.apagado_em is not null and new.apagado_em is null then 'voltou'
            else 'mudou' end;
  insert into produto.lanc_historico (familia_id, lancamento_id, quem, acao, antes, depois)
    values (new.familia_id, new.id, (select auth.uid()), a, produto._lanc_foto(old), produto._lanc_foto(new));
  return new;
end $$;
revoke all on function produto._lanc_historico_gatilho() from public, anon, authenticated;

drop trigger if exists lanc_historico on produto.lancamentos;
create trigger lanc_historico after insert or update on produto.lancamentos
  for each row execute function produto._lanc_historico_gatilho();

-- 2) foto da nota da compra da casa --------------------------------------------------
alter table produto.lancamentos add column if not exists nota_caminho text
  check (nota_caminho is null or char_length(nota_caminho) <= 300);
-- de propósito SEM grant de insert/update nessa coluna: só as funções abaixo gravam.

-- caminho da foto no balde "notas": {familia}/{nome}.jpg, nada de subir pasta nem outra família
create or replace function produto._nota_ok(p_familia uuid, p_caminho text) returns boolean
language sql immutable set search_path = '' as $$
  select p_caminho is null or p_caminho ~ ('^' || p_familia::text || '/[A-Za-z0-9_-]{1,80}\.jpg$')
$$;

-- envelope que recebe a compra: feira = o semanal (de preferência o da Casa); casa = o da Casa
create or replace function produto._envelope_da_compra(p_familia uuid, p_tipo text) returns uuid
language sql stable security definer set search_path = '' as $$
  select coalesce(
    case when p_tipo = 'feira' then
      (select e.id from produto.envelopes e where e.familia_id = p_familia and e.regra = 'semanal'
        order by e.casa desc, e.criado_em limit 1) end,
    (select e.id from produto.envelopes e where e.familia_id = p_familia and e.casa order by e.criado_em limit 1))
$$;
revoke all on function produto._envelope_da_compra(uuid, text) from public, anon, authenticated;

-- 3) anotar a compra -----------------------------------------------------------------
create or replace function produto.compra_da_equipe_anotar(
  familia uuid, valor numeric, descricao text, tipo text default 'casa', nota text default null, chave uuid default null)
returns json language plpgsql volatile security definer set search_path = '' as $$
declare
  f uuid := compra_da_equipe_anotar.familia;
  papel text := produto.meu_papel(f);
  hoje date := produto._hoje();
  d text := nullif(left(btrim(coalesce(descricao, '')), 60), '');
  t text := coalesce(tipo, 'casa');
  env uuid; lid uuid; fid uuid;
begin
  if papel is null or papel not in ('equipe', 'casal') then
    raise exception 'so a equipe da casa e o casal anotam compra da casa' using errcode = '42501';
  end if;
  if t not in ('feira', 'casa') then raise exception 'tipo tem que ser feira ou casa' using errcode = '22023'; end if;
  if d is null then raise exception 'Escreva o que você comprou.' using errcode = '22023'; end if;
  if valor is null or valor <= 0 or valor > 1000000 then raise exception 'Escreva o valor da compra.' using errcode = '22023'; end if;
  if not produto._nota_ok(f, nota) then raise exception 'foto da nota em lugar errado' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended('compra:' || f::text, 0));
  if chave is not null then
    select l.id into lid from produto.lancamentos l where l.familia_id = f and l.chave_cliente = chave;
    if lid is not null then return json_build_object('id', lid, 'repetido', true); end if;
  end if;
  env := produto._envelope_da_compra(f, t);
  if env is null then raise exception 'a familia nao tem o envelope da Casa' using errcode = 'P0002'; end if;
  insert into produto.lancamentos (familia_id, envelope_id, valor, data, descricao, autor, chave_cliente, nota_caminho)
    values (f, env, round(valor, 2), hoje, d, (select auth.uid()), chave, case when t = 'casa' then nota end)
    returning id into lid;
  if t = 'feira' then
    select x.id into fid from produto.feiras x where x.familia_id = f and x.semana = produto._segunda(hoje)
      order by x.criado_em limit 1;
    if fid is null then
      insert into produto.feiras (familia_id, semana, data, loja, feita_por, lancamento_id, nota_caminho)
        values (f, produto._segunda(hoje), hoje, d, (select auth.uid()), lid, nota);
    else
      -- a feira da semana sem gasto ligado recebe esta compra; a nota só entra se a feira for de hoje e não tiver nota
      update produto.feiras x set lancamento_id = coalesce(x.lancamento_id, lid),
        nota_caminho = case when x.nota_caminho is null and x.data = hoje then nota else x.nota_caminho end
        where x.id = fid;
    end if;
  end if;
  return json_build_object('id', lid, 'repetido', false);
end $$;
revoke all on function produto.compra_da_equipe_anotar(uuid, numeric, text, text, text, uuid) from public, anon;
grant execute on function produto.compra_da_equipe_anotar(uuid, numeric, text, text, text, uuid) to authenticated;

-- 4) corrigir a própria compra (até 7 dias) -----------------------------------------
create or replace function produto.compra_da_equipe_corrigir(
  lancamento uuid, valor numeric, descricao text default null, nota text default null)
returns json language plpgsql volatile security definer set search_path = '' as $$
declare l produto.lancamentos; papel text; d text := nullif(left(btrim(coalesce(descricao, '')), 60), '');
begin
  select * into l from produto.lancamentos x where x.id = compra_da_equipe_corrigir.lancamento for update;
  if l.id is null then raise exception 'compra nao encontrada' using errcode = 'P0002'; end if;
  papel := produto.meu_papel(l.familia_id);
  if papel is null or papel not in ('equipe', 'casal') or l.autor is distinct from (select auth.uid()) then
    raise exception 'so quem anotou corrige esta compra' using errcode = '42501';
  end if;
  if l.apagado_em is not null then raise exception 'compra apagada' using errcode = '22023'; end if;
  if l.criado_em < now() - interval '7 days' then
    raise exception 'Passou de 7 dias. Peça ao casal para corrigir.' using errcode = '22023';
  end if;
  if valor is null or valor <= 0 or valor > 1000000 then raise exception 'Escreva o valor da compra.' using errcode = '22023'; end if;
  if not produto._nota_ok(l.familia_id, nota) then raise exception 'foto da nota em lugar errado' using errcode = '22023'; end if;
  update produto.lancamentos x set valor = round(compra_da_equipe_corrigir.valor, 2),
    descricao = coalesce(d, x.descricao), nota_caminho = coalesce(nota, x.nota_caminho), atualizado_em = now()
    where x.id = l.id;
  return json_build_object('id', l.id, 'ok', true);
end $$;
revoke all on function produto.compra_da_equipe_corrigir(uuid, numeric, text, text) from public, anon;
grant execute on function produto.compra_da_equipe_corrigir(uuid, numeric, text, text) to authenticated;

-- 5) as compras DELA ------------------------------------------------------------------
create or replace function produto.minhas_compras_equipe(familia uuid)
returns json language plpgsql stable security definer set search_path = '' as $$
declare f uuid := minhas_compras_equipe.familia; papel text := produto.meu_papel(f);
begin
  if papel is null or papel not in ('equipe', 'casal') then
    raise exception 'so a equipe da casa e o casal' using errcode = '42501';
  end if;
  return coalesce((
    select json_agg(json_build_object(
             'id', l.id, 'data', to_char(l.data, 'YYYY-MM-DD'), 'nome', l.descricao, 'valor', l.valor,
             'tem_nota', l.nota_caminho is not null
                         or exists (select 1 from produto.feiras x where x.lancamento_id = l.id and x.nota_caminho is not null),
             'corrigido', exists (select 1 from produto.lanc_historico h where h.lancamento_id = l.id and h.acao = 'mudou'),
             'pode_corrigir', l.criado_em >= now() - interval '7 days')
           order by l.criado_em desc)
      from produto.lancamentos l
     where l.familia_id = f and l.autor = (select auth.uid()) and l.apagado_em is null
       and l.criado_em >= now() - interval '30 days'
       and l.envelope_id in (select e.id from produto.envelopes e where e.familia_id = f and (e.casa or e.regra = 'semanal'))
  ), '[]'::json);
end $$;
revoke all on function produto.minhas_compras_equipe(uuid) from public, anon;
grant execute on function produto.minhas_compras_equipe(uuid) to authenticated;

-- 6) feira: sem ligar a gasto de outra família; a assessora não religa à mão -----------
-- (o gatilho roda como quem chamou: current_user = 'authenticated' quando vem do app direto,
--  e o dono das funções quando vem de dentro de uma função como compra_da_equipe_anotar)
create or replace function produto._lanc_da_familia(p_lanc uuid, p_familia uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from produto.lancamentos l where l.id = p_lanc and l.familia_id = p_familia)
$$;
revoke all on function produto._lanc_da_familia(uuid, uuid) from public, anon;
grant execute on function produto._lanc_da_familia(uuid, uuid) to authenticated;

create or replace function produto._feira_trava() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.lancamento_id is not null and (tg_op = 'INSERT' or new.lancamento_id is distinct from old.lancamento_id)
     and not produto._lanc_da_familia(new.lancamento_id, new.familia_id) then
    raise exception 'a feira so liga a um gasto da mesma familia' using errcode = '42501';
  end if;
  if current_user = 'authenticated' and produto.meu_papel(new.familia_id) = 'equipe' then
    if (tg_op = 'UPDATE' and new.lancamento_id is distinct from old.lancamento_id)
       or (tg_op = 'INSERT' and new.lancamento_id is not null) then
      raise exception 'a equipe nao liga a feira a um gasto a mao' using errcode = '42501';
    end if;
  end if;
  if (tg_op = 'INSERT' or new.nota_caminho is distinct from old.nota_caminho)
     and not produto._nota_ok(new.familia_id, new.nota_caminho) then
    raise exception 'foto da nota em lugar errado' using errcode = '22023';
  end if;
  return new;
end $$;
drop trigger if exists feira_trava on produto.feiras;
create trigger feira_trava before insert or update on produto.feiras
  for each row execute function produto._feira_trava();

-- 7) casa_da_equipe: a assessora vê só as compras da equipe (o casal continua vendo as da Casa) ---
do $ajuste$
declare
  v_velho constant text := $q$where l.familia_id = f and e.casa and l.apagado_em is null and l.data between hoje - 6 and hoje$q$;
  v_certo constant text := $q$where l.familia_id = f and l.apagado_em is null and l.data between hoje - 6 and hoje and ((papel = 'casal' and e.casa) or (papel = 'equipe' and (e.casa or e.regra = 'semanal') and l.autor in (select m2.user_id from produto.membros m2 where m2.familia_id = f and m2.papel = 'equipe')))$q$;
  v_def text;
begin
  v_def := pg_get_functiondef('produto.casa_da_equipe(uuid)'::regprocedure);
  if position(v_certo in v_def) > 0 then raise notice 'casa_da_equipe ja estava ajustada'; return; end if;
  if position(v_velho in v_def) = 0 then
    raise exception 'trecho nao encontrado em produto.casa_da_equipe(): nada foi alterado. Mande esta mensagem.';
  end if;
  execute replace(v_def, v_velho, v_certo);
end
$ajuste$;

-- 8) registro de uso: quem está logado só grava os tipos que o app usa -----------------
create or replace function produto._eventos_trava() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user = 'authenticated' and new.tipo not in ('lancamento', 'abrir', 'lancar', 'casa_gas', 'casa_presenca') then
    raise exception 'tipo de registro desconhecido' using errcode = '23514';
  end if;
  return new;
end $$;
drop trigger if exists eventos_trava on produto.eventos;
create trigger eventos_trava before insert on produto.eventos
  for each row execute function produto._eventos_trava();
