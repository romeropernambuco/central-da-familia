// Tudo que rende e o efeito em 2029, na Carteira (desenho aprovado pelo dono em 23/12/2026). Só conta, sem tela.
// Quem calcula 2029 é o motor (lib/futuro); aqui só se muda uma cópia da entrada e se compara. Valores em reais.
import type { RecebimentoTela } from '../api/tipos'
import { contaDoNegocio, type Negocio } from './dinheiroNaRua'
import { centavos } from './formato'
import { futuro, type FuturoEntrada } from './futuro'
import { montarMesa } from './mesaDecisoes'
import { numerosRumo2029 } from './rumo2029'

const paraMotor = (v: number) => Math.round(v * 100)
const falta = (e: FuturoEntrada) => numerosRumo2029(futuro(e), e).falta_com_margem

export interface MudancaNoPlano {
  /** dinheiro a mais (ou a menos, negativo) agora, uma vez só */
  agora?: number
  /** gasto a mais (ou a menos, negativo) todo mês, até 2029 e depois */
  porMes?: number
}
/** Quanto 2029 melhora por mês com a mudança; negativo = piora; null = o motor não consegue calcular. */
export function efeitoNoPlano(e: FuturoEntrada, m: MudancaNoPlano): number | null {
  const porMes = paraMotor(m.porMes ?? 0)
  const p = e.parametros
  const antes = falta(e)
  const depois = falta({
    ...e,
    saldo_caixa: e.saldo_caixa + paraMotor(m.agora ?? 0),
    parametros: { ...p, teto_mes: p.teto_mes + porMes, gasto_2029_hoje: p.gasto_2029_hoje + porMes },
  })
  return antes === null || depois === null ? null : Math.round(antes - depois) / 100
}

/** Quanto 2029 ganha por mês se `valor` for guardado todo mês, do mês que vem até a virada. */
export function efeitoDeGuardarTodoMes(e: FuturoEntrada, valor: number): number | null {
  const efeito = montarMesa(e, [{ id: 'todo-mes', tipo: 'guardar', valor: paraMotor(valor) }], []).decisoes[0].sozinha
  return efeito === null ? null : efeito / 100
}

// ---------------------------------------------------------------- 2029

export interface AluguelQueRende {
  id: string
  apelido: string
  /** o que o inquilino paga */
  bruto: number
  /** o que sobra por mês, depois de custos e imposto */
  liquido: number
  /** o contrato vai longe o bastante para contar em 2029 */
  conta: boolean
}
export interface Rumo {
  /** quanto do que a família precisa já está coberto, em % */
  cobre: number | null
  renda: number
  dasAplicacoes: number
  dosAlugueis: number
  rendaCerta: number
  gasto: number
  margem: number | null
  valorDosImoveis: number
  alugueis: AluguelQueRende[]
}
export function rumoDaCarteira(e: FuturoEntrada): Rumo {
  const s = futuro(e)
  const n = numerosRumo2029(s, e)
  const bruto = new Map((e.imoveis ?? []).map(i => [i.id, i.aluguel_bruto]))
  return {
    cobre: n.cobre_pct,
    renda: n.renda / 100,
    dasAplicacoes: s.renda_sustentavel / 100,
    dosAlugueis: (s.aluguel_liquido_2029 ?? 0) / 100,
    rendaCerta: e.parametros.renda_certa_2029 / 100,
    gasto: n.gasto_necessario / 100,
    margem: n.margem === null ? null : n.margem / 100,
    valorDosImoveis: (s.patrimonio_imoveis ?? 0) / 100,
    alugueis: (s.imoveis ?? [])
      .filter(i => i.uso !== 'mora' && !i.vendido && (bruto.get(i.id) ?? 0) > 0)
      .map(i => ({
        id: i.id,
        apelido: i.apelido,
        bruto: (bruto.get(i.id) ?? 0) / 100,
        liquido: i.aluguel_liquido_mes / 100,
        conta: i.entra_na_conta,
      })),
  }
}

// ---------------------------------------------------------------- dinheiro que está fora

export interface DinheiroFora {
  /** emprestado a alguém e ainda não voltou; null = nenhum empréstimo anotado */
  emprestado: number | null
  /** posto em negócios e ainda não voltou */
  emNegocios: number
  /** o que voltou de negócios neste mês; null = nada anotado */
  retorno: number | null
  /** cada empréstimo com prazo por vencer, para simular a volta */
  voltas: { mes: string; valor: number }[]
}

/**
 * O que está na rua não conta para 2029 até voltar. O retorno pode estar anotado no negócio e também em Recebimentos:
 * valor igual no mesmo mês é o mesmo dinheiro e conta uma vez só.
 */
export function dinheiroFora(
  negocios: readonly Negocio[],
  recebimentos: readonly Pick<RecebimentoTela, 'tipo' | 'recebido_em' | 'valor' | 'valor_recebido'>[],
  hoje: string,
): DinheiroFora {
  const mes = hoje.slice(0, 7)
  const noMes = (data: string | null) => !!data && data.slice(0, 7) === mes && data.slice(0, 10) <= hoje
  const somar = (l: number[]) => centavos(l.reduce((s, x) => s + x, 0))
  const abertos = negocios
    .filter(n => !n.encerrado_em)
    .map(n => ({ n, naRua: contaDoNegocio(n, hoje, 0).na_rua }))
    .filter(x => x.naRua > 0)
  const emprestimos = abertos.filter(x => x.n.tipo === 'emprestimo')
  const voltou = negocios
    .filter(n => n.tipo !== 'emprestimo')
    .flatMap(n => n.movimentos.filter(m => m.tipo === 'voltou' && noMes(m.data)).map(m => centavos(m.valor)))
  const jaVistos = [...voltou]
  const soRecebidos = recebimentos
    .filter(r => r.tipo === 'retorno' && noMes(r.recebido_em))
    .map(r => centavos(r.valor_recebido ?? r.valor))
    .filter(v => {
      const i = jaVistos.indexOf(v)
      if (i >= 0) jaVistos.splice(i, 1)
      return i < 0
    })
  const retornos = [...voltou, ...soRecebidos]
  return {
    emprestado: emprestimos.length ? somar(emprestimos.map(x => x.naRua)) : null,
    emNegocios: somar(abertos.filter(x => x.n.tipo !== 'emprestimo').map(x => x.naRua)),
    retorno: retornos.length ? somar(retornos) : null,
    voltas: emprestimos
      .filter(x => x.n.prazo.slice(0, 7) > mes)
      .map(x => ({ mes: x.n.prazo.slice(0, 7), valor: x.naRua })),
  }
}

/** Quanto 2029 ganha por mês se o emprestado voltar nos prazos e for guardado; null = sem prazo por vencer até 2028. */
export function efeitoDaVolta(e: FuturoEntrada, voltas: DinheiroFora['voltas']): number | null {
  const antesDaVirada = voltas.filter(v => v.mes < e.parametros.virada)
  if (!antesDaVirada.length) return null
  const depois = falta({
    ...e,
    recebimentos: [
      ...e.recebimentos,
      ...antesDaVirada.map((v, i) => ({
        id: `simular:volta:${i}`,
        dono: '',
        valor: paraMotor(v.valor),
        mes_previsto: v.mes,
        mes_novo: null,
        certo: true,
        recebido: false,
      })),
    ],
  })
  const antes = falta(e)
  return antes === null || depois === null ? null : Math.round(antes - depois) / 100
}
