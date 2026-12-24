// Regra do dono: aplicação sem taxa informada é "falta informar", nunca um rendimento de zero.
// Hoje a troca de formato (entradaDoBanco) entrega taxa zero, calada, quando o cadastro veio sem o percentual, quando
// veio com zero ou quando a taxa do dia não chegou. Este arquivo NÃO muda essa troca (o número que está no ar espera
// o dono): só MEDE o que falta e mostra 2029 em faixa, do pior caso ao caso em que esse dinheiro rende como o resto.
import { futuro, type FuturoEntrada } from './futuro'
import { entradaDoBanco, type FuturoBanco } from './futuroReceitas'
import { reais } from './formato'
import { numerosRumo2029 } from './rumo2029'

export type MotivoDaFalta = 'sem taxa' | 'taxa zero' | 'sem a taxa do dia'

export interface AplicacaoSemTaxa {
  id: string
  banco: string
  titular: string | null
  /** centavos */
  saldo: number
  motivo: MotivoDaFalta
}

export interface FaltaInformar {
  aplicacoes: AplicacaoSemTaxa[]
  /** o banco não mandou o dinheiro parado na conta: a conta de 2029 segue sem ele, e isso não é o mesmo que ter zero */
  semSaldoDeConta: boolean
  /** soma dos saldos das aplicações da lista, em centavos */
  total: number
}

/** Uma ponta da faixa, em centavos por mês. `falta` negativa quer dizer sobra. */
export interface PontaDaFaixa {
  renda: number
  falta: number
}

export interface Faixa {
  /** pior caso: o que falta informar não rende nada (é a conta que está no ar hoje) */
  piso: PontaDaFaixa
  /** o que falta informar rende como o resto do dinheiro da família */
  teto: PontaDaFaixa
  /** quanto de renda por mês depende do que falta informar (teto menos piso), em centavos */
  diferenca: number
}

type AplicacaoDoBanco = FuturoBanco['aplicacoes'][number]

/** A poupança fica de fora: ela tem regra própria de rendimento e não depende do percentual nem da taxa do dia.
 *  O problema do próprio cadastro vem antes da taxa do dia, porque continua valendo depois que a taxa chegar. */
function motivoDaFalta(a: AplicacaoDoBanco, temTaxaDoDia: boolean): MotivoDaFalta | null {
  if (a.tipo === 'poupanca') return null
  const texto = a.pct_cdi == null ? '' : String(a.pct_cdi).trim()
  if (texto === '' || !Number.isFinite(Number(texto))) return 'sem taxa'
  if (Number(texto) === 0) return 'taxa zero'
  return temTaxaDoDia ? null : 'sem a taxa do dia'
}

/** O que a família ainda precisa dizer para a conta de 2029 deixar de ser chute. Não muda nenhum número. */
export function oQueFaltaInformar(j: FuturoBanco): FaltaInformar {
  const temTaxaDoDia = j.cdi_hoje?.pct_ano != null
  const aplicacoes = (j.aplicacoes || []).flatMap(a => {
    const motivo = motivoDaFalta(a, temTaxaDoDia)
    if (!motivo) return []
    const item: AplicacaoSemTaxa = {
      id: String(a.id),
      banco: a.banco,
      titular: a.titular_nome ?? null,
      saldo: Number(a.saldo_centavos) || 0,
      motivo,
    }
    return [item]
  })
  return {
    aplicacoes,
    semSaldoDeConta: j.saldo_caixa == null,
    total: aplicacoes.reduce((soma, a) => soma + a.saldo, 0),
  }
}

function ponta(entrada: FuturoEntrada): PontaDaFaixa {
  const n = numerosRumo2029(futuro(entrada), entrada)
  // a mesma falta que a tela do Rumo mostra (com a margem de segurança); sem ela (taxa real zerada), a falta simples
  return { renda: n.renda, falta: n.falta_com_margem ?? n.falta_sem_margem }
}

/**
 * 2029 em faixa, em vez de um número só que parece certo e não é.
 * Piso: a conta como está hoje (o que falta informar rendendo nada). Teto: as mesmas aplicações sem taxa própria, e aí
 * o motor usa nelas a taxa do ano da família. null quando nenhuma aplicação está sem taxa, ou quando a conta de 2029
 * nem sai (falta a Selic e o IPCA). Só o saldo da conta faltando não gera faixa: não há como chutar esse valor.
 */
export function faixaDe2029(j: FuturoBanco): Faixa | null {
  const afetadas = new Set(oQueFaltaInformar(j).aplicacoes.map(a => a.id))
  if (afetadas.size === 0) return null
  // percentual ilegível derrubaria a troca de formato; aqui ele entra como zero, que é o que ela já faz com o vazio
  const copia: FuturoBanco = {
    ...j,
    aplicacoes: j.aplicacoes.map(a => (afetadas.has(String(a.id)) ? { ...a, pct_cdi: 0 } : a)),
  }
  const entrada = entradaDoBanco(copia).entrada
  if (!entrada) return null
  const comoORestoDoDinheiro: FuturoEntrada = {
    ...entrada,
    aplicacoes: entrada.aplicacoes.map(a => (afetadas.has(a.id) ? { ...a, taxa_bruta_anual: undefined } : a)),
  }
  const piso = ponta(entrada)
  const teto = ponta(comoORestoDoDinheiro)
  return { piso, teto, diferenca: teto.renda - piso.renda }
}

const plural = (n: number, um: string, varios: string) => (n === 1 ? um : varios)
/** "faltar R$ 4.100" ou "sobrar R$ 900": a tela nunca mostra sinal de menos. */
const faltarOuSobrar = (centavos: number) => `${centavos < 0 ? 'sobrar' : 'faltar'} ${reais(Math.abs(centavos) / 100)}`

/** A frase para a família, sem jargão e sem nunca dizer que a aplicação rende zero. null quando não falta nada. */
export function fraseDoQueFalta(f: FaltaInformar, faixa: Faixa | null): string | null {
  const partes: string[] = []
  const n = f.aplicacoes.length
  if (n > 0) {
    const quantas = `${n} ${plural(n, 'aplicação', 'aplicações')} (${reais(f.total / 100)})`
    // quando o cadastro está completo e só a taxa do dia não veio, a família não tem o que digitar: é esperar
    partes.push(
      f.aplicacoes.every(a => a.motivo === 'sem a taxa do dia')
        ? `A taxa de hoje ainda não chegou: não dá para saber quanto ${plural(n, 'rende', 'rendem')} ${quantas}.`
        : `Falta informar quanto ${plural(n, 'rende', 'rendem')} ${quantas}.`,
    )
    if (faixa)
      partes.push(
        faixa.piso.falta === faixa.teto.falta
          ? 'Por enquanto isso não muda a conta de 2029.'
          : `Enquanto isso, 2029 fica entre ${faltarOuSobrar(faixa.piso.falta)} e ${faltarOuSobrar(faixa.teto.falta)} por mês.`,
      )
  }
  if (f.semSaldoDeConta)
    partes.push(
      n > 0
        ? 'Também falta informar o dinheiro parado na conta.'
        : 'Falta informar o dinheiro parado na conta: a conta de 2029 está sem ele.',
    )
  return partes.length ? partes.join(' ') : null
}
