// O que o app espera do banco. Os nomes seguem CONTRATO.md (schema `produto`).
import type { ContaEtiqueta, ContaSimulacao } from '../lib/etiquetas'

export type Papel = 'casal' | 'pessoa' | 'equipe'

export interface FamiliaMinha {
  id: string
  nome: string
  papel: Papel
  membroNome: string
  envelopeId: string | null
  /** id em membros de quem entrou (pra saber o que é dele: cartão, aplicação) */ membroId?: string | null
}

export interface Sessao {
  userId: string
  email: string | null
  familias: FamiliaMinha[]
  dono: boolean
  /** Entrou pelo link do e-mail e ainda não criou a senha. */
  precisaSenha?: boolean
}

export interface LinhaExplicacao {
  linha: string
  valor: number
}

export interface Envelope {
  id: string
  nome: string
  regra: 'mensal' | 'diario' | 'semanal'
  limite_mes: number
  gasto_mes: number
  livre: number
  valor_dia?: number
  teto_semana?: number
  gasto_semana?: number
  casa?: boolean
  /** Limite mensal digitado pelo casal (no semanal, limite_mes é o teto × segundas do mês). */
  limite_base?: number
  /** Colchão combinado deste envelope (envelopes.colchao). */
  colchao_meta?: number
  /* Vêm do banco (_resumo/_diario); o modo exemplo agora manda igual (R0). */
  /** O que ainda pode gastar hoje neste envelope (nunca menor que 0). */
  hoje?: number
  gasto_hoje?: number
  /** O dia inteiro de hoje, antes do gasto de hoje (banco: _diario.valor_dia). */
  valor_dia_inteiro?: number
  /** Saldo do mês depois do gasto de hoje (pode ser negativo: aí "fica devendo"). */
  ate_fim_mes?: number
  peso_fds?: number
  /** Quanto o mês passado passou do combinado e saiu deste mês. */
  falta_mes_anterior?: number
  /** Parcelas de compras antigas que caem neste mês (já descontadas). */
  parcelas_mes?: number
  /** Valor do dia de amanhã se nada mais for gasto hoje (só no "por dia"). */
  amanha?: number | null
  /** Quanto ainda dá pra gastar de hoje até domingo (só no "por dia"). */
  ate_domingo?: number
  /** Gasto desde segunda (só no "por dia"). */
  gasto_semana_dia?: number
  /* Rodada 2 (modo exemplo; no banco precisa de campo novo no _resumo) */
  /** Parcelas e compras grandes de 1 vez neste mês: contam 1 vez na projeção, fora do ritmo do dia. */
  pontual_mes?: number
  /** Parte de gasto_semana_dia que é compra grande ou parcela. */
  pontual_semana?: number
  /** L2 "Por que mudou?": o valor do dia de ontem e o que mexeu nele. */
  mudou?: { ontem: number; motivo: string } | null
  /** Quanto o mês passado passou (pra a frase da virada: "Dezembro começa com R$ X"). */
  mes_anterior?: { mes: string; gasto: number; limite: number } | null
  /** Parcelas de compras já feitas que caem no mês que vem (E3, conserto 2: a virada avisa antes). */
  parcelas_mes_que_vem?: number
  /** E2 (regra nova, 13/11): de quem é (nome); null = da família (Casa ou limite sem dono). */
  dono?: string | null
  /** C1 (revisão E2/E3): id em membros do dono (o banco manda dono: {membro_id, nome}). A tela trava pelo id, nunca pelo nome. */
  dono_id?: string | null
  /** C3: papel do dono (o limite de uma pessoa da família, ex.: a filha, é combinado com os pais) */
  dono_papel?: Papel | null
  /** E2: quem olha pode lançar e mexer aqui (o seu, a Casa e o sem dono). O do outro é só pra ler. */
  escreve?: boolean
}

export interface ResumoHoje {
  pode_gastar_hoje: number
  livre_mes: number
  colchao: number
  dias_restantes: number
  envelopes: Envelope[]
  explicacao: LinhaExplicacao[]
  /** Equipe da casa: o banco manda só o nome dos envelopes da Casa, sem nenhum número de dinheiro. */
  so_nomes?: boolean
  /** R1: soma dos limites dos outros (sem detalhe), pra o Planejamento fechar a conta com a renda do casal. */
  limites_outros?: number
  /** Rodada 2: placar do casal "se continuar assim" (só o que vem pela frente, sem item de ninguém). E3: `gasto` = já gasto no mês. */
  placar_casal?: { nome: string; fecha: number; limite: number; eu: boolean; gasto?: number }[]
}

export interface Lancamento {
  id: string
  envelope_id: string
  cartao_id: string | null
  valor: number
  data: string
  descricao: string | null
  apagado_em: string | null
  criado_em: string
  /** Compra no cartão em N vezes (1 = à vista). */
  parcelas?: number
  /** Linha que é só a parcela de uma compra de outro mês (não dá pra apagar sozinha). */
  parcela?: { n: number; de: number; compra: string }
  /** Membro que lançou. */
  autor?: string
  /** Membro que pagou, somente quando informado. */
  pago_por?: string | null
  /** Sem cartão: Pix ou dinheiro em espécie (15/12). Vazio: não informado. */
  forma?: 'pix' | 'especie' | null
  /** Tipo escolhido por quem anotou (24/11: "Mercado", "Saúde"...). Sem ele, o app adivinha pelo nome. */
  tipo?: string | null
  /** E2: quem olha pode corrigir e apagar (lançou e o limite é dele ou da Casa). Sem o campo: a tela decide pelo limite. */
  meu?: boolean
  /** Gasto em moeda de fora: `valor` continua em reais; aqui fica o valor na moeda da viagem. */
  moeda_original?: string | null
  valor_original?: number | null
  cambio?: number | null
}

