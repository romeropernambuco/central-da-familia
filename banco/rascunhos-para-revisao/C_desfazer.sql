-- Desfaz C_compra_da_equipe.sql. RASCUNHO PARA REVISAO.
-- ATENÇÃO: apaga o histórico de mudanças gravado desde que o C entrou, e as fotos ligadas pela coluna
-- lancamentos.nota_caminho deixam de aparecer (os arquivos continuam no balde "notas").

drop trigger if exists eventos_trava on produto.eventos;
drop function if exists produto._eventos_trava();

drop trigger if exists feira_trava on produto.feiras;
drop function if exists produto._feira_trava();
drop function if exists produto._lanc_da_familia(uuid, uuid);

drop function if exists produto.minhas_compras_equipe(uuid);
drop function if exists produto.compra_da_equipe_corrigir(uuid, numeric, text, text);
drop function if exists produto.compra_da_equipe_anotar(uuid, numeric, text, text, text, uuid);
drop function if exists produto._envelope_da_compra(uuid, text);
drop function if exists produto._nota_ok(uuid, text);

drop trigger if exists lanc_historico on produto.lancamentos;
drop function if exists produto._lanc_historico_gatilho();
drop function if exists produto._lanc_foto(produto.lancamentos);
drop table if exists produto.lanc_historico;
alter table produto.lancamentos drop column if exists nota_caminho;

do $volta$
declare
  v_certo constant text := $q$where l.familia_id = f and e.casa and l.apagado_em is null and l.data between hoje - 6 and hoje$q$;
  v_novo constant text := $q$where l.familia_id = f and l.apagado_em is null and l.data between hoje - 6 and hoje and ((papel = 'casal' and e.casa) or (papel = 'equipe' and (e.casa or e.regra = 'semanal') and l.autor in (select m2.user_id from produto.membros m2 where m2.familia_id = f and m2.papel = 'equipe')))$q$;
  v_def text := pg_get_functiondef('produto.casa_da_equipe(uuid)'::regprocedure);
begin
  if position(v_novo in v_def) > 0 then execute replace(v_def, v_novo, v_certo); end if;
end
$volta$;
