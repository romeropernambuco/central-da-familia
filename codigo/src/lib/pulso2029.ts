// Pulso de 2029 (dono, 23/12/2026): a posição de 2029 ficou melhor ou pior que no mês passado, e por quê.
// Toda conta de 2029 sai de futuro(). Aqui só se compara a foto do mês passado com hoje.
//
// Gastar acima do limite não muda 2029 na hora: a conta só sente quando o dinheiro guardado diminui. Por isso o gasto
// real não é uma parte separada (contaria duas vezes): ele aparece dentro de "Guardado".
//
// O número principal é sempre o do quadro Plano 2029. Só a comparação usa os dois meses fechados (lib/mesInteiro): sem
// isso, o dia do mês sozinho daria melhora ou piora.
import {
  compararMes,
  futuro,
  mesDaData,
  mesDoRecebimento,
  proximoMes,
  tetoProjetado,
  type FuturoEntrada,
  type Parametros,
} from './futuro'
import { montarMesa, type Decisao } from './mesaDecisoes'
import { mesMais } from './plano'
import { numerosRumo2029 } from './rumo2029'

/** A ordem importa só para a conta: o que entra vem antes do que sai, para o saldo não ficar negativo no meio dela. */
export const GRUPOS = ['guardado', 'recebimentos', 'imoveis', 'gasto', 'viagens', 'desejos'] as const
export type Grupo = (typeof GRUPOS)[number]
export type Causa = Grupo | 'taxas' | 'outros'

/** O que na conta é taxa, imposto ou inflação (os valores da família ficam nos grupos). */
type Taxas = Omit<Parametros, 'gasto_2029_hoje' | 'renda_certa_2029' | 'teto_mes' | 'piso_meses'>

/** Só números, sem nome de ninguém nem de conta. Valores em centavos. */
export interface FotoDoMes {
  /** dia em que a foto foi tirada (AAAA-MM-DD) */ dia: string
  /** quanto faltava por mês em 2029, com a margem e o mês fechado; negativo = sobrava */ falta: number
  /** quanto o plano esperava ter guardado no fim do mês seguinte */ esperado: number
  /** quanto cada grupo põe (+) ou tira (−) por mês de 2029, já olhando do mês seguinte em diante */
  grupos: Record<Grupo, number>
  taxas: Taxas
  /** a foto foi tirada com o mês fechado (lib/mesInteiro); sem a marca ela não serve para comparar */
  mes_inteiro: true
}
/** { 'AAAA-MM': foto } */
export type Fotos = Record<string, FotoDoMes>
export const MAXIMO_DE_FOTOS = 13

const MES = /^\d{4}-(0[1-9]|1[0-2])$/
const objeto = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const numero = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

/** O que veio do banco pode estar velho ou estragado: só passa a foto inteira. */
export function lerFotos(cru: unknown): Fotos {
  if (!objeto(cru)) return {}
  return Object.fromEntries(
    Object.entries(cru).filter(([mes, f]) => {
      if (!MES.test(mes) || !objeto(f) || !objeto(f.grupos) || !objeto(f.taxas)) return false
      if (f.mes_inteiro !== true) return false
      const grupos = f.grupos
      return typeof f.dia === 'string' && numero(f.falta) && numero(f.esperado) && GRUPOS.every(g => numero(grupos[g]))
    }),
  ) as Fotos
}

const faltaDe = (e: FuturoEntrada) => numerosRumo2029(futuro(e), e).falta_com_margem
const guardadoDe = (e: FuturoEntrada) => e.aplicacoes.reduce((s, a) => s + a.saldo, e.saldo_caixa)

function soTaxas(p: Parametros): Taxas {
  const { gasto_2029_hoje: _g, renda_certa_2029: _r, teto_mes: _t, piso_meses: _p, ...taxas } = p
  return taxas
}