/** Etiqueta de viagem, evento ou projeto: diz POR QUE foi o gasto (o envelope diz O QUE foi). */
export interface Etiqueta {
  id: string
  nome: string
  /** Com início e fim, todo gasto do período já nasce com a etiqueta. */
  inicio: string | null
  fim: string | null
  /** BRL ou a moeda da viagem (EUR, USD...). */
  moeda: string
  /** Quantas pessoas foram; null = quem é da família. */
  pessoas: number | null
  arquivada: boolean
  /** Só o casal recebe o total; a pessoa da família recebe null (vê só o nome). */
  total: number | null
  lancamentos: number
}
export interface NovaEtiqueta {
  nome: string
  inicio: string | null
  fim: string | null
  moeda: string
  pessoas: number | null
  arquivada?: boolean
}
export interface EtiquetaResumo extends ContaEtiqueta {
  etiqueta: Omit<Etiqueta, 'total' | 'lancamentos'>
}
export interface EtiquetaSimulacao extends ContaSimulacao {
  aviso: string
}

/** Pessoa da família e como está o convite dela. */
export interface ConviteFamilia {
  membroId?: string
  id: string
  nome: string
  email: string | null
  papel: Papel
  situacao: 'esperando' | 'entrou' | 'cancelado'
  entrou_em?: string | null
  enviado_em?: string | null
}

export interface Cartao {
  id: string
  nome: string
  dia_fechamento: number | null
  dia_vencimento: number | null
  /* CONTRATO3: cadastro do Analista de Cartão. Nunca o número do cartão: só apelido e, se quiser, os 4 últimos. */
  banco?: string | null
  /** nome de quem é o cartão (pra mostrar) */ titular?: string | null
  /** id do membro da família (é o que vai pro banco) */ titular_id?: string | null
  limite?: number | null
  taxa_valor?: number | null
  taxa_periodo?: 'mes' | 'ano' | null
  taxa_mes?: number | null
  taxa_isenta_acima?: number | null
  final4?: string | null
  ativo?: boolean
}
/** Fatura do mês como veio no banco (produto.cartao_faturas). */
export interface FaturaBanco {
  cartao_id: string
  mes: string
  valor_banco: number | null
  paga_em: string | null
  paga_por?: string | null
}
/** Feira da semana (produto.feiras). `valor` só chega pro casal. */
export interface Feira {
  id: string
  semana: string
  data: string
  valor?: number
  loja: string | null
  tem_nota: boolean
  sem_nota_motivo: string | null
  feita_por: string | null
}
export type EstadoItem = 'tem' | 'pouco' | 'acabou'
export interface ItemEstoque {
  id: string
  nome: string
  categoria: string
  ativo: boolean
}
export interface Contagem {
  id: string
  semana: string
  data: string
  contado_por: string | null
  itens: { item_id: string; estado: EstadoItem }[]
}
export interface Estoque {
  itens: ItemEstoque[]
  contagens: Contagem[]
}

export interface Fatura {
  cartao_id: string
  cartao: string
  mes: string
  vencimento: string
  fecha_em?: string
  total: number
  fechada: boolean
  /** quanto desta fatura é gasto da Casa (quem pagou) */ da_casa?: number
}

/** Equipe: `convite` é o id que vai no link e `codigo_4_digitos` o código. Casal e pessoa: `convite` vem como 'email'. */
export interface Convite {
  convite?: string
  codigo_4_digitos?: string
  expira_em?: string
  email?: string
  ok?: boolean
}

export interface Numero {
  chave: string
  nome: string
  valor: number
  texto: string
  meta: string
  ok: boolean
  explicacao: string
}

export interface NovoLancamento {
  pago_por?: string | null
  /** Sem cartão: Pix ou dinheiro em espécie (15/12). */
  forma?: 'pix' | 'especie' | null
  familia: string
  envelope: string
  valor: number
  data: string
  descricao: string
  cartao?: string | null
  /** compra no cartão em N vezes */ parcelas?: number
  /** segundos do toque no + até o toque no envelope; o banco grava no evento `lancamento` */ segundos?: number
  /** 1 uuid por toque; a mesma chave numa nova tentativa do mesmo lançamento (o banco não grava 2 vezes) */ chave: string
}

/** O que a equipe anota na Casa sem ler config_familia (a tranca não deixa): vai como evento. */
export type AvisoCasa = 'casa_gas' | 'casa_presenca'

export interface CupomLido {
  itens: { nome: string; valor: number; qtd?: number | null }[]
  total: number
  data: string | null
  loja: string | null
  aviso?: string
  /** soma das linhas lidas e se ela bate com o total impresso (função versão 2) */ soma_dos_itens?: number
  total_confere?: boolean
}

/** O que a equipe (e o casal) vê da Casa por produto.casa_da_equipe: nenhum valor em dinheiro. */
export interface CasaDaEquipe {
  hoje: string
  eu: string | null
  lista: { id: string; nome: string; ok: boolean }[]
  /** compras da Casa nos últimos 7 dias: só nome e data */
  comprado: { data: string; nome: string }[]
  prestadores: {
    id: string
    nome: string
    servico: string
    dia: number
    proxima_visita: string
    ultima_vez: string | null
  }[]
  gas: { trocas: string[]; media_dias: number | null; proxima_troca: string | null; avisar_em: string | null }
  presenca: { hoje: string[]; meu_ponto: { chegou?: string; saiu?: string } }
}

/** O que a equipe marca na Casa (produto.casa_marcar). Grava em config_familia, onde o casal lê. */
export type MarcaCasa = 'comprei' | 'acabou' | 'prestador_veio' | 'troquei_gas' | 'cheguei' | 'sai'

