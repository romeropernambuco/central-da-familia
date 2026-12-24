// A folha de pagamento da família no ano em que ela vive só de renda: em cada mês, quem paga, em que dia o dinheiro
// cai, que conta sai antes de a renda chegar e quanto precisa estar parado na conta para o saldo não furar.
// Só conta, sem tela e sem rede. Valores em centavos inteiros. O gasto do plano vem de quem chama (o do motor).
import { centavos, diasNoMes, plural } from './formato'
import type { FichaFonte, TipoFonte } from './fontesDeRenda'
import type { Mes } from './futuro'

/** A regra de quem paga cada conta. É uma escolha nossa, não um fato: a tela mostra este texto junto da conta. */
export const CONVENCAO =
  'Aluguel paga primeiro; depois as outras rendas certas; por último o que o guardado rende. ' +
  'Conta maior antes. (A confirmar com o dono.)'

// aluguel é a renda que menos mexe no guardado, por isso vem na frente; o rendimento das aplicações fica por último
const ORDEM_DE_QUEM_PAGA: Record<TipoFonte, number> = {
  aluguel: 0,
  renda_certa: 1,
  empresa: 1,
  energia_solar: 1,
  emprestado: 1,
  outro: 1,
  aplicacoes: 2,
}

export interface ContaFixa {
  id: string
  nome: string
  valor: number // centavos
  dia: number | null // dia do vencimento (1 a 31); null = falta informar
}

export interface EntradaFolha {
  ano?: number
  fichas: FichaFonte[]
  contas: ContaFixa[]
  gastoMes: number // gasto do plano por mês, em centavos, no dinheiro de janeiro do ano da folha
  caixaInicial?: number // o que já está na conta no dia 1 de janeiro, em centavos
}

export interface LinhaSemValor {
  fonteId: string
  nome: string
  tipo: TipoFonte
  certa: boolean
  dia: number | null // dia informado na ficha; null = falta informar
}
export interface LinhaEntrada extends LinhaSemValor {
  valor: number
  diaNoMes: number // dia em que a conta considera o dinheiro na mão (sem dia informado: o último do mês)
}
export interface ParteDaConta {
  fonteId: string
  tipo: TipoFonte
  valor: number
}
export interface ContaPaga {
  contaId: string
  nome: string
  valor: number
  dia: number | null
  partes: ParteDaConta[]
  falta: number // o que nenhuma renda certa cobriu; maior que zero = a conta NÃO está paga
}
export interface DiaDaFolha {
  dia: number
  saidas: number
  entradas: number
  saldoDepoisDasSaidas: number // saldo depois de pagar e antes de receber: é ele que mostra o aperto do dia
  saldo: number
}
export interface MesDaFolha {
  mes: Mes
  dias: number
  entradas: { certas: LinhaEntrada[]; incertas: LinhaEntrada[]; semValor: LinhaSemValor[] }
  totalCerto: number
  totalIncerto: number
  gasto: number
  sobra: number // totalCerto − o que sai no mês (o gasto do plano, ou as contas fixas quando passam dele); negativo = falta
  sobraComIncertas: number
  contasFixas: number // soma das contas fixas do mês
  outrosGastos: number // o gasto do dia a dia: o que sobra do gasto do plano depois das contas fixas
  contasAcimaDoPlano: number // quanto as contas fixas passam do gasto do plano; 0 = cabem
  saldoInicial: number
  saldoFinal: number
  diaADia: DiaDaFolha[]
  piorDia: { dia: number; saldo: number }
  /** quanto precisa existir na conta no dia 1 para o saldo não ficar negativo neste mês, olhando só este mês */
  precisaNoDia1: number
  quemPagaCadaConta: ContaPaga[]
}
export interface Folha {
  ano: number
  meses: MesDaFolha[]
  mesMaisApertado: { mes: Mes; sobra: number }
  mesesQueFaltam: number
  faltaNoAno: number
  /** quanto precisa existir no dia 1 de janeiro para o saldo corrido não ficar negativo em nenhum dia do ano */
  reservaParaAtravessar: number
  falta: string[] // o que falta informar para a folha ser confiável, em frases curtas
}

const eRegistro = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null
const diaValido = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 31
const soma = (valores: number[]) => valores.reduce((total, v) => total + v, 0)

/** Lê a configuração 'contas_fixas' como a família gravou (valor em reais) e devolve só o que dá para usar. */
export function lerContasFixas(cru: unknown): ContaFixa[] {
  if (!Array.isArray(cru)) return []
  const contas: ContaFixa[] = []
  cru.forEach((item: unknown, posicao) => {
    if (!eRegistro(item)) return
    const nome = typeof item.nome === 'string' ? item.nome.trim() : ''
    const reais = item.valor
    // conta sem nome ou sem valor de verdade não entra: melhor faltar na lista do que somar um número inventado
    if (!nome || typeof reais !== 'number' || !Number.isFinite(reais) || reais <= 0) return
    const id = typeof item.id === 'string' && item.id ? item.id : `conta-${posicao + 1}`
    contas.push({ id, nome, valor: Math.round(centavos(reais) * 100), dia: diaValido(item.dia) ? item.dia : null })
  })
  return contas
}

