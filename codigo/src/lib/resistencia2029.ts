// Teste de resistência de 2029: e se a virada vier pior que o previsto? (docs/PLANO-RESISTENCIA-2029.md)
// Só muda uma cópia da entrada e chama o motor. Nenhuma conta de renda, aluguel ou margem é refeita aqui.
import {
  Dec,
  compararMes,
  futuro,
  mesDaData,
  taxaRealAnual,
  taxaRealMensal,
  type FuturoEntrada,
  type FuturoSaida,
  type Mes,
  type Taxa,
} from './futuro'
import { numerosRumo2029 } from './rumo2029'

/** O que piora (ou melhora) em relação ao plano. Tudo zero = o plano como está. */
export interface Choque {
  /** pontos por ano nos juros: -1 = juros 1 ponto menores */ juros: number
  /** pontos por ano na inflação: 1 = inflação 1 ponto maior */ inflacao: number
  /** % no gasto de 2029: 5 = gasto 5% maior */ gasto: number
  /** meses vazios a mais por ano, por imóvel (id), ou o mesmo número para todos */ vazio:
    number | Record<string, number>
}
export const SEM_CHOQUE: Choque = { juros: 0, inflacao: 0, gasto: 0, vazio: 0 }
/** Tamanho dos problemas pequenos, aprovado pelo dono em 23/12/2026. */
export const PROBLEMA_PEQUENO = { juros: -1, inflacao: 1, gasto: 5, vazio: 3 } as const
/** Só os maiores aluguéis entram nas duplas, para a conta continuar leve no celular. */
export const MAXIMO_DE_IMOVEIS = 4

const texto = (x: Dec): Taxa => x.toFixed(8)
const somar = (t: Taxa, pontos: number) => texto(Dec.max(0, new Dec(t).plus(new Dec(pontos).div(100))))

/** Quanto muda o rendimento acima da inflação, na mesma proporção das taxas do plano (Fisher, já sem o imposto). */
function mudancaReal(e: FuturoEntrada, juros: number, inflacao: number): Dec {
  const p = e.parametros
  const anos = Object.keys(p.taxa_bruta_ano)
    .map(Number)
    .filter(a => p.ipca_ano[a] !== undefined)
    .sort((a, b) => a - b)
  const ano = anos[anos.length - 1]
  if (ano === undefined) return new Dec(juros - inflacao).div(100)
  const aliq = p.aliq_renda ?? p.aliq_proj
  return taxaRealAnual(somar(p.taxa_bruta_ano[ano], juros), aliq, somar(p.ipca_ano[ano], inflacao)).minus(
    taxaRealAnual(p.taxa_bruta_ano[ano], aliq, p.ipca_ano[ano]),
  )
}

/** Cópia da entrada com o choque aplicado. A entrada original nunca muda. */
export function aplicarChoque(e: FuturoEntrada, c: Choque): FuturoEntrada {
  const p = e.parametros
  const mesHoje = mesDaData(e.hoje)
  // O ano de hoje já está quase escrito: o choque vale do ano que vem em diante (na vida de renda, vale já).
  const primeiro = Number(mesHoje.slice(0, 4)) + (compararMes(mesHoje, p.virada) >= 0 ? 0 : 1)
  const taxas = (t: Record<number, Taxa>, pontos: number) =>
    pontos === 0
      ? t
      : Object.fromEntries(
          Object.entries(t).map(([ano, v]) => [Number(ano), Number(ano) >= primeiro ? somar(v, pontos) : v]),
        )
  const meses = (id: string) => (typeof c.vazio === 'number' ? c.vazio : (c.vazio[id] ?? 0))
  return {
    ...e,
    imoveis: e.imoveis?.map(i =>
      meses(i.id) === 0
        ? i
        : { ...i, vacancia: texto(Dec.min(1, new Dec(i.vacancia).plus(new Dec(meses(i.id)).div(12)))) },
    ),
    parametros: {
      ...p,
      gasto_2029_hoje: Math.round(p.gasto_2029_hoje * (1 + c.gasto / 100)),
      taxa_bruta_ano: taxas(p.taxa_bruta_ano, c.juros),
      ipca_ano: taxas(p.ipca_ano, c.inflacao),
      taxa_real_trabalho:
        c.juros === 0 && c.inflacao === 0
          ? p.taxa_real_trabalho
          : texto(new Dec(p.taxa_real_trabalho).plus(mudancaReal(e, c.juros, c.inflacao))),
    },
  }
}

/** O maior gasto por mês que ainda deixa a margem de segurança inteira, em centavos do mês da virada. */
export function quantoCabe(s: FuturoSaida, e: FuturoEntrada): number {
  const comMargem = new Dec(s.renda_sustentavel).div(new Dec(1).plus(e.parametros.margem))
  return Math.floor(
    comMargem
      .plus(s.aluguel_liquido_2029 ?? 0)
      .plus(e.parametros.renda_certa_2029)
      .toNumber(),
  )
}