/* ---------- Guardado (a caixinha): CONTRATO2.md, seção A ---------- */
export type TipoAplicacao = 'caixinha' | 'cdb' | 'lci_lca' | 'poupanca' | 'tesouro_selic'
export interface GuardadoAplicacao {
  id: string
  nome: string
  banco: string
  tipo: TipoAplicacao
  pct_cdi: number
  saldo: number
  rendeu_hoje_liquido: number
  rendeu_mes_liquido: number
  ir_faixa: number
  vence_em: string | null
  liquidez: 'diaria' | 'vencimento'
  fgc_ok: boolean
  /** No nome de quem (membro); null = do casal. */
  titular?: string | null
  titular_nome?: string | null
}
/** O que produto.guardado_hoje devolve. Só o casal recebe. */
export interface GuardadoHoje {
  total: number
  rendeu_hoje_bruto: number
  rendeu_hoje_liquido: number
  rendeu_mes_liquido: number
  rendeu_desde_inicio_liquido: number
  cdi_usado: { data: string; pct_ano: number; fonte: string }
  por_dia_30: { data: string; liquido: number }[]
  aplicacoes: GuardadoAplicacao[]
  explicacao: LinhaExplicacao[]
  atualizado_em: string
  /** Por que hoje rendeu R$ 0 ("Hoje é sábado: rende de novo na segunda"). Vazio em dia útil. */
  motivo_zero?: string | null
  /** Saldo total no fim de cada um dos últimos 30 dias (linha subindo). */
  saldo_30?: { data: string; saldo: number }[]
  /** Quanto está no nome de quem olha e quanto é do casal. */
  seu_total?: number
  casal_total?: number
  /** Saldo só do que está no nome de quem olha, nos últimos 30 dias (pro marco G10). */
  saldo_30_seu?: { data: string; saldo: number }[]
}
export interface NovaAplicacao {
  nome: string
  banco: string
  tipo: TipoAplicacao
  pct_cdi: number
  valor_inicial: number
  data: string
  vence_em?: string | null
  /** membro dono (só o próprio); sem o campo = no nome de quem cria */ titular?: string | null
  /** E2: aplicação do casal (o banco grava sem titular). Nunca junto com `titular`. */ do_casal?: boolean
}
export interface CustoDoGasto {
  ate_fim_do_mes: number
  em_12_meses: number
}

/* ---------- Escritório que cobra e Lembretes: CONTRATO2.md, seção B ---------- */
export type EstadoFuncionario = 'vai_comecar' | 'trabalhando' | 'entregue' | 'precisa_de_voce'
/** `pede`: campo obrigatório antes de gravar; `pede2`: 2º campo, opcional; `abre`: o que o app abre (lancar, guardado, cartao, nota, contagem). Igual ao BANCO2.md. */
export type Pede = 'data' | 'valor' | 'texto'
export type Abre = 'lancar' | 'guardado' | 'cartao' | 'nota' | 'contagem' | 'orcamento'
export interface OpcaoPergunta {
  id: string
  rotulo: string
  pede?: Pede
  pede2?: Pede
  abre?: Abre
}
export interface PerguntaEsc {
  /** Fragmentos privados da fala e das opções. Moedas são detectadas separadamente. */
  trechosPrivados?: string[]
  id: string
  funcionario: string
  pergunta: string
  contexto: string
  /** em R$; a equipe nunca recebe */
  valor?: number
  opcoes: OpcaoPergunta[]
  vence_em?: string | null
  atrasado_dias?: number
  /** texto pronto pra copiar (opção "Copiar mensagem") */
  mensagem?: string
  /** nome curto do assunto, pro diário ("Fatura do cartão Inter") */
  assunto?: string
  /** há quantos dias a pergunta espera resposta */
  espera_dias?: number
  /** as partes da fala, uma a uma (o exemplo manda; serve pra conferência das falas) */
  partes?: { vi: string; importa: string; sugiro: string }
}
export interface FuncionarioEsc {
  trechosPrivados?: string[]
  id: string
  nome: string
  sala: string
  estado: EstadoFuncionario
  frase: string
  /** as 3 linhas de "O que eu faço e quando", quando o banco manda */ faz?: string[]
  /** 1 linha do cadastro dele ("2 cartões, 1 fatura aberta") */ cadastro_resumo?: string
  /** as 10 últimas respostas do diário dele */ ultimas_respostas?: LinhaDiario[]
  /** C2: funcionário que ainda não tem dado no banco (o card diz o que ele vai fazer, sem número) */ semDado?: boolean
}
export interface EntregaEsc {
  funcionario: string
  resumo: string
  numero?: number | null
}
export interface EscritorioHoje {
  precisa_de_voce: PerguntaEsc[]
  /** E3 (conserto 9): quantas são no total (a tela mostra até 3) */ precisa_total?: number
  trabalhando: { funcionario: string; resumo?: string }[]
  entregue: EntregaEsc[]
  funcionarios: FuncionarioEsc[]
}
export type Repetir = 'nunca' | 'dia' | 'semana' | 'mes' | 'ano'
export interface Lembrete {
  id: string
  titulo: string
  detalhe: string | null
  quando: string
  repetir: Repetir
  para: string
  funcionario?: string | null
  feito_em: string | null
}
export interface NovoLembrete {
  titulo: string
  quando: string
  repetir: Repetir
  detalhe?: string
  para?: string
}
export interface LinhaDiario {
  trechosPrivados?: string[]
  /** id da pergunta respondida */ ref?: string
  /** "anotado às 10:05" ou "12/11, 10:05", quando o banco manda o texto pronto */ quando_txt?: string
  id: string
  funcionario: string
  assunto: string
  pergunta: string
  resposta: string
  quando: string
  adiado_ate: string | null
  respondido_por?: string | null
}
export interface RelatorioFuncionario {
  funcionario: string
  perguntas: number
  respondidas: number
  pendentes: number
  /** minutos entre a pergunta e a resposta; null = ainda sem resposta */ tempo_medio_min: number | null
}
export interface RelatorioEsc {
  funcionarios: RelatorioFuncionario[]
  diario: LinhaDiario[]
}