/** Quanto cada grupo pesa: começa só com o gasto de 2029 e põe um grupo de cada vez. A soma é a falta inteira, exata. */
function pesos(e: FuturoEntrada): Record<Grupo, number> | null {
  const p = e.parametros
  let parcial: FuturoEntrada = {
    ...e,
    saldo_caixa: 0,
    aplicacoes: [],
    recebimentos: [],
    imoveis: [],
    compromissos: [],
    dividas: [],
    desvios: [],
    desejos: [],
    parametros: { ...p, teto_mes: 0, renda_certa_2029: 0 },
  }
  const passos: Record<Grupo, () => Partial<FuturoEntrada>> = {
    guardado: () => ({ saldo_caixa: e.saldo_caixa, aplicacoes: e.aplicacoes }),
    recebimentos: () => ({
      recebimentos: e.recebimentos,
      parametros: { ...parcial.parametros, renda_certa_2029: p.renda_certa_2029 },
    }),
    imoveis: () => ({ imoveis: e.imoveis }),
    gasto: () => ({ parametros: p }),
    viagens: () => ({ compromissos: e.compromissos, dividas: e.dividas, desvios: e.desvios }),
    desejos: () => ({ desejos: e.desejos }),
  }
  let antes = faltaDe(parcial)
  if (antes === null) return null
  // o gasto de 2029 já está no ponto de partida; o limite do mês entra depois, no mesmo grupo
  const saida = { gasto: -antes } as Record<Grupo, number>
  for (const g of GRUPOS) {
    parcial = { ...parcial, ...passos[g]() }
    const depois = faltaDe(parcial)
    if (depois === null) return null
    saida[g] = (saida[g] ?? 0) + (antes - depois)
    antes = depois
  }
  return saida
}

/**
 * O mesmo plano, visto do mês que vem: o que estava marcado para o mês já aconteceu e virou saldo.
 * Sem isso, todo mês o salário que chegou pareceria um recebimento perdido e um guardado novo.
 */
function daquiAUmMes(e: FuturoEntrada): FuturoEntrada | null {
  const mes = mesDaData(e.hoje)
  const seguinte = proximoMes(mes)
  const p = e.parametros
  if (compararMes(seguinte, p.virada) >= 0) return null
  const fim = futuro(e).linha[0].saldo_final
  return {
    ...e,
    hoje: `${seguinte}-01`,
    saldo_caixa: fim - e.aplicacoes.reduce((s, a) => s + a.saldo, 0),
    recebimentos: e.recebimentos.filter(r => mesDoRecebimento(r, mes, mesMais(p.virada, -1)).mes !== seguinte),
    desejos: e.desejos.filter(d => compararMes(d.mes, seguinte) > 0),
    parametros: { ...p, teto_mes: tetoProjetado(p.teto_mes, mes, seguinte, p.mes_reajuste, p.ipca_ano) },
  }
}

/** A foto de hoje (com o mês já fechado), ou null quando a conta de 2029 não fecha (falta dado) ou a virada já chegou. */
export function tirarFoto(e: FuturoEntrada): FotoDoMes | null {
  try {
    const falta = faltaDe(e)
    const depois = daquiAUmMes(e)
    const grupos = depois && pesos(depois)
    if (falta === null || !depois || !grupos) return null
    const esperado = guardadoDe(depois)
    return { dia: e.hoje.slice(0, 10), falta, esperado, grupos, taxas: soTaxas(e.parametros), mes_inteiro: true }
  } catch {
    return null // sem conta possível, não há o que guardar
  }
}

/** Com um destes faltando, a posição de 2029 usa número provisório. A foto sairia errada e valeria o mês inteiro. */
const PROVISORIOS: [string, string][] = [
  ['parâmetros do objetivo', 'o gasto e o rendimento do Plano 2029'],
  ['dinheiro parado na conta', 'o saldo da conta'],
  ['taxa de hoje das aplicações', 'a taxa das aplicações (ela chega sozinha)'],
  ['Cadastro de receitas', 'as receitas com erro no cadastro'],
]
/** O que ainda falta para a foto valer; null = pode guardar. */
export const faltaParaFoto = (confirmar: readonly string[]): string | null =>
  PROVISORIOS.find(([comeco]) => confirmar.some(c => c.startsWith(comeco)))?.[1] ?? null

