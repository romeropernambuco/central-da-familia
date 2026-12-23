// Viagem da família (dono, 23/12/2026): o teto que 2029 aguenta e o cofrinho do cruzeiro sem destino.
// A comparação das três saídas mora em lib/antesDeComprar.ts. As viagens com destino moram em lib/viagem.ts.
// Só conta, em centavos e em cima de uma cópia do plano. Nada é gravado nem pago.
import { compararCompra, type Comparacao, type CompraEmEstudo, type Saida, type SaidaComparada } from './antesDeComprar'
import {
  cabeDesejo,
  diasDoMes,
  emModoRenda,
  futuro,
  impacto2029,
  listaMeses,
  mesAnterior,
  mesDaData,
  mesesDevendo,
  proximoMes,
  rendimentoMes,
  type Centavos,
  type Desejo,
  type FuturoEntrada,
  type Mes,
} from './futuro'
import { mesMais, parcelasDe } from './plano'
import { numerosRumo2029 } from './rumo2029'

/** R$ 100 milhões: acima disso é erro de digitação. */
export const VALOR_MAXIMO: Centavos = 100_000_000_00
const PASSO_DO_TETO = 100_00
const UM_REAL = 100

export type Reserva = 'cabe' | 'aperta' | 'ja apertado'

/** Maior múltiplo do passo, até `ate`, que ainda passa em ok(). ok() só pode ir de sim para não. */
function maiorQuePassa(ok: (v: Centavos) => boolean, passo: Centavos, ate: Centavos): Centavos {
  let passa = 0
  let naoPassa = Math.floor(ate / passo)
  if (ok(naoPassa * passo)) return naoPassa * passo
  while (naoPassa - passa > 1) {
    const meio = Math.floor((passa + naoPassa) / 2)
    if (ok(meio * passo)) passa = meio
    else naoPassa = meio
  }
  return passa * passo
}

const pagamentos = (valor: Centavos, vezes: number, de: Mes) =>
  parcelasDe(valor / 100, vezes).map((v, i) => ({
    mes: mesMais(de, i),
    valor: Math.round(v * 100),
    origem: `viagem:${i}`,
  }))
const comViagem = (e: FuturoEntrada, valor: Centavos, vezes: number, de: Mes): FuturoEntrada => ({
  ...e,
  desvios: [...e.desvios, ...pagamentos(valor, vezes, de)],
})

/** Os meses que já ficam abaixo da reserva sem viagem nenhuma. A conta é cara e se repete: guarda a última de cada plano. */
const apertadosSemViagem = new WeakMap<FuturoEntrada, Set<Mes>>()
function apertadosAntes(e: FuturoEntrada): Set<Mes> {
  const guardado = apertadosSemViagem.get(e)
  if (guardado) return guardado
  const meses = mesesDevendo(futuro(e).linha)
  apertadosSemViagem.set(e, meses)
  return meses
}

/** A reserva aguenta estes pagamentos? 'aperta' = um mês que estava bem deixa de estar. */
function reservaDepois(e: FuturoEntrada, desvios: FuturoEntrada['desvios']): Reserva {
  const antes = apertadosAntes(e)
  const depois = mesesDevendo(futuro({ ...e, desvios: [...e.desvios, ...desvios] }).linha)
  if ([...depois].some(m => !antes.has(m))) return 'aperta'
  return antes.size ? 'ja apertado' : 'cabe'
}

export interface Teto {
  saida: Saida
  valor: Centavos
  /** o que impede uma viagem maior: o limite escolhido para 2029 ou a reserva */
  segura: '2029' | 'reserva'
}

/** Maior valor, de passo em passo, que não derruba a reserva. `naoPassa` já é um valor que derruba. */
function maiorQueAReservaAguenta(e: FuturoEntrada, naoPassa: Centavos, vezes: number, de: Mes): Centavos {
  const sobra = (passos: number) => {
    const linha = futuro(comViagem(e, passos * PASSO_DO_TETO, vezes, de)).linha
    return {
      folga: Math.min(...linha.map(l => l.saldo_final - l.piso)),
      cabe: !mesesDevendo(linha).size,
    }
  }
  let a = 0
  let b = naoPassa / PASSO_DO_TETO
  let folgaA = sobra(a).folga
  let folgaB = sobra(b).folga
  // A sobra cai quase em linha reta: mira onde ela zera, em vez de ir sempre pela metade. Cada tentativa custa caro.
  for (let volta = 0; b - a > 1; volta++) {
    const mira = volta < 6 ? a + Math.floor((folgaA / (folgaA - folgaB)) * (b - a)) + (volta % 2) : (a + b) / 2
    const meio = Number.isFinite(mira) ? Math.min(b - 1, Math.max(a + 1, Math.floor(mira))) : Math.floor((a + b) / 2)
    const { folga, cabe } = sobra(meio)
    if (cabe) [a, folgaA] = [meio, folga]
    else [b, folgaB] = [meio, folga]
  }
  return a * PASSO_DO_TETO
}