/* ---------- E5: recebimentos com data (produto.recebimentos, f_05). Ver: o casal; criar e mudar: só o dono ---------- */
export type TipoRecebimento = 'salario' | 'contrato' | 'retorno' | 'outro'
export interface RecebimentoTela {
  id: string
  dono_membro: string
  dono_nome: string | null
  descricao: string
  /** em reais (a tela); o banco guarda em centavos inteiros */
  valor: number
  /** 'AAAA-MM' */ mes_previsto: string
  /** pra onde foi o atrasado ('AAAA-MM'); null = ainda no mês previsto */ mes_novo: string | null
  tipo: TipoRecebimento
  certo: boolean
  recebido_em: string | null
  valor_recebido: number | null
  /** quem olha é o dono (só ele lança e mexe) */ meu: boolean
}
export interface NovoRecebimento {
  descricao: string
  valor: number
  mes_previsto: string
  tipo: TipoRecebimento
  certo: boolean
}

/** Contrato compartilhado: controles da série ficam em outra chave. */
export interface FonteReceita {
  origem: 'empresa' | 'negocio_novo' | 'aluguel' | 'salario' | 'outro'
  rotulo?: string
  certeza: 'garantido' | 'provavel' | 'incerto'
  recorrencia: 'unica' | 'mensal' | 'anual'
  fim?: string
}
export type FontesReceita = Record<string, FonteReceita>
export type CenarioReceitas = 'garantido' | 'previstos' | 'tudo'
/** Chave receitas_controle. Valores em centavos; mês é a identidade da ocorrência. */
export type ControleReceitas = Record<
  string,
  {
    valor?: number
    atualizado_em?: string
    recebidas?: Record<string, { valor: number; data: string }>
  }
>

/* ---------- E6: parâmetros do objetivo 2029 (produto.objetivo, f_07), histórico e Focus (f_10) ---------- */
/** As chaves exatas do banco (ECONOMISTA item 4). Dinheiro em centavos inteiros; taxa em texto decimal ("0.1000" = 10%). */
export interface ParametrosObjetivo {
  /** gasto por mês em 2029, a preços de hoje; null = [confirmar] (a conta usa o teto do mês até a família dizer) */
  gasto_2029_hoje: number | null
  renda_certa_2029: number
  margem: string
  taxa_real_trabalho: string
  aliq_proj: string
  /** IR de 2029 em diante (aplicação longa); sem o campo vale o padrão do ECONOMISTA (15%). aliq_proj é o de até 2028 */
  aliq_renda?: string
  /** RODADA_PATRIMONIO (f_15): IR do aluguel, texto decimal; sem o campo vale o padrão do motor (27,5%, a confirmar) */
  aliq_aluguel?: string
  taxa_bruta_ano: Record<string, string>
  ipca_ano: Record<string, string>
  /** null = [confirmar] (a conta usa 6) */ piso_meses: number | null
  mes_reajuste: number
  travado_focus: boolean
}
export interface FocusAno {
  ano: number
  selic_fim: string
  ipca: string
  divulgado_em: string
  fonte: string
}
export interface HistoricoObjetivo {
  quem: string | null
  quando: string
  antes: ParametrosObjetivo | null
  depois: ParametrosObjetivo
}
export interface Objetivo {
  parametros: ParametrosObjetivo | null
  historico: HistoricoObjetivo[]
  focus: FocusAno[]
}

/* ---------- E7 (F8) com a f_12: o reajuste do teto votado no banco (reajuste_situacao, reajuste_votar, reajuste_aplicar) ---------- */
export interface ReajusteSituacao {
  /** 'AAAA-MM': o mês a partir do qual o teto novo vale */ mes_vigencia: string
  /** todos os adultos do casal votaram e no mesmo teto (o banco decide) */ aprovado: boolean
  /** em centavos; null enquanto não aprovou */ teto_aprovado: number | null
  /** IPCA aprovado, em texto decimal ("0.0450"); null enquanto não aprovou */ ipca_aprovado: string | null
  /** R1: 'AAAA-MM' de quando vale de verdade (o banco decide: o mês de vigência ou o seguinte ao último voto); null sem aprovação */ vale_a_partir:
    string | null
  /** o mês de hoje já chegou em vale_a_partir (o banco decide) */ ja_vale: boolean
  /** f_14: último dia ('AAAA-MM-DD') em que ainda dá pra aplicar: o último dia do mês de vale_a_partir. Depois o voto vence e
   *  é preciso votar de novo. null = sem prazo (banco antes da f_14) */ aplicar_ate: string | null
  /** f_14: o prazo de aplicar passou (o voto venceu; precisa votar de novo). Sem o campo (antes da f_14): false */ vencido: boolean
  votos: { membro_id: string; nome: string; teto: number; ipca: string | null; votou_em: string }[]
  faltam: { membro_id: string; nome: string }[]
  /** f_14: o voto refeito ainda em aberto (mês que não começou, sem aprovação), pra o outro adulto achar sem a config.
   *  Vem quando o mês pedido não tem voto (e, com o ajuste do BANCO, também quando está vencido). Sem o campo: null */
  voto_aberto?: {
    mes_vigencia: string
    teto: number
    ipca: string | null
    votou: { membro_id: string; nome: string }[]
  } | null
}

