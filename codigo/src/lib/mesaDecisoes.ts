// Mesa de decisões: várias decisões ligadas ao mesmo tempo, e a resposta "2029 fecha?".
// Aprovada pelo dono em 23/12/2026 (etapa 1: só a conta). Serve ao Planejamento e ao Escritório.
// Só muda uma cópia da entrada e chama o motor. Nada é gravado e nenhuma conta de renda é refeita aqui.
import { compararMes, futuro, mesDaData, proximoMes, type FuturoEntrada, type Mes } from './futuro'
import { mesMais } from './plano'
import { numerosRumo2029 } from './rumo2029'

/** Valores em centavos. */
export type Mudanca =
  /** gasto mensal menor em 2029, em valor de hoje */
  | { tipo: 'gastar_menos'; valor: number }
  /** guardar a mais todo mês, do mês que vem até a virada */
  | { tipo: 'guardar'; valor: number }
  /** dinheiro que entra uma vez só */
  | { tipo: 'entrada'; valor: number; mes: Mes }
  /** contrato novo de aluguel a partir de `mes`, longo o bastante para contar em 2029 */
  | { tipo: 'alugar'; imovel: string; aluguel: number; mes: Mes }
  | { tipo: 'vender'; imovel: string; valor: number; mes: Mes }
  | { tipo: 'adiar'; desejo: string; mes: Mes }
  | { tipo: 'desistir'; desejo: string }
export type Decisao = { id: string } & Mudanca

export interface Situacao {
  /** quanto falta por mês em 2029, com a margem; negativo = sobra; null = o rendimento não repõe a inflação */
  falta: number | null
  fecha: boolean
  /** primeiro mês em que o caixa fica abaixo do piso */ aperta: Mes | null
}
export interface DecisaoNaMesa {
  id: string
  ligada: boolean
  /** quanto melhora 2029 por mês se for a única decisão */ sozinha: number | null
  /** quanto ela melhora por mês somada às outras que estão ligadas */ junto: number | null
  erro: string | null
}
export interface Mesa {
  oficial: Situacao
  agora: Situacao
  decisoes: DecisaoNaMesa[]
  /** desejos do plano marcados para a virada ou depois: fora do caixa até 2028, já descontados do que rende */
  foraDaConta: string[]
}
/** 8 decisões = no máximo 256 combinações, leve para o celular. */
export const MAXIMO_DE_DECISOES = 8

const mesValido = (m: string) => /^\d{4}-(0[1-9]|1[0-2])$/.test(m)
const pendente = (situacao?: string) => situacao !== 'feito' && situacao !== 'desisti'
/** O motor só conta em 2029 o contrato que vai até 12 meses depois da virada. */
const contratoMinimo = (e: FuturoEntrada) => mesMais(e.parametros.virada, 11)
/** A coisa que a decisão mexe. Duas decisões ligadas não podem mexer na mesma. */
const alvo = (d: Decisao) =>
  'imovel' in d ? `imovel:${d.imovel}` : 'desejo' in d ? `desejo:${d.desejo}` : `solta:${d.id}`

function problemaDoImovel(e: FuturoEntrada, d: Extract<Decisao, { imovel: string }>): string | null {
  const i = e.imoveis?.find(x => x.id === d.imovel)
  if (!i) return 'Este imóvel não está mais no cadastro.'
  // Sair da casa custa outra moradia, e a Mesa não sabe esse valor: 2029 pareceria melhor do que é.
  if (i.uso === 'mora') return 'A família mora neste imóvel, e a Mesa ainda não conta o custo de morar em outro lugar.'
  if (i.venda_contrato) return 'Este imóvel já tem venda com contrato.'
  const alugado = i.tem_contrato && i.contrato_ate
  if (d.tipo === 'alugar' && alugado && compararMes(alugado, contratoMinimo(e)) >= 0)
    return 'Este imóvel já tem contrato que conta em 2029.'
  return null
}