/** Põe a foto do mês só se ele ainda não tem uma. Devolve a mesma lista quando não há nada a gravar. */
export function comFotoDoMes(fotos: Fotos, foto: FotoDoMes): Fotos {
  const mes = foto.dia.slice(0, 7)
  const meses = Object.keys(fotos)
  if (fotos[mes] || meses.some(m => m > mes)) return fotos
  const ficam = [...meses, mes].sort().slice(-MAXIMO_DE_FOTOS)
  return Object.fromEntries(ficam.map(m => [m, m === mes ? foto : fotos[m]]))
}

export interface Parte {
  causa: Causa
  /** reais inteiros por mês em 2029; positivo ajudou, negativo tirou */ efeito: number
}
export interface Pulso {
  /** o número do Plano 2029, em reais inteiros por mês; negativo = sobra */ falta: number
  antes: {
    dia: string
    /** com o mês da foto fechado */ falta: number
    /** com o mês de hoje fechado */ agora: number
    /** positivo = melhorou */ mudou: number
    partes: Parte[]
    /** o que o plano esperava ter guardado e o que haverá no fim do mês, em reais inteiros */
    guardado: { esperado: number; fimDoMes: number }
  } | null
}

/** R$ 1 de diferença é arredondamento, e não notícia. */
export const mudouMesmo = (reais: number) => Math.abs(reais) > 1

/** Compara com a foto do mês passado. As partes somam sempre a diferença inteira; o que não tem causa vai em "outros". */
function comparar(e: FuturoEntrada, foto: FotoDoMes, agora: number): Parte[] {
  // Medir hoje com as taxas da foto separa o que a família mudou do que mudou em juros, imposto e inflação.
  const hoje = pesos({ ...e, parametros: { ...e.parametros, ...foto.taxas } })
  const inteira = Math.round(foto.falta / 100) - Math.round(agora / 100)
  if (!hoje) return [{ causa: 'outros', efeito: inteira }]
  // Arredonda o acumulado, e não cada parte: assim a soma mostrada fecha sem sobrar centavo.
  const partes: Parte[] = []
  let acumulado = 0
  let mostrado = 0
  const por = (causa: Causa, valor: number) => {
    acumulado += valor
    const efeito = Math.round(acumulado / 100) - mostrado
    mostrado += efeito
    if (efeito) partes.push({ causa, efeito })
  }
  for (const g of GRUPOS) por(g, hoje[g] - foto.grupos[g])
  const comTaxasDaFoto = -GRUPOS.reduce((s, g) => s + hoje[g], 0)
  por('taxas', comTaxasDaFoto - agora)
  const sobra = inteira - mostrado
  if (sobra) partes.push({ causa: 'outros', efeito: sobra })
  return partes.sort((a, b) => Math.abs(b.efeito) - Math.abs(a.efeito))
}

/** `fechada`: a mesma entrada com o mês de hoje fechado (lib/mesInteiro); null = falta dado, então não compara. */
export function lerPulso(e: FuturoEntrada, fotos: Fotos, fechada: FuturoEntrada | null = e): Pulso | null {
  let principal: number | null
  let agora: number | null
  try {
    principal = faltaDe(e)
    agora = fechada && faltaDe(fechada)
  } catch {
    return null
  }
  if (principal === null) return null
  const falta = Math.round(principal / 100)
  const foto = fotos[mesMais(mesDaData(e.hoje), -1)]
  if (!foto || !fechada || agora === null || compararMes(mesDaData(e.hoje), e.parametros.virada) >= 0)
    return { falta, antes: null }
  const antes = Math.round(foto.falta / 100)
  const hoje = Math.round(agora / 100)
  let partes: Parte[]
  try {
    partes = comparar(fechada, foto, agora)
  } catch {
    partes = [{ causa: 'outros', efeito: antes - hoje }] // a foto não serve para separar causas
  }
  return {
    falta,
    antes: {
      dia: foto.dia,
      falta: antes,
      agora: hoje,
      mudou: antes - hoje,
      partes: partes.filter(p => p.efeito),
      guardado: { esperado: Math.round(foto.esperado / 100), fimDoMes: Math.round(guardadoDe(fechada) / 100) },
    },
  }
}

export interface Caminho {
  id: string
  tipo: Decisao['tipo']
  /** valor da decisão em reais (corte por mês, desejo, aluguel ou venda) */ valor: number
  /** apelido do imóvel, quando a decisão é sobre um */ nome: string | null
  /** quanto melhora 2029, em reais inteiros por mês */ ajuda: number
}
const CORTE = 0.1