/* ---------- E8: desejos (produto.desejos, f_06). Ver: o casal todos, a pessoa (filha) só os dela. Mexer: só o dono ---------- */
export type VoltaDe = 'nada' | 'contrato' | 'investimento' | 'venda'
export type SituacaoDesejo = 'pensando' | 'combinado' | 'feito' | 'desisti'
export interface NovoDesejo {
  nome: string
  /** em reais (a tela); o banco guarda em centavos */ valor: number
  /** 'AAAA-MM' */ mes: string
  volta_de: VoltaDe
  /** quanto volta (ou, no contrato antecipado, quanto receberia no contrato); 0 quando não volta */ volta: number
  volta_mes: string | null
  /** contrato antecipado: quanto entra agora, adiantado */ antecipado: number | null
  volta_certa: boolean
}
export interface DesejoTela extends NovoDesejo {
  id: string
  dono_membro: string
  dono_nome: string | null
  situacao: SituacaoDesejo
  /** quem olha é o dono (só ele muda) */ meu: boolean
}

/* ---------- RODADA_PATRIMONIO: imóveis (produto.imovel, f_15). Ver: só o casal, com o dono. Mexer: só o dono. Filha e equipe nada ---------- */
export type UsoImovel = 'mora' | 'aluga' | 'parado' | 'vende'
export interface NovoImovel {
  apelido: string
  /** valor estimado, em reais (a tela); o banco guarda em centavos */ valor: number
  uso: UsoImovel
  /** aluguel MÉDIO por mês, em reais (temporada: o que recebe no ano ÷ 12) */ aluguel: number
  /** IPTU, condomínio e manutenção por mês, em reais */ custos: number
  /** fração dos meses vazios, texto decimal ("0.08" = 8%) */ vacancia: string
  tem_contrato: boolean
  /** 'AAAA-MM' (último mês do contrato) */ contrato_ate: string | null
  venda_valor: number | null
  venda_mes: string | null
  venda_contrato: boolean
}
export interface ImovelTela extends NovoImovel {
  id: string
  dono_membro: string
  dono_nome: string | null
  /** quem olha é o dono (só ele muda) */ meu: boolean
}

/** Chaves guardadas em config_familia (1 linha por chave, valor jsonb). */
export type ChaveConfig =
  | 'reserva_onde'
  /** Reserva de emergência: { meses, custoMes }. Não é o colchão do orçamento (lib/mapaCarteira.ts, 23/12/2026). */
  | 'reserva_emergencia'
  | 'contas_fixas'
  | 'casa_prestadores'
  | 'casa_gas'
  | 'casa_folha'
  | 'casa_lista'
  | 'casa_presenca'
  | 'casa_ponto'
  | 'rendas'
  | 'metas'
  | 'termo_aceito'
  | 'entradas'
  | 'dias_sem_gasto'
  | 'metas_pessoais'
  | 'reajuste_teto'
  | 'fontes_receita'
  | 'receitas_controle'
  | 'numeros_atualizados'
  /** Só a família de exemplo guarda aqui o Dinheiro na rua; no banco real ele mora em produto.negocios (22/11/2026). */
  | 'dinheiro_na_rua'
  /** Só a família de exemplo guarda aqui o caderno do aluguel; no banco real ele mora em produto.aluguel_* (22/11/2026). */
  | 'aluguel_caderno'
  /** Viagens planejadas: pacote parcelado, custos lá, mês da viagem (lib/viagem.ts, 22/11/2026). */
  | 'viagens'
  /** O roteiro das viagens: datas, quem vai, orçamento por parte, lista antes de ir (lib/viagemRoteiro.ts, 03/12/2026). */
  | 'viagens_roteiro'
  /** O resumo do dia do radar de passagens: data e radares, em centavos (lib/radarPassagens.ts, 24/12/2026). */
  | 'radar_passagens'
  /** Cofrinho da viagem sem destino: { meta, ja, porMes } em reais (lib/viagemDaFamilia.ts, 23/12/2026). */
  | 'cofrinho_oportunidade'
  /** Ordem da fila de desejos do casal: lista de ids (lib/filaDesejos.ts, 23/12/2026). */
  | 'desejos_ordem'
  /** Quem paga cada desejo: { id: 'familia' | 'salario' }; sem resposta, é da família (lib/desejosDoSalario.ts, 23/12/2026). */
  | 'desejos_quem_paga'
  /** O que o casal decidiu no Dinheiro que escapa: { pergunta: resposta } (componentes/DinheiroQueEscapa.tsx, 23/12/2026). */
  | 'gastos_escolhas'
  /** Para onde vai cada dinheiro que entrou no mês: { id da entrada: decisão } (lib/sugestaoCarteira.ts, 23/12/2026). */
  | 'carteira_decisoes'
  /** Quanto rende o que está sem taxa no cadastro e quem leu a regra da casa (lib/dinheiroAplicado.ts, 23/12/2026). */
  | 'dinheiro_aplicado'
  /** Custo da casa: { usaGas, doAno: { id da conta do ano: é da casa? } } (lib/custoDaCasa.ts, 23/12/2026). */
  | 'casa_custo'
  /** O salário da gordura: % ao ano do guardado, fixo por 12 meses (lib/salarioDaGordura.ts, 22/11/2026). */
  | 'salario_gordura'
  /** Contas do ano (IPTU, IPVA, matrícula...): valor, mês e dia; o Contador lembra (lib/contasDoAno.ts, 22/11/2026). */
  | 'contas_ano'
  /** Pulso de 2029: uma foto por mês, só números, no máximo 13 meses (lib/pulso2029.ts, 23/12/2026). */
  | 'pulso_2029'
  /** Plano do mês que vem: aprovação e mudanças do casal, por mês (lib/planoDoMes.ts, 23/12/2026). */
  | 'plano_mes'

