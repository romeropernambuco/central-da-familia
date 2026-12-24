// Agenda de mudanças: uma lista só, por data, de tudo que VAI mexer na renda e já tem data no cadastro.
// Os avisos de 15 dias e os gatilhos do motor continuam onde estão; aqui eles não são refeitos.
// Regra: só entra o que tem data cadastrada e ainda não passou. Efeito que não dá para calcular fica null, nunca zero.
import { contaDoNegocio, type Negocio } from './dinheiroNaRua'
import { diasEntre, mesCurto, reais } from './formato'
import {
  aliquotaIR,
  aluguelNoMes,
  diasIR,
  mesDaData,
  rendimentoMes,
  type Aplicacao,
  type Centavos,
  type FuturoEntrada,
  type FuturoSaida,
  type Imovel,
} from './futuro'
import { textoPrivado } from './olho'

export type TipoDeMudanca = 'contrato_acaba' | 'aplicacao_vence' | 'venda_marcada' | 'dinheiro_volta' | 'recebimento'

export interface Mudanca {
  /** 'AAAA-MM-DD' quando o cadastro tem o dia; 'AAAA-MM' quando só tem o mês */
  quando: string
  tipo: TipoDeMudanca
  id: string
  /** nome do imóvel, banco, negócio ou recebimento: dado privado, a tela esconde com o olho fechado */
  nome: string
  /** quanto a renda muda por mês, em centavos (negativo = perde); null = não dá para calcular */
  efeitoMes: Centavos | null
  /** dinheiro que entra uma vez só, em centavos; null = não há ou não se sabe */
  valorUnico: Centavos | null
  /** cai nos próximos dias do aviso (mudança só com mês conta pelo dia 1º) */
  dentroDoAviso: boolean
  oQueDecidir: string
  /** por que o efeito por mês ficou sem número */
  motivoSemEfeito?: string
}

export interface PedidoDeAgenda {
  e: FuturoEntrada
  s: FuturoSaida
  negocios?: Negocio[]
  /** AAAA-MM-DD; sem ele vale o hoje da entrada do motor */
  hoje?: string
  /** tamanho do aviso em dias (padrão 90) */
  dias?: number
}

type SemJanela = Omit<Mudanca, 'dentroDoAviso'>
const DIA = /^\d{4}-\d{2}-\d{2}$/
/** Mês comercial: o efeito é um valor típico por mês, não o de um mês do calendário. */
const DIAS_DO_MES_TIPICO = 30
/** Mudança só com mês vale pelo dia 1º: o aviso chega antes, nunca depois. */
const diaDe = (quando: string) => (quando.length === 7 ? `${quando}-01` : quando)

/** Rendimento líquido de um mês típico que a aplicação deixa de dar quando vence. */
function efeitoDaAplicacao(a: Aplicacao, e: FuturoEntrada): Pick<Mudanca, 'efeitoMes' | 'motivoSemEfeito'> {
  const vence = a.resgate_previsto as string
  if (a.taxa_bruta_anual === undefined)
    return { efeitoMes: null, motivoSemEfeito: 'falta informar quanto a aplicação rende' }
  // Quem monta a entrada põe taxa 0 quando a taxa do dia não chegou: zero aqui é falta de dado, não rendimento zero.
  if (Number(a.taxa_bruta_anual) === 0)
    return { efeitoMes: null, motivoSemEfeito: 'falta informar quanto a aplicação rende' }
  if (!DIA.test(a.aplicada_em) || a.aplicada_em > vence)
    return { efeitoMes: null, motivoSemEfeito: 'a data em que o dinheiro foi aplicado não confere' }
  const imposto = aliquotaIR(diasIR(a.aplicada_em, vence), a.isenta)
  const rendeHoje = rendimentoMes(a.saldo, a.taxa_bruta_anual, imposto, DIAS_DO_MES_TIPICO)
  if (a.destino_no_vencimento !== 'referencia_familia') return { efeitoMes: rendeHoje === 0 ? 0 : -rendeHoje }
  // Com destino informado o dinheiro não para: passa a render a taxa da família daquele ano.
  const taxaDaFamilia = e.parametros.taxa_bruta_ano[Number(vence.slice(0, 4))]
  if (taxaDaFamilia === undefined)
    return { efeitoMes: null, motivoSemEfeito: 'falta a taxa da família no ano do vencimento' }
  return { efeitoMes: rendimentoMes(a.saldo, taxaDaFamilia, e.parametros.aliq_proj, DIAS_DO_MES_TIPICO) - rendeHoje }
}