function problemaDoDesejo(e: FuturoEntrada, d: Extract<Decisao, { desejo: string }>): string | null {
  const x = e.desejos.find(y => y.id === d.desejo && pendente(y.situacao))
  if (!x) return 'Este desejo não está mais na lista.'
  if (d.tipo === 'desistir') return null
  if (compararMes(d.mes, x.mes) <= 0) return 'Escolha um mês depois do que está no plano.'
  if (compararMes(x.mes, e.parametros.virada) >= 0) return 'Este desejo já está marcado para depois da virada.'
  if (x.volta_de === 'contrato') return 'Este desejo é pago com contrato adiantado: mude o mês no próprio desejo.'
  return null
}

function problema(e: FuturoEntrada, d: Decisao): string | null {
  const hoje = mesDaData(e.hoje)
  const { virada } = e.parametros
  if (compararMes(hoje, virada) >= 0) return 'A Mesa compara decisões até a virada de 2029.'
  const valor = 'valor' in d ? d.valor : d.tipo === 'alugar' ? d.aluguel : null
  if (valor !== null && (!Number.isInteger(valor) || valor <= 0)) return 'Digite um valor maior que zero.'
  if (d.tipo === 'gastar_menos' && d.valor > e.parametros.gasto_2029_hoje)
    return 'O corte é maior que o gasto previsto para 2029.'
  if ('mes' in d && (!mesValido(d.mes) || compararMes(d.mes, hoje) <= 0)) return 'Escolha um mês que ainda não chegou.'
  if ((d.tipo === 'entrada' || d.tipo === 'vender') && compararMes(d.mes, virada) >= 0)
    return 'Para ajudar 2029, o dinheiro precisa entrar até dezembro de 2028.'
  if (d.tipo === 'alugar' && compararMes(d.mes, virada) > 0)
    return 'Para contar em 2029, o aluguel precisa começar até janeiro de 2029.'
  if ('imovel' in d) return problemaDoImovel(e, d)
  return 'desejo' in d ? problemaDoDesejo(e, d) : null
}

function aplicarUma(e: FuturoEntrada, d: Decisao): FuturoEntrada {
  const p = e.parametros
  const ultimo = mesMais(p.virada, -1)
  const entra = (id: string, mes: Mes, valor: number) => ({
    id: `simular:${id}`,
    dono: '',
    valor,
    mes_previsto: mes,
    mes_novo: null,
    certo: true,
    recebido: false,
  })
  switch (d.tipo) {
    case 'gastar_menos':
      return { ...e, parametros: { ...p, gasto_2029_hoje: p.gasto_2029_hoje - d.valor } }
    case 'entrada':
      return { ...e, recebimentos: [...e.recebimentos, entra(d.id, d.mes, d.valor)] }
    case 'guardar': {
      const recebimentos = [...e.recebimentos]
      for (let m = proximoMes(mesDaData(e.hoje)); compararMes(m, ultimo) <= 0; m = proximoMes(m))
        recebimentos.push(entra(`${d.id}:${m}`, m, d.valor))
      return { ...e, recebimentos }
    }
    case 'alugar':
      return {
        ...e,
        imoveis: e.imoveis?.flatMap(i => {
          if (i.id !== d.imovel) return [i]
          // O contrato de hoje vale até a véspera do novo: os aluguéis já certos não somem nem contam duas vezes.
          const antes = mesMais(d.mes, -1)
          const contrato_ate = i.contrato_ate && compararMes(i.contrato_ate, antes) > 0 ? antes : i.contrato_ate
          return [
            { ...i, contrato_ate },
            {
              ...i,
              id: `simular:${i.id}`,
              valor: 0, // o valor do imóvel já está na linha de cima
              uso: 'aluga' as const,
              aluguel_bruto: d.aluguel,
              tem_contrato: true,
              contrato_ate: contratoMinimo(e),
              sem_aluguel_ate: d.mes,
              venda_valor: null,
              venda_mes: null,
            },
          ]
        }),
      }
    case 'vender':
      return {
        ...e,
        imoveis: e.imoveis?.map(i =>
          i.id !== d.imovel ? i : { ...i, venda_valor: d.valor, venda_mes: d.mes, venda_contrato: true },
        ),
      }
    case 'desistir':
      return { ...e, desejos: e.desejos.filter(x => x.id !== d.desejo) }
    case 'adiar': {
      // Depois da virada o motor deixa a compra de fora, e adiar pareceria de graça.
      // Por prudência ela conta como se fosse no último mês antes da virada.
      const mes = compararMes(d.mes, ultimo) > 0 ? ultimo : d.mes
      return {
        ...e,
        desejos: e.desejos.map(x => {
          if (x.id !== d.desejo) return x
          // o que volta (a venda do carro velho, por exemplo) anda junto com a compra
          const volta_mes = x.volta_mes && mesMais(x.volta_mes, compararMes(mes, x.mes))
          return { ...x, mes, volta_mes }
        }),
      }
    }
  }
}

