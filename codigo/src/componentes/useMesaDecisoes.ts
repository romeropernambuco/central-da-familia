// O que está em cima da Mesa: escolhas, valores digitados, a conta e os caminhos guardados.
// Vive só na memória desta tela. Nada é gravado, nem no aparelho nem no banco.
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import type { FuturoEntrada } from '../lib/futuro'
import { textoParaValor, valorDigitadoValido, valorParaTexto } from '../lib/formato'
import { menorConjunto, montarMesa, type Decisao } from '../lib/mesaDecisoes'
import {
  decisaoDaProposta,
  MAXIMO_NA_TELA,
  mesaInicial,
  propostasDoCadastro,
  type Proposta,
} from '../lib/mesaPropostas'

export const MAXIMO_DE_CAMINHOS = 3
/** O que a pessoa mudou numa decisão. O valor é o texto digitado, em reais. */
interface Ajuste {
  valor?: string
  mes?: string
}
interface Escolhas {
  /** null = a Mesa ainda está como abriu */ naMesa: string[] | null
  ligadas: string[]
  ajustes: Record<string, Ajuste>
}
export interface Caminho {
  id: number
  frases: { acao: string; nome: string | null; /** reais */ valor: number | null; mes: string | null }[]
  escolhas: Escolhas
  decisoes: Decisao[]
}
export type Busca = 'calculando' | 'ja fecha' | 'achou' | 'nao fecha' | null

const NADA: Escolhas = { naMesa: null, ligadas: [], ajustes: {} }

function lerValor(texto: string): number | null {
  if (!texto || !valorDigitadoValido(texto)) return null
  const v = Math.round(textoParaValor(texto) * 100)
  return v > 0 ? v : null
}

