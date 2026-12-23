// Dados INVENTADOS do desenho viagem-da-familia.html e as contas reais do app: compararCompra, impacto2029 e cabeDesejo.
// Vira ideias/viagem-da-familia.js (global Viagem). Nada aqui é dado da família real. Valores em centavos.
// lib/antesDeComprar.ts ainda não está neste ramo: o .js foi empacotado com o código do ramo da Carteira.
import { compararCompra, MAXIMO_DE_PARCELAS, type CompraEmEstudo, type Saida } from '../codigo/src/lib/antesDeComprar'
import { cabeDesejo, compararMes, diasDoMes, futuro, impacto2029, listaMeses, mesAnterior, mesDaData, mesesDevendo, proximoMes, rendimentoMes, type Desejo, type FuturoEntrada, type Mes } from '../codigo/src/lib/futuro'
import { mesMais, parcelasDe } from '../codigo/src/lib/plano'
import { copia, efeitoDeUmaVez, familia, rumo } from './exemplo.entrada'

/** A mesma família, com pouco dinheiro guardado e uma entrada certa em junho: mostra o que a tela diz quando aperta. */
const curta: FuturoEntrada = copia()
curta.saldo_caixa = 1_000_000
curta.aplicacoes[0].saldo = 7_500_000
curta.parametros.teto_mes = 1_200_000
curta.recebimentos = [
  { id: 'r', dono: 'ana', valor: 6_000_000, mes_previsto: '2027-06', mes_novo: null, certo: true, recebido: false },
]
const plano = (curto: boolean) => (curto ? curta : familia)

export const MAXIMO = 100_000_000_00 // R$ 100 milhões: acima disso é erro de digitação
export { MAXIMO_DE_PARCELAS }
export const comparar = (c: CompraEmEstudo, curto = false) => compararCompra(plano(curto), c)
/** Conferência: o mesmo efeito, pela conta de motor.js. */
export const conferir = (valor: number, mes: Mes) => efeitoDeUmaVez(valor, mes).por_mes
/** Quanto este dinheiro viraria até janeiro de 2029 se ficasse rendendo. */
export const rendendo = (valor: number) =>
  impacto2029(familia, { mes: proximoMes(mesDaData(familia.hoje)), valor }).valor_na_virada

/** Maior número de reais inteiros, até o máximo, que ainda passa em ok(). ok() só pode ir de sim para não. */
function maior(ok: (centavos: number) => boolean, passo: number, ate = MAXIMO) {
  let a = 0
  let b = Math.floor(ate / passo)
  if (ok(b * passo)) return b * passo
  while (b - a > 1) {
    const m = Math.floor((a + b) / 2)
    if (ok(m * passo)) a = m
    else b = m
  }
  return a * passo
}
const pagamentos = (valor: number, vezes: number, de: Mes) =>
  parcelasDe(valor / 100, vezes).map((v, i) => ({ mes: mesMais(de, i), valor: Math.round(v * 100), origem: 'viagem' }))

/** O maior valor de cada saída, de R$ 100 em R$ 100, e o que segura: o limite de 2029 ou a reserva. */
export function tetos(limite: number, parcelas: number, curto = false) {
  const passo = 100_00
  const e = plano(curto)
  const apertadoAntes = mesesDevendo(futuro(e).linha)
  return comparar({ valor: MAXIMO, parcelas }, curto)!.saidas.map(({ saida, tira, de }) => {
    const vezes = saida === 'parcelar' ? parcelas : 1
    const passa = (v: number) =>
      v > MAXIMO || pagamentos(v, vezes, de).reduce((s, x) => s + impacto2029(e, x).perda_renda_mensal!, 0) > limite
    // O efeito cresce na mesma proporção do valor: estima pelo máximo e confere pela conta real, de R$ 100 em R$ 100.
    let por2029 = Math.min(MAXIMO, Math.floor(((limite / tira!) * MAXIMO) / passo) * passo)
    while (por2029 > 0 && passa(por2029)) por2029 -= passo
    while (!passa(por2029 + passo)) por2029 += passo
    // Mesmas contas de compararCompra, rodando só a saída que interessa: a busca fica rápida.
    const cabe = (v: number) =>
      !apertadoAntes.size &&
      !mesesDevendo(futuro({ ...e, desvios: pagamentos(v, vezes, de) }).linha).size
    if (!por2029 || cabe(por2029)) return { saida, valor: por2029, segura: '2029' as const }
    return { saida, valor: maior(cabe, passo, por2029), segura: 'reserva' as const }
  })
}

