// A previsão da Caixa da Família dentro da conta de 2029 (só leitura, nada é gravado).
// O guardado de cada mês é o que a aba Projeção mostra (lib/projecaoRitmo): ele já traz salários, contas, dívidas e
// rendimento. Por isso tudo o que a Central tem no cadastro para esses meses SAI da conta, e no lugar entra um valor por
// mês, o que falta para o motor chegar exatamente no guardado da Caixa. Uma compra ou decisão em teste entra por cima.
import {
  compararMes,
  Dec,
  fatorInflacao,
  futuro,
  mesDaData,
  proximoMes,
  rendimentoMes,
  diasDoMes,
  type FuturoEntrada,
  type Mes,
} from './futuro'
import { mesCurto } from './formato'
import type { EntradaPronta } from './futuroReceitas'
import { quandoFoi, type MesProjecao, type Projecao } from './projecao'
import { ritmo } from './projecaoRitmo'
import { estenderTaxas } from './rumo2029'

const ULTIMO_MES = '2031-12'
/** Começo do texto que lib/futuroReceitas põe em `confirmar` quando a família não informou o gasto. */
const SEM_GASTO = 'gasto por mês em 2029'

export interface DaCaixa {
  /** o que troca na entrada do motor */
  troca: Partial<FuturoEntrada>
  /** último mês seguido que a Caixa prevê */ ate: Mes
  geradoEm: string | null
  /** mês de hoje: os dois guardados abaixo são dele, em centavos */ mes: Mes
  guardadoCentral: number
  /** como a Caixa prevê fechar o mês de hoje */ guardadoCaixa: number
  /** de onde veio o gasto de 2029, nesta ordem: Objetivo, média de 2029 na Caixa, soma dos limites; 'falta' = nenhum */
  gasto: 'familia' | 'caixa' | 'limites' | 'falta'
  /** compras da lista da Central que ficaram fora desta conta */ comprasFora: number
}

/** O que o Rumo precisa saber da previsão (lib/rumo2029); sem ela, nada. */
export const previsaoNoRumo = ({ daCaixa, entrada }: EntradaPronta) =>
  daCaixa && entrada ? { ate: daCaixa.ate, receitas: entrada.recebimentos } : undefined

export function fonteDaPrevisao(geradoEm: string | null): string {
  const quando = quandoFoi(geradoEm)
  return `Previsão da Caixa da Família, ${/^\d/.test(quando) ? `de ${quando.slice(0, 5)}` : 'sem data'}`
}

/** 'AAAA-MM' do mês da Caixa; sem ano e mês, vale a ordem (0 = out/2026). */
function mesDe(m: MesProjecao): Mes {
  const n = m.ano > 0 && m.mes >= 1 && m.mes <= 12 ? m.ano * 12 + m.mes - 1 : 2026 * 12 + 9 + m.ordem
  return `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, '0')}`
}

/** Guardado de cada mês em centavos, só onde a Caixa mandou número de verdade. Mês repetido não vale. */
function guardadoPorMes(p: Projecao): Map<Mes, number> {
  const porOrdem = new Map(ritmo(p).map(x => [x.ordem, x.projetado]))
  const valores = new Map<Mes, number>()
  const repetidos = new Set<Mes>()
  for (const m of p.meses) {
    const mes = mesDe(m)
    if (valores.has(mes)) repetidos.add(mes)
    if (!m.faltando?.includes('fica')) valores.set(mes, Math.round(porOrdem.get(m.ordem)! * 100))
  }
  for (const mes of repetidos) valores.delete(mes)
  return valores
}

/** Média do que a Caixa prevê sair por mês em 2029 (centavos); null se faltar qualquer um dos 12 meses. */
function saidaDe2029(p: Projecao): number | null {
  const meses = p.meses.filter(m => mesDe(m).startsWith('2029-') && !m.faltando?.includes('sai'))
  if (meses.length !== 12 || new Set(meses.map(mesDe)).size !== 12) return null
  const media = Math.round((meses.reduce((t, m) => t + m.previstoSai, 0) * 100) / 12)
  return media > 0 ? media : null
}

/** Um valor por mês para o motor chegar no guardado da Caixa, descontado o que ele já põe sozinho. */
function fluxosAte(e: FuturoEntrada, guardado: Map<Mes, number>, ate: Mes) {
  const taxa_bruta_ano = estenderTaxas(e.parametros.taxa_bruta_ano)
  const parametros = {
    ...e.parametros,
    virada: proximoMes(ate),
    taxa_bruta_ano,
    ipca_ano: estenderTaxas(e.parametros.ipca_ano),
  }
  const recebimentos: FuturoEntrada['recebimentos'] = []
  const compromissos: FuturoEntrada['compromissos'] = []
  let antes = guardado.get(mesDaData(e.hoje))!
  // só o que o motor põe por conta própria: limite do mês, aluguel e venda com contrato
  for (const l of futuro({ ...e, parametros }).linha) {
    const fim = guardado.get(l.mes)!
    const rende = rendimentoMes(
      antes,
      taxa_bruta_ano[Number(l.mes.slice(0, 4))],
      e.parametros.aliq_proj,
      diasDoMes(l.mes),
    )
    const valor = fim - antes - rende - l.recebimentos - (l.alugueis ?? 0) + l.teto
    if (valor > 0)
      recebimentos.push({
        id: `caixa@${l.mes}`,
        dono: '',
        descricao: 'Previsão da Caixa',
        valor,
        mes_previsto: l.mes,
        mes_novo: null,
        certo: true,
        recebido: false,
      })
    else if (valor < 0) compromissos.push({ mes: l.mes, valor: -valor, tipo: 'conta_grande' })
    antes = fim
  }
  return { recebimentos, compromissos }
}