export interface PessoaNome {
  tipo: 'membro' | 'convite' | 'assessor' | 'renda' | 'historico' | 'prestador'
  id: string
  nome?: string | null
  funcao?: string
}
export interface Api {
  /** Capacidade opcional: só aparece quando há armazenamento implementado. Reais. */
  saldosConta?(familia: string): Promise<import('../lib/resumo/saldos').SaldoConta[]>
  salvarSaldoConta?(familia: string, conta: import('../lib/resumo/saldos').SaldoConta): Promise<void>
  /** Ausente no real até existir RPC autorizada. */
  salvarNomePessoa?(familia: string, pessoa: PessoaNome, nome: string, funcao?: string): Promise<void>
  modo: 'real' | 'exemplo'
  sessao(): Promise<Sessao | null>
  enviarCodigo(email: string): Promise<void>
  /** Devolve `aviso` quando existe convite por e-mail mas o banco não deixou ligar (e-mail sem confirmar, sessão sem código). */
  confirmarCodigo(email: string, codigo: string): Promise<{ aviso?: string } | void>
  /** Equipe: convite (id que veio no link) + código de 4 números. */
  entrarEquipe(convite: string, codigo: string): Promise<void>
  sair(): Promise<void>
  /** Login do dia a dia (16/12): e-mail e senha. O link por e-mail fica para o primeiro acesso e para esqueci a senha. */
  entrarComSenha(email: string, senha: string): Promise<void>
  /** Cria ou troca a senha de quem já está dentro. */
  criarSenha(senha: string): Promise<void>
  /** Acesso vencido: tenta renovar antes de desconectar. Devolve true se renovou. */
  renovarSessao?(): Promise<boolean>
  /** Avisa quando o login cai sozinho (token vencido ou revogado em outro aparelho). Devolve como parar de ouvir. */
  aoSairSessao?(avisar: () => void): () => void

  criarFamilia(nome: string, nomePessoa: string): Promise<string>
  /** Limite do mês de 1 envelope (produto.definir_limite): vale do mês atual em diante, mês fechado não muda. */
  definirLimite(familia: string, envelope: string, valor: number): Promise<void>
  salvarEnvelope(familia: string, id: string, campos: { colchao?: number; nome?: string }): Promise<void>
  convidar(familia: string, papel: Papel, nome: string, email?: string): Promise<Convite>

  resumoHoje(familia: string): Promise<ResumoHoje>
  lancar(n: NovoLancamento): Promise<{
    lancamento: Lancamento
    resumo: ResumoHoje
    repetido?: boolean
    avisoPagador?: string
    repetirPagador?: () => Promise<void>
  }>
  /** Lançamentos de 1 mês (AAAA-MM), vivos e apagados, do mais novo pro mais velho. */
  lancamentos(familia: string, mes: string): Promise<Lancamento[]>
  apagarLancamento(id: string): Promise<void>
  restaurarLancamento(id: string): Promise<void>
  /** Corrige valor, descrição, dia, envelope ou cartão de um lançamento (banco: lanc_mudar deixa a autora mudar). */
  corrigirLancamento?(
    id: string,
    campos: {
      valor?: number
      descricao?: string
      data?: string
      envelope?: string
      cartao?: string | null
      parcelas?: number
      forma?: 'pix' | 'especie' | null
    },
  ): Promise<void>
  /** Passou do combinado: cobre com a sobra da Casa neste mês (SÓ NO EXEMPLO: no banco precisa de função nova). Devolve como desfazer. */
  cobrirComCasa?(familia: string, envelope: string, valor: number): Promise<() => Promise<void>>
  /** Quem está na família e como está o convite de cada um. */
  convites?(familia: string): Promise<ConviteFamilia[]>
  reenviarConvite?(familia: string, id: string): Promise<void>
  cancelarConvite?(familia: string, id: string): Promise<void>

  /** Equipe: anota a compra SEM valor (o que comprou, feira ou coisa da casa, foto da nota). O casal confere pela foto. */
  anotarCompraEquipe?(
    familia: string,
    c: { tipo: 'feira' | 'casa'; nome: string; foto?: string | null },
  ): Promise<{ aviso: string }>
  /** Regra do salário: o que entrou a mais neste mês pra quem olha e quanto disso foi pra reserva. */
  entrouAMais?(
    familia: string,
    mes: string,
  ): Promise<{ entrou: number; guardado: number; itens: { de: string; valor: number; destino: string }[] }>
  /** V3 "Foi imprevisto" (SÓ NO EXEMPLO): o que passou sai da reserva pra mês ruim. Devolve como desfazer. */
  cobrirImprevisto?(familia: string, envelope: string, valor: number): Promise<() => Promise<void>>

  cartoes(familia: string): Promise<Cartao[]>
  criarCartao(familia: string, c: Omit<Cartao, 'id'>): Promise<void>
  faturas(familia: string, meses: number): Promise<Fatura[]>

  config<T>(familia: string, chave: ChaveConfig, padrao: T, opcoes?: { fresco?: boolean }): Promise<T>
  salvarConfig(familia: string, chave: ChaveConfig, valor: unknown): Promise<void>

