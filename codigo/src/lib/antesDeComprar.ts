// Antes de comprar: o conselheiro de compras do Orçamento, começando pela viagem da família (dono, 23/12/2026).
// Compara pagar agora, parcelar ou esperar 6 meses: se cabe no caixa e quanto cada saída tira de 2029.
// Só a conta, em centavos e em cima de uma cópia do plano. Nada é gravado.
import {
  compararMes,
  emModoRenda,
  futuro,
  impacto2029,
  mesDaData,
  mesesDevendo,
  proximoMes,
  type Centavos,
  type FuturoEntrada,
  type Mes,
} from './futuro'
import { mesMais, parcelasDe } from './plano'

export interface CompraEmEstudo {
  /** preço de hoje */
  valor: Centavos
  /** em quantas vezes sem juros; 1 = só à vista */
  parcelas: number
  /** preço esperando 6 meses; sem ele, o mesmo de hoje */
  valorDepois?: Centavos
}
export type Saida = 'agora' | 'parcelar' | 'esperar'
export interface SaidaComparada {
  saida: Saida
  total: Centavos
  /** o que sai por mês (a maior parcela) */
  porMes: Centavos
  de: Mes
  ate: Mes
  /** quanto tira por mês de 2029; null = o rendimento não repõe a inflação */
  tira: Centavos | null
  /** 'aperta' = um mês que estava bem fica abaixo do piso; 'ja apertado' = isso já acontece sem a compra */
  caixa: 'cabe' | 'aperta' | 'ja apertado'
  /** primeiro mês que aperta por causa da compra */
  mesQueAperta: Mes | null
}
export interface Comparacao {
  saidas: SaidaComparada[]
  /** a que cabe no caixa e menos tira de 2029; null = nenhuma cabe, ou não dá para comparar */
  menosTira: Saida | null
}

export const ESPERA_MESES = 6
export const MAXIMO_DE_PARCELAS = 12

type Pagamento = { mes: Mes; valor: Centavos }

/**
 * null = valor ou parcelas inválidos, ou a virada já chegou. Saída com pagamento em 2029 ou depois não aparece: o plano
 * só enxerga o caixa até dezembro de 2028, e mostrar só um pedaço faria a compra parecer mais barata.
 */
export function compararCompra(e: FuturoEntrada, c: CompraEmEstudo): Comparacao | null {
  const depois = c.valorDepois ?? c.valor
  const inteiro = (v: number) => Number.isInteger(v) && v > 0
  if (!inteiro(c.valor) || !inteiro(depois) || !inteiro(c.parcelas) || c.parcelas > MAXIMO_DE_PARCELAS) return null
  if (emModoRenda(e)) return null

  const mes = proximoMes(mesDaData(e.hoje))
  const antes = futuro(e).linha
  const apertadoAntes = mesesDevendo(antes)

  const comparar = (saida: Saida, pagamentos: Pagamento[]): SaidaComparada[] => {
    const ate = pagamentos[pagamentos.length - 1].mes
    if (compararMes(ate, e.parametros.virada) >= 0) return []
    const desvios = pagamentos.map((p, i) => ({ ...p, origem: `compra:${i}` }))
    const linha = futuro({ ...e, desvios: [...e.desvios, ...desvios] }).linha
    const apertado = mesesDevendo(linha)
    const mesQueAperta = linha.find(l => apertado.has(l.mes) && !apertadoAntes.has(l.mes))?.mes ?? null
    const perdas = pagamentos.map(p => impacto2029(e, p).perda_renda_mensal)
    return [
      {
        saida,
        total: pagamentos.reduce((s, p) => s + p.valor, 0),
        porMes: Math.max(...pagamentos.map(p => p.valor)),
        de: pagamentos[0].mes,
        ate,
        tira: perdas.some(p => p === null) ? null : perdas.reduce<number>((s, p) => s + p!, 0),
        caixa: mesQueAperta ? 'aperta' : apertadoAntes.size ? 'ja apertado' : 'cabe',
        mesQueAperta,
      },
    ]
  }

  const saidas = [
    ...comparar('agora', [{ mes, valor: c.valor }]),
    ...(c.parcelas > 1
      ? comparar(
          'parcelar',
          parcelasDe(c.valor / 100, c.parcelas).map((v, i) => ({ mes: mesMais(mes, i), valor: Math.round(v * 100) })),
        )
      : []),
    ...comparar('esperar', [{ mes: mesMais(mes, ESPERA_MESES), valor: depois }]),
  ]
  const boas = saidas.filter(s => s.caixa === 'cabe' && s.tira !== null)
  return { saidas, menosTira: boas.length ? boas.reduce((a, b) => (b.tira! < a.tira! ? b : a)).saida : null }
}