/** Preço em que esperar 6 meses tira o mesmo que a melhor das outras saídas que cabem. Acima dele, esperar deixa de valer. */
export function precoQueEmpata(c: CompraEmEstudo, curto = false) {
  const saidas = comparar(c, curto)!.saidas
  const outras = saidas.filter(s => s.saida !== 'esperar' && s.caixa === 'cabe')
  if (!outras.length) return null
  const menor = outras.reduce((a, b) => (b.tira! < a.tira! ? b : a))
  const mes = saidas.find(s => s.saida === 'esperar')!.de
  return { outra: menor.saida, preco: maior(v => impacto2029(plano(curto), { mes, valor: v }).perda_renda_mensal! <= menor.tira!, 1_00) }
}

/** Primeiro mês em que o valor inteiro cabe de uma vez, pela conta de desejos do app. */
export const caberiaEm = (valor: number, curto = false) => desejo(valor, proximoMes(mesDaData(familia.hoje)), curto).caberia_em
const desejoDe = (valor: number, mes: Mes): Desejo =>
  ({ id: 'v', dono: '', valor, mes, volta_de: 'nada', volta: 0, volta_mes: null, antecipado: null, volta_certa: false })
const desejo = (valor: number, mes: Mes, curto: boolean) => cabeDesejo(plano(curto), desejoDe(valor, mes))

const p = familia.parametros
export const meses = listaMeses(proximoMes(mesDaData(familia.hoje)), mesAnterior(p.virada))
/** Cofrinho mês a mês: rende como o resto do dinheiro e recebe o depósito no fim do mês. */
function encher(ja: number, porMes: number) {
  let s = ja
  return meses.map(mes => {
    s += rendimentoMes(s, p.taxa_bruta_ano[Number(mes.slice(0, 4))], p.aliq_proj, diasDoMes(mes)) + porMes
    return { mes, saldo: s }
  })
}
/** cheio = null: não enche até dezembro de 2028, o último mês que o plano enxerga. */
export function cofrinho(meta: number, ja: number, porMes: number, curto = false) {
  const linha = encher(ja, porMes)
  const cheio = linha.find(l => l.saldo >= meta)?.mes ?? null
  return { linha, cheio, ...(cheio ? uso(meta, cheio, curto) : { tira: null, rendendo: null, situacao: null }) }
}
/** Usar o valor inteiro neste mês: quanto tira de 2029 e se a reserva aguenta. */
function uso(meta: number, mes: Mes, curto: boolean) {
  const d = desejo(meta, mes, curto)
  const i = impacto2029(plano(curto), { mes, valor: meta })
  return { tira: i.perda_renda_mensal, rendendo: i.valor_na_virada, situacao: d.situacao }
}
/** Quanto guardar por mês, em reais inteiros, para encher até este mês. */
export function guardarPara(meta: number, ja: number, mes: Mes, curto = false) {
  const chega = (porMes: number) => encher(ja, porMes).find(l => compararMes(l.mes, mes) === 0)!.saldo >= meta
  const porMes = chega(0) ? 0 : maior(v => !chega(v), 1_00, meta) + 1_00
  return { porMes, ...uso(meta, mes, curto) }
}
/** As duas viagens: a reserva aguenta o cruzeiro depois de pagar a primeira? */
export function asDuas(c: CompraEmEstudo, saida: Saida, meta: number, mes: Mes, curto = false) {
  const s = comparar(c, curto)!.saidas.find(x => x.saida === saida)!
  const desvios = pagamentos(s.total, saida === 'parcelar' ? c.parcelas : 1, s.de)
  return cabeDesejo({ ...plano(curto), desvios }, desejoDe(meta, mes)).situacao
}
/** Quanto falta (ou, se negativo, sobra) por mês em 2029 sem viagem nenhuma. */
export const falta2029 = (curto = false) => rumo(plano(curto)).falta_sem_margem
