-- ====================================================================================
-- C · DESFAZER: tira as fontes de renda (empresas e energia solar) e o caderno do mes delas
-- RASCUNHO PARA REVISAO (23/12/2026). NAO FOI APLICADO NEM TESTADO EM NENHUM BANCO.
--
-- ATENCAO, ISTO APAGA DADO E NAO TEM VOLTA:
--   - todas as fichas de produto.fontes_de_renda (empresas, energia solar e outras);
--   - todos os meses de produto.fontes_de_renda_meses (o que chegou, o que nao veio, kWh, economia).
-- Baixe a copia de seguranca ANTES de rodar. Depois deste arquivo a copia nao leva mais essas tabelas.
-- O app nao pode mais chamar as 5 funcoes abaixo: tire do ar a tela que usa, antes.
-- Nao mexe em mais nada: aplicacoes, imoveis, dinheiro na rua e public.usina_dados ficam como estao.
-- Pode rodar duas vezes sem estragar.
-- ====================================================================================

begin;

-- 1. A copia de seguranca deixa de citar as tabelas (antes de apaga-las, senao a copia quebra).
do $$ begin
  if to_regprocedure('produto.exportar_familia(uuid)') is null then
    raise notice 'produto.exportar_familia nao existe; nada a fazer nela';
    return;
  end if;
  if (select prosrc from pg_proc where oid = 'produto.exportar_familia(uuid)'::regprocedure) not like '%fontes_de_renda%' then
    raise notice 'exportar_familia ja nao cita as fontes de renda; nada a fazer';
    return;
  end if;
  execute replace(pg_get_functiondef('produto.exportar_familia(uuid)'::regprocedure),
    $b$    'fontes_de_renda', (select coalesce(json_agg(x order by x.criado_em), '[]') from produto.fontes_de_renda x where x.familia_id = f),
    'fontes_de_renda_meses', (select coalesce(json_agg(x order by x.mes), '[]') from produto.fontes_de_renda_meses x where x.familia_id = f),
    'config', (select coalesce(json_agg(x), '[]') from produto.config_familia x where x.familia_id = f),$b$,
    $a$    'config', (select coalesce(json_agg(x), '[]') from produto.config_familia x where x.familia_id = f),$a$);
  if (select prosrc from pg_proc where oid = 'produto.exportar_familia(uuid)'::regprocedure) like '%fontes_de_renda%' then
    raise exception 'exportar_familia ainda cita as fontes de renda (o texto mudou); nada foi apagado';
  end if;
  if (select prosrc from pg_proc where oid = 'produto.exportar_familia(uuid)'::regprocedure) not like '%lancamento_etiquetas%' then
    raise exception 'exportar_familia perdeu as etiquetas; nada foi apagado';
  end if;
end $$;

-- 2. As funcoes.
drop function if exists produto.fontes_de_renda_da_familia(uuid);
drop function if exists produto.fonte_de_renda_gravar(uuid, json);
drop function if exists produto.fonte_de_renda_apagar(uuid, uuid);
drop function if exists produto.fonte_de_renda_mes_chegou(uuid, uuid, text, numeric, date, numeric, numeric, numeric);
drop function if exists produto.fonte_de_renda_mes_nao_veio(uuid, uuid, text, text, numeric);

-- 3. As tabelas (as regras de acesso e os indices vao junto). AQUI O DADO E APAGADO.
drop table if exists produto.fontes_de_renda_meses;
drop table if exists produto.fontes_de_renda;

commit;