const pendente = (d: FuturoEntrada['desejos'][number]) => d.situacao !== 'feito' && d.situacao !== 'desisti'

const SEGUE_A_CENTRAL = 'A conta usa os números da Central.'

/** `ligar`, sem nunca derrubar a tela: se a conta com a previsão falhar, segue a de hoje, com aviso. */
export function ligarCaixa(ent: EntradaPronta, p: Projecao | null): { ent: EntradaPronta; aviso: string | null } {
  try {
    return ligar(ent, p)
  } catch {
    return { ent, aviso: `Não deu para usar a previsão da Caixa agora. ${SEGUE_A_CENTRAL}` }
  }
}

/**
 * Liga a previsão na conta. Sem previsão, ou com mês faltando até dez/2028, devolve a mesma entrada de hoje;
 * `aviso` diz por quê. O campo `entrada` nunca muda: a troca fica em `daCaixa` e vale em `entradaDoCenario`.
 */
function ligar(ent: EntradaPronta, p: Projecao | null): { ent: EntradaPronta; aviso: string | null } {
  const e = ent.entrada
  if (!p || !e) return { ent, aviso: null }
  const { virada, mes_base, ipca_ano } = e.parametros
  const mes = mesDaData(e.hoje)
  if (compararMes(mes, virada) >= 0) return { ent, aviso: null }

  const guardado = guardadoPorMes(p)
  let ate: Mes | null = null
  let falta = mes
  while (guardado.has(falta) && compararMes(falta, ULTIMO_MES) <= 0) {
    ate = falta
    falta = proximoMes(falta)
  }
  if (!ate || compararMes(falta, virada) < 0)
    return {
      ent,
      aviso: `A previsão da Caixa está sem o guardado de ${mesCurto(falta + '-01')}. ${SEGUE_A_CENTRAL}`,
    }

  const informado = !ent.confirmar.some(t => t.startsWith(SEM_GASTO))
  const media = informado ? null : saidaDe2029(p)
  // sem o Objetivo, `gasto_2029_hoje` já é a soma dos limites (lib/futuroReceitas)
  const daCentral = e.parametros.gasto_2029_hoje
  const gasto = informado ? 'familia' : media ? 'caixa' : daCentral > 0 ? 'limites' : 'falta'
  const parametros = {
    ...e.parametros,
    taxa_individual_sem_vencimento: false,
    // o motor corrige o gasto pela inflação até a virada; a média já é de 2029, então volta para o valor de hoje
    gasto_2029_hoje: media
      ? new Dec(media)
          .div(fatorInflacao(mes_base, virada, ipca_ano))
          .round()
          .toNumber()
      : daCentral,
  }
  const guardadoCaixa = guardado.get(mes)!
  const aplicado = e.aplicacoes.reduce((t, a) => t + a.saldo, 0)
  const base: FuturoEntrada = {
    ...e,
    parametros,
    saldo_caixa: guardadoCaixa - aplicado,
    // sem data de resgate, tudo rende junto: o rendimento do mês fica igual ao descontado em fluxosAte
    aplicacoes: e.aplicacoes.map(a => ({ ...a, resgate_previsto: null })),
    recebimentos: [],
    compromissos: [],
    dividas: [],
    desvios: [],
    desejos: [],
  }
  const { aplicacoes, saldo_caixa, dividas, desvios, desejos } = base
  const troca = { parametros, saldo_caixa, aplicacoes, dividas, desvios, desejos, ...fluxosAte(base, guardado, ate) }
  const textoDoGasto = {
    familia: null,
    limites: null,
    caixa: 'gasto de 2029 (por ora, a média do que a Caixa prevê sair por mês em 2029, com dívidas e parcelas)',
    falta: `${SEM_GASTO} (falta informar)`,
  }[gasto]
  return {
    aviso: null,
    ent: {
      ...ent,
      confirmar: ent.confirmar.map(t => (textoDoGasto && t.startsWith(SEM_GASTO) ? textoDoGasto : t)),
      daCaixa: {
        troca,
        ate,
        geradoEm: p.geradoEm,
        mes,
        guardadoCentral: aplicado + e.saldo_caixa,
        guardadoCaixa,
        gasto,
        comprasFora: e.desejos.filter(pendente).length,
      },
    },
  }
}