export interface Medida {
  cabe: number
  gasto: number
  /** positivo = falta por mês mesmo gastando a margem inteira */ falta: number
  /** o mês medido: a virada ou, depois dela, o mês atual */ desde: Mes
  /** patrimônio de 12 em 12 meses a partir de `desde`, em dinheiro desse mês; nunca abaixo de zero */ patrimonio: number[]
}
export const ANOS_DO_GRAFICO = 16

/** Mede 2029 com um choque. */
export function medir2029(entrada: FuturoEntrada, c: Choque = SEM_CHOQUE): Medida {
  const e = aplicarChoque(entrada, c)
  const s = futuro(e)
  const n = numerosRumo2029(s, e)
  const inicio =
    s.renda?.patrimonio ??
    (s.linha[s.linha.length - 1]?.saldo_final ?? e.aplicacoes.reduce((t, a) => t + a.saldo, e.saldo_caixa)) -
      (s.compras_depois ?? 0)
  const mensal = taxaRealMensal(s.renda?.taxa_real_anual ?? e.parametros.taxa_real_trabalho).toNumber()
  const entra = (s.aluguel_liquido_2029 ?? 0) + e.parametros.renda_certa_2029 - n.gasto_necessario
  const patrimonio = [Math.max(0, inicio)]
  let p = patrimonio[0]
  for (let m = 1; m <= ANOS_DO_GRAFICO * 12; m++) {
    p = Math.max(0, p * (1 + mensal) + entra)
    if (m % 12 === 0) patrimonio.push(Math.round(p))
  }
  const desde = s.renda?.mes ?? e.parametros.virada
  return { cabe: quantoCabe(s, e), gasto: n.gasto_necessario, falta: n.falta_sem_margem, desde, patrimonio }
}

export interface Problema {
  id: string
  texto: string
  choque: Choque
}
/** Os problemas pequenos desta família. Imóvel que hoje não conta para 2029 fica fora: perdê-lo não muda a conta. */
export function problemasPequenos(e: FuturoEntrada, s: FuturoSaida = futuro(e)): Problema[] {
  const P = PROBLEMA_PEQUENO
  const imoveis = (s.imoveis ?? [])
    .filter(i => i.entra_na_conta)
    .sort((a, b) => b.aluguel_liquido_mes - a.aluguel_liquido_mes)
    .slice(0, MAXIMO_DE_IMOVEIS)
  return [
    { id: 'juros', texto: 'juros 1 ponto menores', choque: { ...SEM_CHOQUE, juros: P.juros } },
    { id: 'inflacao', texto: 'inflação 1 ponto maior', choque: { ...SEM_CHOQUE, inflacao: P.inflacao } },
    ...imoveis.map(i => ({
      id: `imovel:${i.id}`,
      texto: `${i.apelido} vazio ${P.vazio} meses por ano`,
      choque: { ...SEM_CHOQUE, vazio: { [i.id]: P.vazio } },
    })),
    { id: 'gasto', texto: `gasto ${P.gasto}% maior`, choque: { ...SEM_CHOQUE, gasto: P.gasto } },
  ]
}

const juntar = (a: Choque, b: Choque): Choque => ({
  juros: a.juros + b.juros,
  inflacao: a.inflacao + b.inflacao,
  gasto: a.gasto + b.gasto,
  // dentro de problemasPequenos o vazio é zero ou por imóvel
  vazio: { ...(typeof a.vazio === 'object' ? a.vazio : {}), ...(typeof b.vazio === 'object' ? b.vazio : {}) },
})

export interface Queda {
  problemas: Problema[]
  falta: number
}
export interface Resistencia {
  base: Medida
  /** sem gasto = falta o gasto de 2029; não fecha = já falta sem problema nenhum; sozinho = um só derruba;
   *  dupla = só dois juntos derrubam; aguenta = nem dois juntos derrubam */
  situacao: 'sem gasto' | 'nao fecha' | 'sozinho' | 'dupla' | 'aguenta'
  /** o que derruba, do pior para o menos ruim; em "não fecha", o problema que mais pesa */ quedas: Queda[]
}

/** Procura o que derruba 2029. "Derruba" = a margem de segurança inteira acabou e ainda falta. */
export function testarResistencia(e: FuturoEntrada): Resistencia {
  const base = medir2029(e)
  if (base.gasto <= 0) return { base, situacao: 'sem gasto', quedas: [] }
  const problemas = problemasPequenos(e)
  const pior = (a: Queda, b: Queda) => b.falta - a.falta
  const sozinhos = problemas.map(p => ({ problemas: [p], falta: medir2029(e, p.choque).falta })).sort(pior)
  if (base.falta > 0) return { base, situacao: 'nao fecha', quedas: sozinhos.slice(0, 1) }
  const derrubam = sozinhos.filter(q => q.falta > 0)
  if (derrubam.length) return { base, situacao: 'sozinho', quedas: derrubam }
  const duplas = problemas
    .flatMap((a, i) =>
      problemas.slice(i + 1).map(b => ({ problemas: [a, b], falta: medir2029(e, juntar(a.choque, b.choque)).falta })),
    )
    .filter(q => q.falta > 0)
    .sort(pior)
  return { base, situacao: duplas.length ? 'dupla' : 'aguenta', quedas: duplas }
}