  /** Equipe e casal: a Casa sem dinheiro (lista, compras, prestadores, gás, presença). */
  casaDaEquipe(familia: string): Promise<CasaDaEquipe>
  /** Equipe e casal: marca comprei/acabou item, prestador veio, troquei o gás, cheguei/saí. Devolve a Casa nova. */
  casaMarcar(familia: string, tipo: MarcaCasa, dados?: { id?: string; nome?: string }): Promise<CasaDaEquipe>
  /** Casal: datas dos avisos da equipe (gás e presença), com o nome de quem avisou. */
  avisosCasa(familia: string): Promise<{ tipo: AvisoCasa; data: string; nome: string }[]>
  /** IA: lê a foto do cupom (função ia-ler-cupom). Nada é lançado. */
  lerCupom(familia: string, fotoBase64Jpeg: string): Promise<CupomLido>

  /* Guardado: só o casal. */
  guardadoHoje(familia: string): Promise<GuardadoHoje>
  guardadoCriar(familia: string, a: NovaAplicacao): Promise<void>
  /** Guardar (aporte), tirar (resgate) ou conferir o saldo. `chave`: 1 uuid por toque, o banco não grava 2 vezes. */
  guardadoMovimentar(
    aplicacao: string,
    tipo: 'aporte' | 'resgate' | 'saldo_conferido',
    valor: number,
    data: string,
    chave: string,
    nota?: string,
  ): Promise<void>
  /** Desfaz o último movimento gravado com essa chave (banco: guardado_desfazer). */
  guardadoDesfazer?(aplicacao: string, chave: string): Promise<void>
  guardadoEncerrar(aplicacao: string): Promise<void>
  /** Quanto esse gasto deixa de render. */
  guardadoCustoDoGasto(familia: string, valor: number): Promise<CustoDoGasto>

  /* Escritório: perguntas de quem precisa de você, respostas no diário, relatório e lembretes. */
  escritorioHoje(familia: string): Promise<EscritorioHoje>
  /** Grava no diário e faz o efeito. Responder de novo a mesma pergunta corrige (a linha antiga fica). Devolve a mensagem pronta quando a opção é copiar. */
  escritorioResponder(
    familia: string,
    perguntaId: string,
    opcao: string,
    dados?: Record<string, unknown>,
  ): Promise<{
    mensagem?: string
    /** id da linha gravada no diário */ diario_id?: string
    /** confirmação do que foi feito (rodada 2) */ aviso?: string
  } | void>
  escritorioRelatorio(familia: string, de: string, ate: string): Promise<RelatorioEsc>
  /** Diário de 1 funcionário, do mais novo pro mais velho ("ver tudo"). */
  escritorioDiario(familia: string, funcionario: string, limite: number, antes?: string): Promise<LinhaDiario[]>
  /** Quem é da família (casal e pessoas), pra escolher de quem é o cartão. */
  membros(familia: string): Promise<{ id: string; user_id?: string; nome: string; papel?: Papel }[]>
  /* Analista de Cartão */
  cartaoSalvar(familia: string, c: Partial<Cartao> & { nome: string }): Promise<void>
  faturasBanco(familia: string): Promise<FaturaBanco[]>
  faturaInformar(
    familia: string,
    cartao: string,
    mes: string,
    d: { valor_banco?: number | null; paga_em?: string | null },
  ): Promise<void>
  /* Fiscal da Feira */
  feiras(familia: string, opcoes?: { semValores?: boolean }): Promise<Feira[]>
  feiraRegistrar(familia: string, f: { data: string; valor?: number; loja?: string }): Promise<void>
  /** Só sobe a foto da nota pro bucket privado e devolve o caminho (a resposta da pergunta leva o caminho e o banco anota). */
  notaSubir(familia: string, feira: string, fotoBase64Jpeg: string): Promise<string>
  /** Fotos de rosto da família (bucket privado `fotos`, caminho {familia}/{envelope}.jpg): envelope → endereço temporário. */
  fotosDaFamilia(familia: string): Promise<Record<string, string>>
  /** Troca a foto de rosto de um orçamento (de quem é o orçamento, ou do casal). */
  fotoSubir(familia: string, envelope: string, fotoBase64Jpeg: string): Promise<void>
  /** Sobe a foto da nota e anota na feira (pelo cadastro). Devolve o caminho guardado. */
  feiraAnexarNota(familia: string, feira: string, fotoBase64Jpeg: string): Promise<string>
  feiraSemNota(familia: string, feira: string, motivo: string): Promise<void>
  estoque(familia: string): Promise<Estoque>
  estoqueContar(familia: string, itens: { item_id: string; estado: EstadoItem }[]): Promise<void>
  estoqueItemSalvar(
    familia: string,
    item: { id?: string; nome: string; categoria: string; ativo?: boolean },
  ): Promise<void>
  lembretes(familia: string): Promise<Lembrete[]>
  lembreteCriar(familia: string, l: NovoLembrete): Promise<void>
  lembreteConcluir(familia: string, id: string): Promise<void>
  lembreteAdiar(familia: string, id: string, ate: string): Promise<void>
  /** Apagar = marcar inativo no banco (nada é apagado de verdade). */
  lembreteApagar(familia: string, id: string): Promise<void>