function aplicacoesQueVencem(e: FuturoEntrada, hoje: string): SemJanela[] {
  return e.aplicacoes
    .filter(a => a.resgate_previsto !== null && DIA.test(a.resgate_previsto) && a.resgate_previsto >= hoje)
    .filter(a => a.saldo > 0)
    .map(a => ({
      quando: a.resgate_previsto as string,
      tipo: 'aplicacao_vence' as const,
      id: a.id,
      nome: a.banco,
      valorUnico: null,
      oQueDecidir: 'escolher onde reaplicar',
      ...efeitoDaAplicacao(a, e),
    }))
}

/** Aluguel líquido do imóvel pela conta do motor; null quando a saída do motor não traz o imóvel. */
function aluguelDoMotor(s: FuturoSaida, id: string): Centavos | null {
  return s.imoveis?.find(i => i.id === id)?.aluguel_liquido_mes ?? null
}
const perda = (aluguel: Centavos | null): Pick<Mudanca, 'efeitoMes' | 'motivoSemEfeito'> =>
  aluguel === null
    ? { efeitoMes: null, motivoSemEfeito: 'falta o valor do aluguel deste imóvel' }
    : { efeitoMes: aluguel === 0 ? 0 : -aluguel }

function mudancasDoImovel(im: Imovel, s: FuturoSaida, mesDeHoje: string): SemJanela[] {
  const lista: SemJanela[] = []
  const base = { id: im.id, nome: im.apelido }
  const vendaMarcada = im.venda_mes !== null && im.venda_valor !== null
  // O aluguel já para na venda fechada: o fim do contrato, depois dela, não muda mais nada.
  const vendidoAntes = vendaMarcada && im.venda_contrato && (im.venda_mes as string) <= (im.contrato_ate ?? '')
  if (im.uso !== 'mora' && im.aluguel_bruto > 0 && im.tem_contrato && im.contrato_ate !== null && !vendidoAntes)
    if (im.contrato_ate >= mesDeHoje)
      lista.push({
        ...base,
        quando: im.contrato_ate,
        tipo: 'contrato_acaba',
        valorUnico: null,
        oQueDecidir: 'renovar o contrato',
        ...perda(aluguelDoMotor(s, im.id)),
      })
  if (vendaMarcada && (im.venda_mes as string) >= mesDeHoje) {
    // Havia aluguel com contrato no mês da venda? Só nesse caso a venda tira renda do mês.
    const haviaAluguel = aluguelNoMes({ ...im, venda_contrato: false }, im.venda_mes as string)
    lista.push({
      ...base,
      quando: im.venda_mes as string,
      tipo: 'venda_marcada',
      valorUnico: im.venda_valor,
      oQueDecidir: im.venda_contrato ? 'escolher onde aplicar o dinheiro da venda' : 'fechar o contrato da venda',
      // Venda ainda sem contrato fechado pode não sair: o fim do contrato de aluguel já mostra essa perda,
      // e repetir aqui contaria o mesmo aluguel duas vezes.
      ...(!haviaAluguel
        ? { efeitoMes: 0 }
        : im.venda_contrato
          ? perda(aluguelDoMotor(s, im.id))
          : { efeitoMes: null, motivoSemEfeito: 'depende de a venda sair' }),
    })
  }
  return lista
}

function dinheiroQueVolta(negocios: Negocio[], hoje: string): SemJanela[] {
  return negocios
    .filter(n => n.encerrado_em === null && DIA.test(n.prazo) && n.prazo >= hoje)
    .map(n => {
      // O caderno guarda reais com centavos; aqui tudo é centavo inteiro. Só conta o que ainda falta voltar.
      const falta = n.volta_prevista === null ? null : n.volta_prevista - contaDoNegocio(n, hoje, 0).voltado
      return {
        quando: n.prazo,
        tipo: 'dinheiro_volta' as const,
        id: n.id,
        nome: n.nome,
        efeitoMes: null,
        valorUnico: falta === null ? null : Math.max(0, Math.round(falta * 100)),
        oQueDecidir: 'cobrar a volta e escolher onde aplicar',
        motivoSemEfeito: 'o caderno do dinheiro emprestado não guarda juros',
      }
    })
}