// dia 31 em mês de 30 (ou de 28) cai no último dia: o dinheiro não some, só chega no fim do mês
const diaDentroDoMes = (dia: number, dias: number) => Math.min(dia, dias)

function pagaNoMes(ficha: FichaFonte, mes: Mes, numeroDoMes: number): boolean {
  if (ficha.meses && !ficha.meses.includes(numeroDoMes)) return false
  return ficha.ate === null || mes <= ficha.ate
}

function entradasDoMes(fichas: FichaFonte[], mes: Mes, numeroDoMes: number, dias: number): MesDaFolha['entradas'] {
  const entradas: MesDaFolha['entradas'] = { certas: [], incertas: [], semValor: [] }
  for (const ficha of fichas) {
    if (!pagaNoMes(ficha, mes, numeroDoMes)) continue
    const dia = diaValido(ficha.dia) ? ficha.dia : null
    const base = { fonteId: ficha.id, nome: ficha.nome, tipo: ficha.tipo, certa: ficha.certa, dia }
    if (ficha.limpoMes === null) {
      entradas.semValor.push(base)
      continue
    }
    // sem dia informado, a conta só confia no dinheiro no último dia do mês
    const linha = { ...base, valor: ficha.limpoMes, diaNoMes: dia === null ? dias : diaDentroDoMes(dia, dias) }
    if (ficha.certa) entradas.certas.push(linha)
    else entradas.incertas.push(linha)
  }
  return entradas
}

function quemPaga(certas: LinhaEntrada[], contas: ContaFixa[]): ContaPaga[] {
  const fontes = certas
    .filter(entrada => entrada.valor > 0)
    .map(entrada => ({ fonteId: entrada.fonteId, tipo: entrada.tipo, resta: entrada.valor }))
    .sort((a, b) => ORDEM_DE_QUEM_PAGA[a.tipo] - ORDEM_DE_QUEM_PAGA[b.tipo])
  return [...contas]
    .sort((a, b) => b.valor - a.valor)
    .map(conta => {
      let falta = conta.valor
      const partes: ParteDaConta[] = []
      for (const fonte of fontes) {
        const usa = Math.min(fonte.resta, falta)
        if (usa <= 0) continue
        fonte.resta -= usa
        falta -= usa
        partes.push({ fonteId: fonte.fonteId, tipo: fonte.tipo, valor: usa })
      }
      return { contaId: conta.id, nome: conta.nome, valor: conta.valor, dia: conta.dia, partes, falta }
    })
}

function diaADiaDoMes(
  dias: number,
  saldoInicial: number,
  certas: LinhaEntrada[],
  contas: ContaFixa[],
  outrosGastos: number,
): DiaDaFolha[] {
  const porDia = Math.floor(outrosGastos / dias)
  const saidas = Array.from({ length: dias }, () => porDia)
  // o centavo que sobra da divisão vai no último dia, para a soma do mês fechar
  saidas[dias - 1] += outrosGastos - porDia * dias
  const entradas = Array.from({ length: dias }, () => 0)
  // conta sem dia informado sai no dia 1: é o pior caso para o saldo
  for (const conta of contas) saidas[diaDentroDoMes(diaValido(conta.dia) ? conta.dia : 1, dias) - 1] += conta.valor
  for (const entrada of certas) entradas[entrada.diaNoMes - 1] += entrada.valor
  let saldo = saldoInicial
  return saidas.map((saida, indice) => {
    // no mesmo dia a saída conta antes da entrada: o boleto pode vencer de manhã e o dinheiro cair à tarde
    const saldoDepoisDasSaidas = saldo - saida
    saldo = saldoDepoisDasSaidas + entradas[indice]
    return { dia: indice + 1, saidas: saida, entradas: entradas[indice], saldoDepoisDasSaidas, saldo }
  })
}

function piorDiaDe(diaADia: DiaDaFolha[]): { dia: number; saldo: number } {
  let pior = { dia: 1, saldo: Infinity }
  for (const d of diaADia) {
    const menorDoDia = Math.min(d.saldoDepoisDasSaidas, d.saldo)
    if (menorDoDia < pior.saldo) pior = { dia: d.dia, saldo: menorDoDia }
  }
  return pior
}