  numerosSemana(): Promise<Numero[]>
  exportarFamilia(familia: string): Promise<unknown>
  backupLer?(familia: string): Promise<Record<string, unknown>>
  backupRestaurar?(familia: string, dados: Record<string, unknown>): Promise<void>
  /* E5: recebimentos (só o casal vê; só o dono cria e muda) */
  recebimentos?(familia: string): Promise<RecebimentoTela[]>
  recebimentoCriar?(familia: string, r: NovoRecebimento): Promise<void>
  /** o dono marca que chegou (data e valor), muda o mês (atrasado) ou tira (nada some: fica marcado como apagado) */
  recebimentoMudar?(
    familia: string,
    id: string,
    m: {
      recebido_em?: string | null
      valor_recebido?: number | null
      mes_novo?: string | null
      certo?: boolean
      apagar?: boolean
    },
  ): Promise<void>
  /* E6: o objetivo 2029. Só o casal; os 2 mudam e o banco guarda o histórico (quem, quando, antes e depois) */
  objetivo?(familia: string): Promise<Objetivo>
  objetivoSalvar?(familia: string, p: ParametrosObjetivo): Promise<void>
  /** Os DADOS pro motor de 2029 (produto.futuro_entradas, f_08), já no formato de lib/futuro. A tela só chama futuro(). */
  futuroEntradas?(familia: string): Promise<import('../lib/futuroReceitas').EntradaPronta>
  /* E7 (F8, f_12): o reajuste do teto. 1 voto por adulto (só o próprio); aplicar só com todos no mesmo teto, a partir do
     mês de vigência, e só nos limites que a pessoa ajusta (nunca no do outro adulto). mes_vigencia 'AAAA-MM'. */
  reajusteSituacao?(familia: string, mes_vigencia: string): Promise<ReajusteSituacao>
  /** o voto leva o teto e o IPCA (texto decimal); vigência no mês de hoje ou antes é recusada */
  reajusteVotar?(familia: string, mes_vigencia: string, teto_centavos: number, ipca: string): Promise<ReajusteSituacao>
  /** o banco calcula o limite novo (limite de antes × (1 + IPCA votado)); a tela não manda valor */
  reajusteAplicar?(familia: string, envelope: string, mes_vigencia: string): Promise<void>
  /* E8: desejos. O casal vê todos; a pessoa (filha) só os dela; só o dono cria e muda (ninguém apaga linha: fica marcada) */
  desejos?(familia: string): Promise<DesejoTela[]>
  /** Devolve o id do desejo criado. */
  desejoCriar?(familia: string, d: NovoDesejo): Promise<string>
  desejoMudar?(familia: string, id: string, m: { situacao?: SituacaoDesejo; apagar?: boolean }): Promise<void>
  /* RODADA_PATRIMONIO: imóveis. Só o casal lê (com o dono); só o dono grava e tira da lista (ninguém apaga linha: fica marcada) */
  imoveis?(familia: string): Promise<ImovelTela[]>
  imovelSalvar?(familia: string, id: string | null, d: NovoImovel): Promise<void>
  imovelTirar?(familia: string, id: string): Promise<void>
  /* Dinheiro na rua (produto.negocios e negocio_movimentos). Só o casal. Cada gravação muda só o que mudou. */
  negocios?(familia: string): Promise<unknown>
  /** Grava os dados do negócio e os movimentos que vierem nele; apaga só os movimentos listados em `tirar`. */
  negocioGravar?(familia: string, n: import('../lib/dinheiroNaRua').Negocio, tirar: string[]): Promise<void>
  negocioApagar?(familia: string, id: string): Promise<void>
  /** Anota o dinheiro que voltou e o põe na aplicação do Guardado: as 2 coisas juntas, ou nenhuma. */
  negocioVoltaGuardar?(
    familia: string,
    negocio: string,
    m: import('../lib/dinheiroNaRua').MovimentoNegocio,
    aplicacao: string,
    nota: string,
  ): Promise<void>
  /* Avisos no celular (Web Push, produto.celulares). A chave pública do servidor; ligar e desligar este aparelho. */
  celularChavePublica?(): Promise<string | null>
  celularLigar?(familia: string, i: { endpoint: string; p256dh: string; auth: string }): Promise<void>
  celularDesligar?(endpoint: string): Promise<void>
  /* Caderno do aluguel (produto.aluguel_imovel, aluguel_recebimentos, aluguel_despesas). Só o casal. */
  aluguelCaderno?(familia: string): Promise<unknown>
  /** Grava o caderno de 1 imóvel; apaga só os meses e as despesas listados. */
  aluguelGravar?(
    familia: string,
    imovel: string,
    c: import('../lib/aluguel').CadernoImovel,
    tirarMeses: string[],
    tirarDespesas: string[],
  ): Promise<void>
  /** E2 (conserto 1): só o que é de quem pede (a filha baixa só o dela). Banco: produto.exportar_meu. */
  // ---------- Etiquetas de viagem e evento (produto.etiquetas). Só o casal cria, marca e vê os totais ----------
  etiquetas?(familia: string, incluirArquivadas?: boolean): Promise<Etiqueta[]>
  /** Cria (sem `id`) ou muda (com `id`). Devolve em quantos gastos já anotados a etiqueta entrou. */
  etiquetaSalvar?(familia: string, e: NovaEtiqueta, id?: string): Promise<{ etiqueta: Etiqueta; aplicada_em: number }>
  /** Coloca (`true`) ou tira (`false`) a etiqueta de um gasto. Tirada à mão, ela não volta sozinha. */
  etiquetar?(lancamento: string, etiqueta: string, ligar: boolean): Promise<void>
  /** As etiquetas que estão no gasto agora (ids). */
  etiquetasDoLancamento?(lancamento: string): Promise<string[]>
  /** Guarda o valor na moeda de fora; `null` tira. O câmbio sai do valor em reais do próprio gasto. */
  lancamentoMoeda?(lancamento: string, valorOriginal: number | null, moeda?: string): Promise<void>
  /** 24/11: o tipo do gasto escolhido por quem lançou (null volta a adivinhar pelo nome). */
  lancamentoTipo?(lancamento: string, tipo: string | null): Promise<void>
  etiquetaResumo?(etiqueta: string): Promise<EtiquetaResumo>
  etiquetaSimular?(etiqueta: string, dias: number, pessoas?: number | null): Promise<EtiquetaSimulacao>
  exportarMeu?(familia: string): Promise<unknown>
  apagarFamilia(familia: string, confirmacao: string): Promise<void>
}