function recebimentosPrevistos(e: FuturoEntrada, mesDeHoje: string): SemJanela[] {
  return (
    e.recebimentos
      // Id com "@" é a repetição mensal de uma receita que já existe: não é mudança.
      .filter(r => r.certo && !r.recebido && !r.id.includes('@') && (r.mes_novo ?? r.mes_previsto) >= mesDeHoje)
      .map(r => ({
        quando: r.mes_novo ?? r.mes_previsto,
        tipo: 'recebimento' as const,
        id: r.id,
        nome: r.descricao ?? 'Recebimento',
        efeitoMes: null,
        valorUnico: r.valor,
        oQueDecidir: 'escolher onde aplicar',
        motivoSemEfeito: 'depende de onde o dinheiro for aplicado',
      }))
  )
}

/** Tudo que vai mudar na renda e já tem data cadastrada, da data mais próxima para a mais distante. */
export function agendaDeMudancas(x: PedidoDeAgenda): Mudanca[] {
  const hoje = x.hoje ?? x.e.hoje
  const mesDeHoje = mesDaData(hoje)
  const dias = x.dias ?? 90
  const tudo: SemJanela[] = [
    ...(x.e.imoveis ?? []).flatMap(im => mudancasDoImovel(im, x.s, mesDeHoje)),
    ...aplicacoesQueVencem(x.e, hoje),
    ...dinheiroQueVolta(x.negocios ?? [], hoje),
    ...recebimentosPrevistos(x.e, mesDeHoje),
  ]
  return tudo
    .map(m => ({ ...m, dentroDoAviso: diasEntre(hoje, diaDe(m.quando)) <= dias }))
    .sort(
      (a, b) =>
        diaDe(a.quando).localeCompare(diaDe(b.quando)) || a.tipo.localeCompare(b.tipo) || a.id.localeCompare(b.id),
    )
}

/** Só o que cai dentro do aviso. */
export function proximasMudancas(lista: Mudanca[]): Mudanca[] {
  return lista.filter(m => m.dentroDoAviso)
}

const O_QUE_ACONTECE: Record<TipoDeMudanca, (nome: string) => string> = {
  contrato_acaba: nome => `acaba o contrato de ${nome}`,
  aplicacao_vence: nome => `vence a aplicação de ${nome}`,
  venda_marcada: nome => `está marcada a venda de ${nome}`,
  dinheiro_volta: nome => `vence o prazo do dinheiro emprestado (${nome})`,
  recebimento: nome => `está previsto receber: ${nome}`,
}
const SE_NAO: Partial<Record<TipoDeMudanca, string>> = {
  contrato_acaba: ' se não renovar',
  aplicacao_vence: ' se ficar parada',
}
const inteiros = (centavos: number) => reais(Math.round(Math.abs(centavos) / 100))

/** A mudança em uma frase simples, com o mês e o valor. Nome e valor respeitam o olho fechado. */
export function fraseDaMudanca(m: Mudanca): string {
  const [ano, mes, dia] = m.quando.split('-')
  const mesEscrito = `${mesCurto(m.quando).split('/')[0]}/${ano}`
  const data = dia ? `No dia ${dia}/${mes}/${ano}` : `Em ${mesEscrito}`
  const partes: string[] = []
  if (m.valorUnico !== null) partes.push(`entra ${inteiros(m.valorUnico)} de uma vez`)
  if (m.efeitoMes === null) partes.push('não dá para calcular o efeito por mês')
  else if (m.efeitoMes < 0) partes.push(`menos ${inteiros(m.efeitoMes)} por mês${SE_NAO[m.tipo] ?? ''}`)
  else if (m.efeitoMes > 0) partes.push(`mais ${inteiros(m.efeitoMes)} por mês`)
  else partes.push('a renda do mês não muda')
  return `${data} ${O_QUE_ACONTECE[m.tipo](textoPrivado(m.nome))}: ${partes.join('; ')}.`
}