function mesDaFolha(entrada: EntradaFolha, ano: number, numeroDoMes: number, saldoInicial: number): MesDaFolha {
  const mes: Mes = `${ano}-${String(numeroDoMes).padStart(2, '0')}`
  const dias = diasNoMes(`${mes}-01`)
  const entradas = entradasDoMes(entrada.fichas, mes, numeroDoMes, dias)
  const totalCerto = soma(entradas.certas.map(e => e.valor))
  const totalIncerto = soma(entradas.incertas.map(e => e.valor))
  const gasto = entrada.gastoMes
  const contasFixas = soma(entrada.contas.map(c => c.valor))
  const outrosGastos = Math.max(0, gasto - contasFixas)
  const diaADia = diaADiaDoMes(dias, saldoInicial, entradas.certas, entrada.contas, outrosGastos)
  const piorDia = piorDiaDe(diaADia)
  return {
    mes,
    dias,
    entradas,
    totalCerto,
    totalIncerto,
    gasto,
    // contas fixas acima do plano saem do bolso do mesmo jeito: a sobra não pode esconder isso
    sobra: totalCerto - Math.max(gasto, contasFixas),
    sobraComIncertas: totalCerto + totalIncerto - Math.max(gasto, contasFixas),
    contasFixas,
    outrosGastos,
    contasAcimaDoPlano: Math.max(0, contasFixas - gasto),
    saldoInicial,
    saldoFinal: diaADia[dias - 1].saldo,
    diaADia,
    piorDia,
    precisaNoDia1: Math.max(0, saldoInicial - piorDia.saldo),
    quemPagaCadaConta: quemPaga(entradas.certas, entrada.contas),
  }
}

function oQueFalta(entrada: EntradaFolha): string[] {
  const falta: string[] = []
  if (entrada.fichas.length === 0) falta.push('Falta informar as fontes de renda.')
  if (entrada.contas.length === 0) falta.push('Falta informar as contas fixas.')
  const semValor = entrada.fichas.filter(f => f.limpoMes === null).length
  if (semValor > 0) falta.push(`${plural(semValor, 'fonte', 'fontes')} sem valor: a conta não soma o que não sabe.`)
  return falta
}

/** A folha dos 12 meses do ano, com o saldo de um mês passando para o seguinte (inclusive negativo). */
export function folha2029(entrada: EntradaFolha): Folha {
  const ano = entrada.ano ?? 2029
  const caixaInicial = entrada.caixaInicial ?? 0
  const meses: MesDaFolha[] = []
  let saldo = caixaInicial
  for (let numeroDoMes = 1; numeroDoMes <= 12; numeroDoMes++) {
    const mes = mesDaFolha(entrada, ano, numeroDoMes, saldo)
    meses.push(mes)
    saldo = mes.saldoFinal
  }
  const maisApertado = meses.reduce((pior, mes) => (mes.sobra < pior.sobra ? mes : pior))
  const queFaltam = meses.filter(mes => mes.sobra < 0)
  const menorSaldoDoAno = Math.min(...meses.map(mes => mes.piorDia.saldo))
  return {
    ano,
    meses,
    mesMaisApertado: { mes: maisApertado.mes, sobra: maisApertado.sobra },
    mesesQueFaltam: queFaltam.length,
    faltaNoAno: soma(queFaltam.map(mes => -mes.sobra)),
    reservaParaAtravessar: Math.max(0, caixaInicial - menorSaldoDoAno),
    falta: oQueFalta(entrada),
  }
}

// 0 = só aluguel pagou; 1 = precisou de outra renda certa; 2 = precisou do que o guardado rende; 3 = ficou faltando
function apertoDaConta(conta: ContaPaga): number {
  if (conta.falta > 0) return 3
  return Math.max(0, ...conta.partes.map(parte => ORDEM_DE_QUEM_PAGA[parte.tipo]))
}

/** A frase à vista. Cada conta vale pelo seu pior mês do ano: basta um mês sem aluguel para ela sair da conta dele. */
export function fraseDasContas(folha: Folha): string {
  const total = folha.meses[0]?.quemPagaCadaConta.length ?? 0
  if (total === 0) return 'Falta informar as contas fixas.'
  const quantas = [0, 0, 0, 0]
  for (let posicao = 0; posicao < total; posicao++) {
    quantas[Math.max(...folha.meses.map(mes => apertoDaConta(mes.quemPagaCadaConta[posicao])))] += 1
  }
  const [aluguel, outrasRendas, guardado, semRenda] = quantas
  const contas = total === 1 ? 'a única conta fixa' : `${total} contas fixas`
  const frases =
    aluguel === total
      ? [`Em ${folha.ano}, os aluguéis pagam ${total === 1 ? contas : `as ${contas}`}.`]
      : aluguel === 0
        ? [
            `Em ${folha.ano}, ${total === 1 ? `${contas} não é paga` : `nenhuma das ${contas} é paga`} só com aluguel o ano todo.`,
          ]
        : [`Em ${folha.ano}, os aluguéis pagam ${aluguel} das ${contas}.`]
  if (outrasRendas > 0) frases.push(`Outras rendas certas pagam mais ${outrasRendas}.`)
  if (guardado > 0) {
    const asOutras = guardado === total - aluguel && aluguel > 0
    const quem = asOutras ? (guardado === 1 ? 'A outra' : `As outras ${guardado}`) : String(guardado)
    frases.push(`${quem} ${guardado === 1 ? 'depende' : 'dependem'} do que o guardado rende.`)
  }
  if (semRenda > 0) frases.push(`Para ${semRenda} ainda falta renda certa.`)
  return frases.join(' ')
}