/** O maior valor de cada saída, de R$ 100 em R$ 100. null = não dá para calcular. */
export function tetosDaViagem(e: FuturoEntrada, limite: Centavos, parcelas: number): Teto[] | null {
  const saidas = compararCompra(e, { valor: VALOR_MAXIMO, parcelas })?.saidas
  if (!saidas?.length || saidas.some(s => !s.tira)) return null
  return saidas.map(({ saida, tira, de }) => {
    if (apertadosAntes(e).size) return { saida, valor: 0, segura: 'reserva' }
    const vezes = saida === 'parcelar' ? parcelas : 1
    const passaDoLimite = (v: Centavos) =>
      v > VALOR_MAXIMO ||
      pagamentos(v, vezes, de).reduce((s, p) => s + impacto2029(e, p).perda_renda_mensal!, 0) > limite
    // O efeito cresce na mesma proporção do valor: estima pelo máximo e acerta pela conta real.
    const estimado = Math.floor(((limite / tira!) * VALOR_MAXIMO) / PASSO_DO_TETO) * PASSO_DO_TETO
    let valor = Math.min(VALOR_MAXIMO, estimado)
    while (valor > 0 && passaDoLimite(valor)) valor -= PASSO_DO_TETO
    while (!passaDoLimite(valor + PASSO_DO_TETO)) valor += PASSO_DO_TETO
    if (reservaDepois(e, pagamentos(valor, vezes, de)) === 'cabe') return { saida, valor, segura: '2029' }
    return { saida, valor: maiorQueAReservaAguenta(e, valor, vezes, de), segura: 'reserva' }
  })
}

/** Preço em que esperar tira o mesmo que a melhor das outras saídas que cabem. Acima dele, esperar deixa de valer. */
export function precoQueEmpata(e: FuturoEntrada, c: Comparacao): { outra: Saida; preco: Centavos } | null {
  const esperar = c.saidas.find(s => s.saida === 'esperar')
  const outras = c.saidas.filter(s => s.saida !== 'esperar' && s.caixa === 'cabe' && s.tira !== null)
  if (!esperar || !outras.length) return null
  const melhor = outras.reduce((a, b) => (b.tira! < a.tira! ? b : a))
  const vale = (valor: Centavos) => impacto2029(e, { mes: esperar.de, valor }).perda_renda_mensal! <= melhor.tira!
  return { outra: melhor.saida, preco: maiorQuePassa(vale, UM_REAL, VALOR_MAXIMO) }
}

const desejoDe = (valor: Centavos, mes: Mes): Desejo => ({
  id: 'viagem-da-familia',
  dono: '',
  valor,
  mes,
  volta_de: 'nada',
  volta: 0,
  volta_mes: null,
  antecipado: null,
  volta_certa: false,
})

const primeiroMes = (e: FuturoEntrada) => proximoMes(mesDaData(e.hoje))
/** Primeiro mês em que o valor inteiro cabe de uma vez, pela conta de desejos do app. */
export const caberiaEm = (e: FuturoEntrada, valor: Centavos): Mes | null =>
  cabeDesejo(e, desejoDe(valor, primeiroMes(e))).caberia_em
/** Quanto este dinheiro viraria até a virada de 2029 se ficasse rendendo. */
export const seFicarRendendo = (e: FuturoEntrada, valor: Centavos): Centavos =>
  impacto2029(e, { mes: primeiroMes(e), valor }).valor_na_virada
/** Quanto falta por mês em 2029 sem viagem nenhuma. Negativo = sobra. Sem a margem de segurança. */
export const falta2029SemViagem = (e: FuturoEntrada): Centavos => numerosRumo2029(futuro(e), e).falta_sem_margem

export interface Estudo {
  compra: CompraEmEstudo
  comparacao: Comparacao
  /** a saída que cabe e menos tira de 2029 */
  melhor: SaidaComparada | null
  /** só quando esperar é a melhor e ninguém disse o preço de daqui a 6 meses */
  empate: { outra: Saida; preco: Centavos } | null
  /** só quando nenhuma saída cabe: o mês em que caberia de uma vez */
  caberia: Mes | null
  rendendo: Centavos
}
/** Tudo o que a tela diz sobre a viagem digitada. null = a conta não vale (2029 já chegou). */
export function estudarViagem(e: FuturoEntrada, compra: CompraEmEstudo): Estudo | null {
  const comparacao = compararCompra(e, compra)
  if (!comparacao?.saidas.length) return null
  const melhor = comparacao.saidas.find(s => s.saida === comparacao.menosTira) ?? null
  const semPreco = compra.valorDepois === undefined
  return {
    compra,
    comparacao,
    melhor,
    empate: melhor?.saida === 'esperar' && semPreco ? precoQueEmpata(e, comparacao) : null,
    caberia: comparacao.saidas.every(s => s.caixa === 'aperta') ? caberiaEm(e, compra.valor) : null,
    rendendo: seFicarRendendo(e, compra.valor),
  }
}

