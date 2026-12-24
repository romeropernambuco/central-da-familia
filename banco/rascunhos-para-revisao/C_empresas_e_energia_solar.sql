-- ====================================================================================
-- C · Empresas e energia solar: a ficha de cada fonte de renda e o caderno do mês
-- RASCUNHO PARA REVISAO (23/12/2026). NADA AQUI FOI APLICADO NEM TESTADO CONTRA UM BANCO.
-- Espera o "pode" do dono. Antes do banco real, rode num banco de teste ou revise linha por linha.
--
-- O que cria:
--   1. produto.fontes_de_renda        a ficha de cada fonte que NAO e aplicacao nem imovel
--                                     (empresa, energia solar ou outro).
--   2. produto.fontes_de_renda_meses  o caderno do mes: 1 linha por fonte e mes.
--   3. A tranca por familia: so o casal le; ninguem grava direto (so pelas funcoes).
--   4. As funcoes de ler e de gravar (repetir a mesma gravacao nao duplica).
--   5. A copia de seguranca (produto.exportar_familia) passa a levar as 2 tabelas.
--   6. Um autoteste numa familia de mentira, com um teste por papel, desfeito no fim.
--
-- Regras do desenho:
--   - Campo vazio (nulo) quer dizer "falta informar". Nenhum valor nasce como zero.
--   - Dinheiro guardado em centavos. Nas funcoes o valor entra e sai em reais, como no modelo.
--   - Mes no formato 'AAAA-MM'.
--   - "documento_onde" guarda so o LUGAR do documento (ex.: "pasta azul, gaveta 2").
--     Nunca o documento, numero, foto ou senha.
--   - Energia solar: a familia informa A MAO o que recebeu. A gaveta da EMPRESA (public.usina_dados)
--     e separada da familia de proposito. Este arquivo NAO le, NAO grava e NAO liga nada nela.
--
-- De onde veio o padrao (banco/migracoes/20261122081437_produto_rua_e_aluguel_em_tabelas.sql):
--   - tranca das tabelas ............ linhas 74 a 86 (politica com produto.familias_com_papel('casal'), linha 84)
--   - checagem dentro da funcao ..... linha 93 (produto.meu_papel(f) is distinct from 'casal')
--   - dono da ficha ................. linhas 127 a 129 (produto.meu_membro(f))
--   - gravar por id sem duplicar .... linhas 131 a 142 (insert ... on conflict ... do update)
--   - 1 linha por mes ............... linhas 52 a 60 e 242 a 244 (chave imovel + mes)
--   - permissao das funcoes ......... linhas 260 a 270
--   - copia de seguranca ............ linhas 273 a 293
--   - autoteste e portao ............ linhas 296 a 369
-- Diferenca para o modelo: aqui tudo e "if not exists" / "create or replace" / "drop policy if exists",
-- para o arquivo poder rodar duas vezes sem estragar. O modelo usa "create" simples.
--
-- Depende de: produto.familias, produto.membros, produto.meu_papel, produto.familias_com_papel,
-- produto.meu_membro (f_01) e produto.exportar_familia.
-- Desfazer: C_desfazer.sql
-- ====================================================================================

begin;