/** As decisões que o app já conhece, da que mais ajuda para a que menos ajuda. Nada é gravado. */
export function caminhos(e: FuturoEntrada): Caminho[] {
  const mes = proximoMes(mesDaData(e.hoje))
  // 10% do gasto previsto, em dezenas de reais: um corte que dá para combinar
  const corte = Math.round((e.parametros.gasto_2029_hoje * CORTE) / 1000) * 1000
  const lista: (Decisao & { nome: string | null; reais: number })[] = []
  if (corte > 0) lista.push({ id: 'corte', tipo: 'gastar_menos', valor: corte, nome: null, reais: corte / 100 })
  const desejos = e.desejos.filter(d => compararMes(d.mes, e.parametros.virada) < 0)
  for (const d of [...desejos].sort((a, b) => b.valor - a.valor).slice(0, 3))
    lista.push({ id: `desejo:${d.id}`, tipo: 'desistir', desejo: d.id, nome: null, reais: d.valor / 100 })
  for (const i of (e.imoveis ?? []).slice(0, 4)) {
    const id = `imovel:${i.id}`
    if (i.uso === 'vende' && i.venda_valor && i.venda_mes)
      lista.push({
        id,
        tipo: 'vender',
        imovel: i.id,
        valor: i.venda_valor,
        mes: i.venda_mes,
        nome: i.apelido,
        reais: i.venda_valor / 100,
      })
    else if (i.uso !== 'mora' && i.aluguel_bruto > 0)
      lista.push({
        id,
        tipo: 'alugar',
        imovel: i.id,
        aluguel: i.aluguel_bruto,
        mes,
        nome: i.apelido,
        reais: i.aluguel_bruto / 100,
      })
  }
  try {
    const mesa = montarMesa(e, lista, [])
    return lista
      .map((d, i) => ({
        id: d.id,
        tipo: d.tipo,
        valor: d.reais,
        nome: d.nome,
        ajuda: Math.round((mesa.decisoes[i].sozinha ?? 0) / 100),
      }))
      .filter(c => c.ajuda > 0)
      .sort((a, b) => b.ajuda - a.ajuda)
  } catch {
    return []
  }
}

/** O menor corte por mês (reais, de 10 em 10) que faz a falta de 2029 cair até `alvo`; null = nem cortando tudo. */
export function menorCorte(e: FuturoEntrada, alvo: number): number | null {
  const p = e.parametros
  const chega = (dezenas: number) => {
    const falta = faltaDe({ ...e, parametros: { ...p, gasto_2029_hoje: p.gasto_2029_hoje - dezenas * 1000 } })
    return falta !== null && Math.round(falta / 100) <= alvo
  }
  if (chega(0)) return 0
  let nao = 0
  let sim = Math.floor(p.gasto_2029_hoje / 1000)
  if (!chega(sim)) return null
  while (sim - nao > 1) {
    const meio = Math.floor((nao + sim) / 2)
    if (chega(meio)) sim = meio
    else nao = meio
  }
  return sim * 10
}

/** Quanto 2029 perde por mês (reais inteiros) com uma compra em parcelas, fora do limite do mês. */
export function custoDaCompra(e: FuturoEntrada, parcelas: number, porMes: number): number | null {
  const desvios = [...e.desvios]
  for (let i = 0, m = proximoMes(mesDaData(e.hoje)); i < parcelas; i++, m = proximoMes(m))
    desvios.push({ mes: m, valor: porMes * 100, origem: 'simular' })
  return perda(e, { ...e, desvios })
}
/** Quanto 2029 perde por mês (reais inteiros) se a família gastar uma parte do guardado; null = não tem esse valor. */
export function custoDeGastar(e: FuturoEntrada, valor: number): number | null {
  if (guardadoDe(e) < valor * 100) return null
  return perda(e, { ...e, saldo_caixa: e.saldo_caixa - valor * 100 })
}
function perda(antes: FuturoEntrada, depois: FuturoEntrada) {
  const a = faltaDe(antes)
  const d = faltaDe(depois)
  return a === null || d === null ? null : Math.round((d - a) / 100)
}