/* ---------- o cofrinho ---------- */

export interface CofrinhoPlanejado {
  meta: Centavos
  ja: Centavos
  porMes: Centavos
}
export interface UsoDoCofrinho {
  /** quanto usar a meta inteira neste mês tira por mês de 2029 */
  tira: Centavos | null
  rendendo: Centavos
  reserva: Reserva
}
export interface CofrinhoCalculado {
  linha: { mes: Mes; saldo: Centavos }[]
  /** null = não enche até o último mês que o plano enxerga */
  cheio: Mes | null
  uso: UsoDoCofrinho | null
}

/** Os meses que o plano enxerga: do mês que vem até o mês antes da virada. */
const mesesDoPlano = (e: FuturoEntrada) =>
  emModoRenda(e) || primeiroMes(e) >= e.parametros.virada
    ? []
    : listaMeses(primeiroMes(e), mesAnterior(e.parametros.virada))

/** Mês a mês: rende como o resto do dinheiro e recebe o depósito no fim do mês. */
function encher(e: FuturoEntrada, meses: Mes[], ja: Centavos, porMes: Centavos) {
  const p = e.parametros
  let saldo = ja
  return meses.map(mes => {
    saldo += rendimentoMes(saldo, p.taxa_bruta_ano[Number(mes.slice(0, 4))], p.aliq_proj, diasDoMes(mes)) + porMes
    return { mes, saldo }
  })
}

function usarNoMes(e: FuturoEntrada, meta: Centavos, mes: Mes): UsoDoCofrinho {
  const { perda_renda_mensal, valor_na_virada } = impacto2029(e, { mes, valor: meta })
  return {
    tira: perda_renda_mensal,
    rendendo: valor_na_virada,
    reserva: reservaDepois(e, [{ mes, valor: meta, origem: 'cofrinho' }]),
  }
}

/** Em que mês o cofrinho enche e o que usar o dinheiro nesse mês tira de 2029. */
export function calcularCofrinho(e: FuturoEntrada, c: CofrinhoPlanejado): CofrinhoCalculado {
  const linha = encher(e, mesesDoPlano(e), c.ja, c.porMes)
  const cheio = linha.find(l => l.saldo >= c.meta)?.mes ?? null
  return { linha, cheio, uso: cheio ? usarNoMes(e, c.meta, cheio) : null }
}

/** Quanto guardar por mês, em reais inteiros, para a meta estar completa neste mês. null = mês fora do plano. */
export function guardarPara(
  e: FuturoEntrada,
  c: CofrinhoPlanejado,
  mes: Mes,
): (UsoDoCofrinho & { porMes: Centavos }) | null {
  const meses = mesesDoPlano(e).filter(m => m <= mes)
  if (meses[meses.length - 1] !== mes) return null
  const saldoCom = (porMes: Centavos) => encher(e, meses, c.ja, porMes)[meses.length - 1].saldo
  const parado = saldoCom(0)
  let porMes = 0
  if (parado < c.meta) {
    // O saldo cresce quase na mesma proporção do depósito: estima e acerta de real em real.
    const cadaReal = (saldoCom(c.meta) - parado) / c.meta
    porMes = Math.ceil((c.meta - parado) / cadaReal / UM_REAL) * UM_REAL
    while (porMes >= UM_REAL && saldoCom(porMes - UM_REAL) >= c.meta) porMes -= UM_REAL
    while (saldoCom(porMes) < c.meta) porMes += UM_REAL
  }
  return { porMes, ...usarNoMes(e, c.meta, mes) }
}

/** A reserva aguenta o cofrinho usado neste mês depois de a viagem ser paga? */
export function reservaComAsDuas(
  e: FuturoEntrada,
  viagem: { valor: Centavos; vezes: number; de: Mes },
  meta: Centavos,
  mes: Mes,
): Reserva {
  return usarNoMes(comViagem(e, viagem.valor, viagem.vezes, viagem.de), meta, mes).reserva
}

/* ---------- o que fica guardado ---------- */

/** Como o cofrinho de oportunidade fica em config_familia, em reais. */
export interface CofrinhoGuardado {
  meta: number
  ja: number
  porMes: number
}

/** O que veio da configuração: número errado, negativo ou grande demais não vira cofrinho. */
export function lerCofrinho(v: unknown): CofrinhoGuardado | null {
  if (!v || typeof v !== 'object') return null
  const { meta, ja, porMes } = v as Partial<Record<keyof CofrinhoGuardado, unknown>>
  const bom = (x: unknown): x is number =>
    typeof x === 'number' && Number.isFinite(x) && x >= 0 && x * 100 <= VALOR_MAXIMO
  return bom(meta) && meta > 0 && bom(ja) && bom(porMes) ? { meta, ja, porMes } : null
}