-- ---------- 1. A ficha de cada fonte ----------
create table if not exists produto.fontes_de_renda (
  id uuid primary key,
  familia_id uuid not null references produto.familias(id) on delete cascade,
  tipo text not null check (tipo in ('empresa', 'energia_solar', 'outro')),
  nome text not null check (char_length(btrim(nome)) between 1 and 60),
  dono_membro uuid references produto.membros(id) on delete set null,
  minha_parte numeric(5,2) check (minha_parte is null or (minha_parte > 0 and minha_parte <= 100)),
  valor_combinado_centavos bigint
    check (valor_combinado_centavos is null or valor_combinado_centavos between 0 and 100000000000),
  certa boolean not null default false,
  certa_desde date,
  dia_do_mes int check (dia_do_mes is null or dia_do_mes between 1 and 31),
  mes_inicio text check (mes_inicio is null or mes_inicio ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  mes_fim text check (mes_fim is null or mes_fim ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  documento_onde text check (documento_onde is null or char_length(documento_onde) <= 200),
  quem_mais_cuida text check (quem_mais_cuida is null or char_length(quem_mais_cuida) <= 120),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid default auth.uid(),
  constraint fontes_de_renda_certa_desde check (certa or certa_desde is null),
  constraint fontes_de_renda_inicio_fim check (mes_inicio is null or mes_fim is null or mes_fim >= mes_inicio)
);
create index if not exists fontes_de_renda_familia on produto.fontes_de_renda (familia_id);

comment on table produto.fontes_de_renda is
  'Ficha de cada fonte de renda que nao e aplicacao nem imovel (empresa, energia solar, outro). So o casal ve.';
comment on column produto.fontes_de_renda.valor_combinado_centavos is
  'Combinado por mes, em centavos. Nulo = falta informar. Nunca nasce como zero.';
comment on column produto.fontes_de_renda.minha_parte is 'Parte da familia em %. Nulo = falta informar.';
comment on column produto.fontes_de_renda.certa is 'A renda e certa? certa_desde diz desde quando.';
comment on column produto.fontes_de_renda.dia_do_mes is 'Dia do mes em que cai. Nulo = falta informar.';
comment on column produto.fontes_de_renda.documento_onde is
  'So o LUGAR onde o documento esta guardado. Nunca o documento, numero, foto ou senha.';
comment on column produto.fontes_de_renda.quem_mais_cuida is 'Quem mais sabe cuidar desta fonte, alem do dono.';

-- ---------- 2. O caderno do mes ----------
create table if not exists produto.fontes_de_renda_meses (
  fonte_id uuid not null references produto.fontes_de_renda(id) on delete cascade,
  familia_id uuid not null references produto.familias(id) on delete cascade,
  mes text not null check (mes ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  previsto_centavos bigint check (previsto_centavos is null or previsto_centavos between 0 and 100000000000),
  chegou_centavos bigint check (chegou_centavos is null or chegou_centavos between 0 and 100000000000),
  chegou_em date,
  nao_veio boolean not null default false,
  motivo text check (motivo is null or char_length(motivo) <= 200),
  -- so para energia solar (as funcoes recusam nos outros tipos)
  kwh_gerados numeric(12,2) check (kwh_gerados is null or kwh_gerados between 0 and 100000000),
  economia_luz_centavos bigint
    check (economia_luz_centavos is null or economia_luz_centavos between 0 and 100000000000),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  primary key (fonte_id, mes),
  constraint fontes_de_renda_meses_veio_ou_nao check (not (nao_veio and chegou_centavos is not null)),
  constraint fontes_de_renda_meses_dia_so_se_chegou check (chegou_em is null or chegou_centavos is not null)
);
create index if not exists fontes_de_renda_meses_familia on produto.fontes_de_renda_meses (familia_id);

comment on table produto.fontes_de_renda_meses is
  'Caderno do mes de cada fonte de renda: 1 linha por fonte e mes. So o casal ve.';
comment on column produto.fontes_de_renda_meses.chegou_centavos is 'Quanto chegou, em centavos. Nulo = ainda nao chegou.';
comment on column produto.fontes_de_renda_meses.nao_veio is 'Verdadeiro = o mes passou e o dinheiro nao veio (motivo ao lado).';
comment on column produto.fontes_de_renda_meses.kwh_gerados is 'So energia solar: kWh gerados no mes, informados a mao.';
comment on column produto.fontes_de_renda_meses.economia_luz_centavos is
  'So energia solar: quanto a conta de luz baixou no mes, em centavos, informado a mao.';

-- ---------- 3. Tranca: negado por padrao; so o casal le direto; ninguem grava direto ----------
-- Mesmo desenho do modelo (linhas 74 a 86). Quem ajuda na casa (papel 'equipe') e a pessoa da familia
-- (papel 'pessoa') nao tem politica nenhuma aqui: nao veem linha nenhuma.
do $$
declare t text;
begin
  foreach t in array array['fontes_de_renda', 'fontes_de_renda_meses'] loop
    execute format('alter table produto.%I enable row level security', t);
    execute format('revoke all on produto.%I from public, anon, authenticated', t);
    execute format('grant select on produto.%I to authenticated', t);
    execute format('grant select, insert, update, delete on produto.%I to service_role', t);
    execute format('drop policy if exists %I on produto.%I', t || '_ver', t);
    execute format($p$create policy %I on produto.%I for select to authenticated
      using (familia_id in (select produto.familias_com_papel('casal')))$p$, t || '_ver', t);
  end loop;
end $$;

-- ---------- 4. Funcoes ----------
-- Ler: as fichas da familia, cada uma com os meses dentro. Valores em reais; vazio continua vazio.
create or replace function produto.fontes_de_renda_da_familia(familia uuid)
returns json language plpgsql stable security definer set search_path = '' as $$
declare f uuid := fontes_de_renda_da_familia.familia;
begin
  if (select auth.uid()) is null or produto.meu_papel(f) is distinct from 'casal' then
    raise exception 'so o casal ve as fontes de renda' using errcode = '42501';
  end if;
  return (select coalesce(json_agg(json_build_object(
      'id', x.id, 'tipo', x.tipo, 'nome', x.nome, 'dono', x.dono_membro, 'minha_parte', x.minha_parte,
      'valor_combinado', round(x.valor_combinado_centavos / 100.0, 2),
      'certa', x.certa, 'certa_desde', x.certa_desde, 'dia_do_mes', x.dia_do_mes,
      'mes_inicio', x.mes_inicio, 'mes_fim', x.mes_fim,
      'documento_onde', x.documento_onde, 'quem_mais_cuida', x.quem_mais_cuida,
      'criado_em', x.criado_em, 'atualizado_em', x.atualizado_em,
      'meses', coalesce((select json_agg(json_build_object(
            'mes', y.mes,
            'previsto', round(y.previsto_centavos / 100.0, 2),
            'chegou', round(y.chegou_centavos / 100.0, 2),
            'chegou_em', y.chegou_em, 'nao_veio', y.nao_veio, 'motivo', y.motivo,
            'kwh_gerados', y.kwh_gerados,
            'economia_luz', round(y.economia_luz_centavos / 100.0, 2))
            order by y.mes)
          from produto.fontes_de_renda_meses y where y.fonte_id = x.id), '[]'::json))
    order by x.nome, x.criado_em), '[]'::json)
    from produto.fontes_de_renda x where x.familia_id = f);
end $$;

-- Salvar a ficha, por id: repetir a mesma gravacao nao duplica. Nao mexe nos meses.
-- Campo que nao vier no JSON fica vazio (falta informar). Dono vazio = quem esta gravando.
create or replace function produto.fonte_de_renda_gravar(familia uuid, fonte json)
returns json language plpgsql volatile security definer set search_path = '' as $$
declare
  f uuid := fonte_de_renda_gravar.familia;
  n json := fonte_de_renda_gravar.fonte;
  v_id uuid := (n->>'id')::uuid;
  v_dono uuid;
  v_certa boolean := coalesce((n->>'certa')::boolean, false);
begin
  if (select auth.uid()) is null or produto.meu_papel(f) is distinct from 'casal' then
    raise exception 'so o casal muda as fontes de renda' using errcode = '42501';
  end if;
  if v_id is null then raise exception 'fonte de renda sem id' using errcode = '22023'; end if;
  if exists (select 1 from produto.fontes_de_renda x where x.id = v_id and x.familia_id <> f) then
    raise exception 'fonte de renda de outra familia' using errcode = '42501';
  end if;
  v_dono := case when (n->>'dono') ~ '^[0-9a-f-]{36}$' then (n->>'dono')::uuid end;
  if v_dono is not null and not exists (select 1 from produto.membros x where x.id = v_dono and x.familia_id = f) then
    raise exception 'o dono tem que ser da familia' using errcode = '22023';
  end if;
  insert into produto.fontes_de_renda as x (id, familia_id, tipo, nome, dono_membro, minha_parte,
      valor_combinado_centavos, certa, certa_desde, dia_do_mes, mes_inicio, mes_fim, documento_onde, quem_mais_cuida)
  values (v_id, f, n->>'tipo', btrim(n->>'nome'), coalesce(v_dono, produto.meu_membro(f)),
          (n->>'minha_parte')::numeric,
          round((n->>'valor_combinado')::numeric * 100),
          v_certa, case when v_certa then (n->>'certa_desde')::date end,
          (n->>'dia_do_mes')::int, nullif(n->>'mes_inicio', ''), nullif(n->>'mes_fim', ''),
          nullif(btrim(n->>'documento_onde'), ''), nullif(btrim(n->>'quem_mais_cuida'), ''))
  on conflict (id) do update set
    tipo = excluded.tipo, nome = excluded.nome, dono_membro = excluded.dono_membro,
    minha_parte = excluded.minha_parte, valor_combinado_centavos = excluded.valor_combinado_centavos,
    certa = excluded.certa, certa_desde = excluded.certa_desde, dia_do_mes = excluded.dia_do_mes,
    mes_inicio = excluded.mes_inicio, mes_fim = excluded.mes_fim,
    documento_onde = excluded.documento_onde, quem_mais_cuida = excluded.quem_mais_cuida,
    atualizado_em = now(), atualizado_por = (select auth.uid())
  where x.familia_id = f;
  return json_build_object('ok', true, 'id', v_id);
end $$;

-- Apagar a ficha (os meses dela vao junto). Para o caso de ficha criada por engano.
create or replace function produto.fonte_de_renda_apagar(familia uuid, fonte uuid)
returns json language plpgsql volatile security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null or produto.meu_papel(fonte_de_renda_apagar.familia) is distinct from 'casal' then
    raise exception 'so o casal apaga fonte de renda' using errcode = '42501';
  end if;
  delete from produto.fontes_de_renda x
   where x.id = fonte_de_renda_apagar.fonte and x.familia_id = fonte_de_renda_apagar.familia;
  return json_build_object('ok', true);
end $$;

-- Marcar o mes como "chegou". 1 linha por fonte e mes: marcar 2 vezes nao soma 2 vezes.
-- valor vazio = volta para "ainda nao chegou" (serve para corrigir um toque errado).
-- previsto vazio = guarda o combinado da ficha naquele dia (e nao muda um previsto ja gravado).
-- kwh e economia_luz so para energia solar.
create or replace function produto.fonte_de_renda_mes_chegou(familia uuid, fonte uuid, no_mes text, valor numeric,
    no_dia date default null, previsto numeric default null, kwh numeric default null, economia_luz numeric default null)
returns json language plpgsql volatile security definer set search_path = '' as $$
declare
  f uuid := fonte_de_renda_mes_chegou.familia;
  v_fonte uuid := fonte_de_renda_mes_chegou.fonte;
  v_valor numeric := fonte_de_renda_mes_chegou.valor;
  v_previsto numeric := fonte_de_renda_mes_chegou.previsto;
  v_kwh numeric := fonte_de_renda_mes_chegou.kwh;
  v_luz numeric := fonte_de_renda_mes_chegou.economia_luz;
  v_tipo text;
  v_combinado bigint;
begin
  if (select auth.uid()) is null or produto.meu_papel(f) is distinct from 'casal' then
    raise exception 'so o casal muda o caderno das fontes de renda' using errcode = '42501';
  end if;
  select x.tipo, x.valor_combinado_centavos into v_tipo, v_combinado
    from produto.fontes_de_renda x where x.id = v_fonte and x.familia_id = f;
  if not found then raise exception 'fonte de renda nao encontrada' using errcode = 'P0002'; end if;
  if no_mes is null or no_mes !~ '^[0-9]{4}-(0[1-9]|1[0-2])$' then
    raise exception 'o mes tem que ser AAAA-MM' using errcode = '22023';
  end if;
  if v_valor < 0 or v_previsto < 0 or v_kwh < 0 or v_luz < 0 then
    raise exception 'valor nao pode ser negativo' using errcode = '22023';
  end if;
  if (v_kwh is not null or v_luz is not null) and v_tipo <> 'energia_solar' then
    raise exception 'kwh e economia na conta de luz sao so para energia solar' using errcode = '22023';
  end if;
  insert into produto.fontes_de_renda_meses as y (fonte_id, familia_id, mes, previsto_centavos, chegou_centavos,
      chegou_em, nao_veio, motivo, kwh_gerados, economia_luz_centavos)
  values (v_fonte, f, no_mes, coalesce(round(v_previsto * 100), v_combinado), round(v_valor * 100),
          case when v_valor is not null then no_dia end, false, null, v_kwh, round(v_luz * 100))
  on conflict (fonte_id, mes) do update set
    previsto_centavos = coalesce(round(v_previsto * 100), y.previsto_centavos),
    chegou_centavos = excluded.chegou_centavos, chegou_em = excluded.chegou_em,
    nao_veio = false, motivo = null,
    kwh_gerados = coalesce(excluded.kwh_gerados, y.kwh_gerados),
    economia_luz_centavos = coalesce(excluded.economia_luz_centavos, y.economia_luz_centavos),
    atualizado_em = now()
  where y.familia_id = f;
  return json_build_object('ok', true);
end $$;

-- Marcar o mes como "nao veio", com o motivo. Apaga o "chegou" daquele mes, se houver.
create or replace function produto.fonte_de_renda_mes_nao_veio(familia uuid, fonte uuid, no_mes text,
    por_que text default null, previsto numeric default null)
returns json language plpgsql volatile security definer set search_path = '' as $$
declare
  f uuid := fonte_de_renda_mes_nao_veio.familia;
  v_fonte uuid := fonte_de_renda_mes_nao_veio.fonte;
  v_previsto numeric := fonte_de_renda_mes_nao_veio.previsto;
  v_motivo text := nullif(left(btrim(fonte_de_renda_mes_nao_veio.por_que), 200), '');
  v_combinado bigint;
begin
  if (select auth.uid()) is null or produto.meu_papel(f) is distinct from 'casal' then
    raise exception 'so o casal muda o caderno das fontes de renda' using errcode = '42501';
  end if;
  select x.valor_combinado_centavos into v_combinado
    from produto.fontes_de_renda x where x.id = v_fonte and x.familia_id = f;
  if not found then raise exception 'fonte de renda nao encontrada' using errcode = 'P0002'; end if;
  if no_mes is null or no_mes !~ '^[0-9]{4}-(0[1-9]|1[0-2])$' then
    raise exception 'o mes tem que ser AAAA-MM' using errcode = '22023';
  end if;
  if v_previsto < 0 then raise exception 'valor nao pode ser negativo' using errcode = '22023'; end if;
  insert into produto.fontes_de_renda_meses as y (fonte_id, familia_id, mes, previsto_centavos, chegou_centavos,
      chegou_em, nao_veio, motivo)
  values (v_fonte, f, no_mes, coalesce(round(v_previsto * 100), v_combinado), null, null, true, v_motivo)
  on conflict (fonte_id, mes) do update set
    previsto_centavos = coalesce(round(v_previsto * 100), y.previsto_centavos),
    chegou_centavos = null, chegou_em = null, nao_veio = true, motivo = excluded.motivo,
    atualizado_em = now()
  where y.familia_id = f;
  return json_build_object('ok', true);
end $$;

do $$
declare fn text;
begin
  foreach fn in array array[
    'produto.fontes_de_renda_da_familia(uuid)', 'produto.fonte_de_renda_gravar(uuid, json)',
    'produto.fonte_de_renda_apagar(uuid, uuid)',
    'produto.fonte_de_renda_mes_chegou(uuid, uuid, text, numeric, date, numeric, numeric, numeric)',
    'produto.fonte_de_renda_mes_nao_veio(uuid, uuid, text, text, numeric)'] loop
    execute format('revoke all on function %s from public, anon', fn);
    execute format('grant execute on function %s to authenticated', fn);
  end loop;
end $$;

-- ---------- 5. A copia de seguranca leva as tabelas novas ----------
-- Mesmo jeito do modelo (linhas 273 a 293): troca um trecho no texto vivo de produto.exportar_familia.
-- NAO CONFIRMADO: se o trecho de 'config' ainda esta escrito assim no banco de hoje. Se nao estiver,
-- o bloco para tudo com erro e nada e gravado (melhor parar do que criar tabela fora da copia).
do $$ begin
  if (select prosrc from pg_proc where oid = 'produto.exportar_familia(uuid)'::regprocedure) like '%fontes_de_renda_meses%' then
    raise notice 'exportar_familia ja tem as fontes de renda; nada a fazer';
    return;
  end if;
  if position($a$    'config', (select coalesce(json_agg(x), '[]') from produto.config_familia x where x.familia_id = f),$a$
              in (select prosrc from pg_proc where oid = 'produto.exportar_familia(uuid)'::regprocedure)) = 0 then
    raise exception 'trecho de config nao achado em produto.exportar_familia(uuid)';
  end if;
  execute replace(pg_get_functiondef('produto.exportar_familia(uuid)'::regprocedure),
    $a$    'config', (select coalesce(json_agg(x), '[]') from produto.config_familia x where x.familia_id = f),$a$,
    $b$    'fontes_de_renda', (select coalesce(json_agg(x order by x.criado_em), '[]') from produto.fontes_de_renda x where x.familia_id = f),
    'fontes_de_renda_meses', (select coalesce(json_agg(x order by x.mes), '[]') from produto.fontes_de_renda_meses x where x.familia_id = f),
    'config', (select coalesce(json_agg(x), '[]') from produto.config_familia x where x.familia_id = f),$b$);
  if (select prosrc from pg_proc where oid = 'produto.exportar_familia(uuid)'::regprocedure) not like '%lancamento_etiquetas%' then
    raise exception 'exportar_familia perdeu as etiquetas; nada foi gravado';
  end if;
end $$;

-- ---------- 6. Autoteste numa familia de mentira, desfeito no fim (nada fica gravado) ----------
-- Valores inventados e redondos. Um teste por papel: casal, pessoa, equipe (quem ajuda na casa) e
-- alguem de fora da familia. O modelo testa so "casal" e "de fora" (linhas 340 a 351); aqui entram os 4.
-- NAO CONFIRMADO: (a) se da para criar membro 'pessoa' e 'equipe' de mentira sem esbarrar em outra trava
-- do banco de hoje; (b) se quem roda o arquivo consegue virar o papel "authenticated" para o teste da
-- leitura direta (set role). Se um dos dois falhar, o arquivo para com erro e nada e gravado.
do $$
declare
  u uuid; f uuid;
  quem uuid[] := array[gen_random_uuid(), gen_random_uuid(), gen_random_uuid()];
  rotulo text[] := array['pessoa', 'equipe', 'de fora'];
  acad uuid := gen_random_uuid(); solar uuid := gen_random_uuid();
  j json; n int; i int;
begin
  select m.user_id into u from produto.membros m where m.papel = 'casal' and m.ativo and m.user_id is not null limit 1;
  if u is null then raise notice 'sem casal no banco: autoteste pulado'; return; end if;
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
    insert into produto.familias (id, nome) values (gen_random_uuid(), 'Familia de teste fontes') returning id into f;
    insert into produto.membros (familia_id, user_id, papel, nome, ativo) values
      (f, u, 'casal', 'Teste casal', true),
      (f, quem[1], 'pessoa', 'Teste pessoa', true),
      (f, quem[2], 'equipe', 'Teste equipe', true);

    -- CASAL 1: ficha sem valor fica "falta informar" (vazio), nunca zero; gravar 2 vezes e 1 ficha so
    perform produto.fonte_de_renda_gravar(f, json_build_object('id', acad, 'tipo', 'empresa', 'nome', 'Academia de teste'));
    perform produto.fonte_de_renda_gravar(f, json_build_object('id', acad, 'tipo', 'empresa', 'nome', 'Academia de teste'));
    select count(*) into n from produto.fontes_de_renda where familia_id = f;
    if n <> 1 then raise exception 'autoteste: gravar 2 vezes devia dar 1 ficha, deu %', n; end if;
    j := produto.fontes_de_renda_da_familia(f);
    if (j->0->>'valor_combinado') is not null or (j->0->>'dia_do_mes') is not null or (j->0->>'certa')::boolean then
      raise exception 'autoteste: ficha sem valor devia ficar vazia, nao zero: %', j;
    end if;

    -- CASAL 2: combinado de 10.000 por mes; em jan chegou 9.000, marcado 2 vezes = 1 linha, centavo a centavo
    perform produto.fonte_de_renda_gravar(f, json_build_object('id', acad, 'tipo', 'empresa', 'nome', 'Academia de teste',
      'minha_parte', 50, 'valor_combinado', 10000, 'certa', true, 'certa_desde', '2028-01-01', 'dia_do_mes', 10,
      'mes_inicio', '2029-01', 'documento_onde', 'pasta de teste', 'quem_mais_cuida', 'pessoa de teste'));
    perform produto.fonte_de_renda_mes_chegou(f, acad, '2029-01', 9000, date '2029-01-12');
    perform produto.fonte_de_renda_mes_chegou(f, acad, '2029-01', 9000, date '2029-01-12');
    select count(*) into n from produto.fontes_de_renda_meses
     where fonte_id = acad and mes = '2029-01' and previsto_centavos = 1000000 and chegou_centavos = 900000
       and chegou_em = date '2029-01-12' and not nao_veio;
    if n <> 1 then raise exception 'autoteste: jan devia ser 1 linha (previsto 10.000, chegou 9.000), achei %', n; end if;

    -- CASAL 3: fev nao veio (com motivo); depois chegou: a linha e a mesma e o "nao veio" sai
    perform produto.fonte_de_renda_mes_nao_veio(f, acad, '2029-02', 'mes fraco de teste');
    select count(*) into n from produto.fontes_de_renda_meses
     where fonte_id = acad and mes = '2029-02' and nao_veio and chegou_centavos is null and motivo = 'mes fraco de teste';
    if n <> 1 then raise exception 'autoteste: fev devia estar como nao veio, com motivo'; end if;
    perform produto.fonte_de_renda_mes_chegou(f, acad, '2029-02', 10000);
    select count(*) into n from produto.fontes_de_renda_meses where fonte_id = acad;
    if n <> 2 then raise exception 'autoteste: a academia devia ter 2 meses, tem %', n; end if;
    select count(*) into n from produto.fontes_de_renda_meses
     where fonte_id = acad and mes = '2029-02' and not nao_veio and chegou_centavos = 1000000 and motivo is null;
    if n <> 1 then raise exception 'autoteste: fev devia ter virado chegou 10.000'; end if;

    -- CASAL 4: kWh em empresa e recusado; em energia solar entra
    begin
      perform produto.fonte_de_renda_mes_chegou(f, acad, '2029-03', 10000, null, null, 5000, null);
      raise exception 'autoteste: empresa aceitou kWh';
    exception when invalid_parameter_value then null;
    end;
    perform produto.fonte_de_renda_gravar(f, json_build_object('id', solar, 'tipo', 'energia_solar', 'nome', 'Solar de teste'));
    perform produto.fonte_de_renda_mes_chegou(f, solar, '2029-01', 2000, date '2029-01-20', null, 5000, 300);
    select count(*) into n from produto.fontes_de_renda_meses
     where fonte_id = solar and mes = '2029-01' and chegou_centavos = 200000 and previsto_centavos is null
       and kwh_gerados = 5000 and economia_luz_centavos = 30000;
    if n <> 1 then raise exception 'autoteste: o mes da energia solar nao gravou como esperado'; end if;

    -- CASAL 5: le direto as proprias linhas, mas NAO grava direto (so pelas funcoes)
    perform set_config('role', 'authenticated', true);
    select count(*) into n from produto.fontes_de_renda x where x.familia_id = f;
    begin
      insert into produto.fontes_de_renda (id, familia_id, tipo, nome) values (gen_random_uuid(), f, 'outro', 'direto');
      perform set_config('role', 'none', true);
      raise exception 'autoteste: o casal gravou direto na tabela';
    exception when insufficient_privilege then null;
    end;
    perform set_config('role', 'none', true);
    if n <> 2 then raise exception 'autoteste: o casal devia ler 2 fichas direto, leu %', n; end if;

    -- PESSOA, EQUIPE e DE FORA: nao leem pela funcao, nao gravam, e a leitura direta devolve zero linha
    for i in 1..3 loop
      perform set_config('request.jwt.claims', json_build_object('sub', quem[i], 'role', 'authenticated')::text, true);
      begin
        perform produto.fontes_de_renda_da_familia(f);
        raise exception 'autoteste: % viu as fontes de renda', rotulo[i];
      exception when insufficient_privilege then null;
      end;
      begin
        perform produto.fonte_de_renda_gravar(f, json_build_object('id', gen_random_uuid(), 'tipo', 'outro', 'nome', 'x'));
        raise exception 'autoteste: % gravou ficha', rotulo[i];
      exception when insufficient_privilege then null;
      end;
      begin
        perform produto.fonte_de_renda_mes_chegou(f, acad, '2029-04', 1);
        raise exception 'autoteste: % marcou mes como chegou', rotulo[i];
      exception when insufficient_privilege then null;
      end;
      begin
        perform produto.fonte_de_renda_mes_nao_veio(f, acad, '2029-04');
        raise exception 'autoteste: % marcou mes como nao veio', rotulo[i];
      exception when insufficient_privilege then null;
      end;
      begin
        perform produto.fonte_de_renda_apagar(f, acad);
        raise exception 'autoteste: % apagou ficha', rotulo[i];
      exception when insufficient_privilege then null;
      end;
      perform set_config('role', 'authenticated', true);
      select (select count(*) from produto.fontes_de_renda x where x.familia_id = f)
           + (select count(*) from produto.fontes_de_renda_meses y where y.familia_id = f) into n;
      perform set_config('role', 'none', true);
      if n <> 0 then raise exception 'autoteste: % leu % linha(s) direto da tabela', rotulo[i], n; end if;
    end loop;

    raise exception 'autoteste_ok';
  exception when raise_exception then
    if sqlerrm <> 'autoteste_ok' then raise; end if;
  end;
  perform set_config('request.jwt.claims', '', true);
end $$;

-- portao: todos os testes do banco continuam 100% ok (igual ao modelo, linhas 359 a 369)
do $$
declare t text; n int;
begin
  foreach t in array array['teste_vazamento','teste_contas_casos','teste_guardado','teste_escritorio','teste_tranca_f','teste_futuro_ir'] loop
    if to_regprocedure('produto.' || t || '()') is not null then
      execute format('select count(*) from produto.%I() where not ok', t) into n;
      if n > 0 then raise exception 'fontes_de_renda: % tem % caso(s) falhando; nada foi gravado', t, n; end if;
    end if;
  end loop;
end $$;

commit;
