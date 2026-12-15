-- Forma de pagamento (15/12/2026, teste no celular): quem anota diz se foi Pix ou dinheiro em espécie.
-- Cartão continua no cartao_id (com parcelas). Vazio = não informado (lançamentos antigos).
-- Quem pode mudar: as mesmas regras de "lanc_mudar" (só quem lançou, no limite em que escreve).
alter table produto.lancamentos add column if not exists forma text
  constraint lancamentos_forma_valida check (forma is null or forma in ('pix', 'especie'));

grant update (forma) on produto.lancamentos to authenticated;

comment on column produto.lancamentos.forma is
  'Sem cartão: pix ou especie, escolhido por quem anotou. Vazio: não informado.';