export function useMesaDecisoes(entrada: FuturoEntrada, nomes: Record<string, string>) {
  const [escolhas, setEscolhas] = useState<Escolhas>(NADA)
  const [caminhos, setCaminhos] = useState<Caminho[]>([])
  const [busca, setBusca] = useState<Busca>(null)
  const relogio = useRef<ReturnType<typeof setTimeout>>()
  // números novos (saldo atualizado, outro cenário): a resposta da busca anterior não vale mais
  useEffect(() => {
    setBusca(null)
    return () => clearTimeout(relogio.current)
  }, [entrada])

  const propostas = useMemo(() => propostasDoCadastro(entrada, nomes), [entrada, nomes])
  const inicial = useMemo(() => mesaInicial(propostas), [propostas])
  const naMesa = escolhas.naMesa ?? inicial
  const linhas = naMesa.flatMap(id => {
    const p = propostas.find(x => x.id === id)
    if (!p) return []
    const a = escolhas.ajustes[id]
    const valor = a?.valor ?? (p.valor === null ? '' : valorParaTexto(p.valor / 100))
    const mes = a?.mes && p.meses.includes(a.mes) ? a.mes : p.mes
    return [{ proposta: p, valor, mes, decisao: decisaoDaProposta(p, lerValor(valor), mes) }]
  })
  // A conta leva uma fração de segundo: ela espera a digitação, e o campo não trava.
  const pedido = useDeferredValue(
    JSON.stringify({ decisoes: linhas.flatMap(l => l.decisao ?? []), ligadas: escolhas.ligadas }),
  )
  const mesa = useMemo(() => {
    const { decisoes, ligadas } = JSON.parse(pedido) as { decisoes: Decisao[]; ligadas: string[] }
    const conta = montarMesa(entrada, decisoes, ligadas)
    // Alugar ligado e vender desligado, no mesmo imóvel: ligar um desliga o outro. O efeito mostrado é o da troca.
    const alvo = (id: string) => propostas.find(p => p.id === id)?.alvo
    const valendo = conta.decisoes.filter(d => d.ligada).map(d => d.id)
    const trocas: Record<string, number | null> = {}
    for (const d of conta.decisoes) {
      if (d.ligada || d.erro || !valendo.some(id => alvo(id) === alvo(d.id))) continue
      const ids = [...valendo.filter(id => alvo(id) !== alvo(d.id)), d.id]
      const depois = montarMesa(
        entrada,
        decisoes.filter(x => ids.includes(x.id)),
        ids,
      ).agora.falta
      trocas[d.id] = conta.agora.falta === null || depois === null ? null : conta.agora.falta - depois
    }
    return { ...conta, trocas }
  }, [entrada, pedido, propostas])
  const contas = useMemo(
    () =>
      caminhos.map(c => {
        const ids = c.decisoes.map(d => d.id)
        const { agora, decisoes } = montarMesa(entrada, c.decisoes, ids)
        return { situacao: agora, naoValem: decisoes.filter(d => d.erro).length }
      }),
    [entrada, caminhos],
  )

  const mudar = (novo: Partial<Escolhas>) => {
    clearTimeout(relogio.current)
    setBusca(null)
    setEscolhas(e => ({ ...e, ...novo }))
  }
  // só conta como ligada a decisão que a conta aceitou
  const ligadas = linhas.filter(l => mesa.decisoes.some(d => d.id === l.proposta.id && d.ligada))
  return {
    linhas,
    mesa,
    busca,
    ligadas: ligadas.length,
    propostas,
    fora: propostas.filter(p => !naMesa.includes(p.id)),
    cheia: linhas.length >= MAXIMO_NA_TELA,
    caminhos: caminhos.map((c, i) => ({ ...c, ...contas[i] })),
    ajustar: (id: string, a: Ajuste) =>
      mudar({ ajustes: { ...escolhas.ajustes, [id]: { ...escolhas.ajustes[id], ...a } } }),
    /** Ligar uma decisão desliga a outra que mexe na mesma coisa: não dá para alugar e vender o mesmo imóvel. */
    alternar: (p: Proposta) => {
      const mesmaCoisa = propostas.filter(x => x.alvo === p.alvo).map(x => x.id)
      const resto = escolhas.ligadas.filter(id => !mesmaCoisa.includes(id))
      mudar({ ligadas: escolhas.ligadas.includes(p.id) ? resto : [...resto, p.id] })
    },
    por: (id: string) => mudar({ naMesa: [...linhas.map(l => l.proposta.id), id].slice(0, MAXIMO_NA_TELA) }),
    tirar: (id: string) =>
      mudar({ naMesa: naMesa.filter(x => x !== id), ligadas: escolhas.ligadas.filter(x => x !== id) }),
    desligarTudo: () => mudar({ ligadas: [] }),
    procurar: () => {
      const decisoes = linhas.flatMap(l => l.decisao ?? [])
      setBusca('calculando')
      clearTimeout(relogio.current)
      // o respiro deixa o aviso "Calculando" aparecer antes de a conta ocupar o aparelho
      relogio.current = setTimeout(() => {
        const achado = menorConjunto(entrada, decisoes)
        if (achado?.length) setEscolhas(e => ({ ...e, ligadas: achado }))
        setBusca(achado === null ? 'nao fecha' : achado.length ? 'achou' : 'ja fecha')
      }, 60)
    },
    guardarCaminho: () =>
      setCaminhos(cs => {
        if (cs.length >= MAXIMO_DE_CAMINHOS || !ligadas.length) return cs
        const novo: Caminho = {
          id: [1, 2, 3].find(n => !cs.some(c => c.id === n))!,
          frases: ligadas.map(l => ({
            acao: l.proposta.acao,
            nome: l.proposta.nome,
            valor: l.proposta.pede ? textoParaValor(l.valor) : null,
            mes: l.mes,
          })),
          // guarda o valor e o mês de cada uma: se o cadastro mudar, reabrir mostra a mesma conta do cartão
          escolhas: {
            naMesa,
            ligadas: ligadas.map(l => l.proposta.id),
            ajustes: {
              ...escolhas.ajustes,
              ...Object.fromEntries(ligadas.map(l => [l.proposta.id, { valor: l.valor, mes: l.mes ?? undefined }])),
            },
          },
          decisoes: ligadas.flatMap(l => l.decisao ?? []),
        }
        return [...cs, novo].sort((a, b) => a.id - b.id)
      }),
    usarCaminho: (c: Caminho) => mudar(c.escolhas),
    tirarCaminho: (id: number) => setCaminhos(cs => cs.filter(c => c.id !== id)),
  }
}
export type MesaAberta = ReturnType<typeof useMesaDecisoes>
