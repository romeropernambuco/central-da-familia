-- desfaz 20261215160000_produto_forma_de_pagamento.sql
revoke update (forma) on produto.lancamentos from authenticated;
alter table produto.lancamentos drop column if exists forma;