function medir(e: FuturoEntrada): Situacao {
  const s = futuro(e)
  return {
    falta: numerosRumo2029(s, e).falta_com_margem,
    fecha: s.patrimonio_necessario !== null && s.folga >= 0,
    aperta: s.linha.find(l => l.fica_devendo > 0)?.mes ?? null,
  }
}
const melhora = (antes: Situacao, depois: Situacao) =>
  antes.falta === null || depois.falta === null ? null : Math.round(antes.falta - depois.falta)

function conferir(decisoes: Decisao[]) {
  if (decisoes.length > MAXIMO_DE_DECISOES) throw new Error(`No máximo ${MAXIMO_DE_DECISOES} decisões na Mesa.`)
  if (new Set(decisoes.map(d => d.id)).size !== decisoes.length) throw new Error('Decisões com o mesmo id.')
}

/** O plano com as decisões ligadas. Decisão com problema não entra na conta e volta com o motivo. */
export function montarMesa(oficial: FuturoEntrada, decisoes: Decisao[], ligadas: string[]): Mesa {
  conferir(decisoes)
  const usados = new Set<string>()
  const erros = new Map<string, string>()
  const valem: Decisao[] = []
  for (const d of decisoes) {
    const erro = problema(oficial, d)
    if (erro) erros.set(d.id, erro)
    else if (ligadas.includes(d.id)) {
      if (usados.has(alvo(d))) erros.set(d.id, 'Outra decisão ligada já mexe nesta mesma coisa.')
      else {
        usados.add(alvo(d))
        valem.push(d)
      }
    }
  }
  const com = (lista: Decisao[]) => medir(lista.reduce(aplicarUma, oficial))
  const base = com([])
  const agora = com(valem)
  return {
    oficial: base,
    agora,
    decisoes: decisoes.map(d => {
      const ligada = valem.includes(d)
      const erro = erros.get(d.id) ?? null
      if (erro) return { id: d.id, ligada, sozinha: null, junto: null, erro }
      const junto = ligada
        ? melhora(com(valem.filter(x => x !== d)), agora)
        : usados.has(alvo(d))
          ? null
          : melhora(agora, com([...valem, d]))
      return { id: d.id, ligada, sozinha: melhora(base, com([d])), junto, erro }
    }),
    foraDaConta: oficial.desejos
      .filter(x => pendente(x.situacao) && compararMes(x.mes, oficial.parametros.virada) >= 0)
      .map(x => x.id),
  }
}

/**
 * O menor número de decisões que fecha 2029 sem criar aperto no caixa. No empate, a combinação que sobra mais.
 * [] = o plano já fecha; null = nem todas juntas resolvem.
 */
export function menorConjunto(oficial: FuturoEntrada, decisoes: Decisao[]): string[] | null {
  conferir(decisoes)
  const base = medir(oficial)
  if (base.fecha) return []
  const boas = decisoes.filter(d => !problema(oficial, d))
  for (let tamanho = 1; tamanho <= boas.length; tamanho++) {
    let melhor: { ids: string[]; falta: number } | null = null
    for (let bits = 1; bits < 1 << boas.length; bits++) {
      const lista = boas.filter((_, i) => (bits >> i) & 1)
      if (lista.length !== tamanho || new Set(lista.map(alvo)).size !== tamanho) continue
      const s = medir(lista.reduce(aplicarUma, oficial))
      if (!s.fecha || s.falta === null) continue
      const pioraCaixa = s.aperta !== null && (base.aperta === null || compararMes(s.aperta, base.aperta) < 0)
      if (!pioraCaixa && (!melhor || s.falta < melhor.falta)) melhor = { ids: lista.map(d => d.id), falta: s.falta }
    }
    if (melhor) return melhor.ids
  }
  return null
}
