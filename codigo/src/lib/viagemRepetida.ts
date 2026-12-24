// A mesma viagem anotada como desejo e em Viagens planejadas desconta 2 vezes do plano. Aqui só se desconfia:
// a tela avisa, e quem decide qual das duas fica é a pessoa. Nada é apagado sozinho.
import type { DesejoTela } from '../api/tipos'
import type { ViagemPlanejada } from './viagem'

type DesejoDeViagem = Pick<DesejoTela, 'nome' | 'mes' | 'valor'>

const semAcento = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
/** Palavras que toda viagem tem: sozinhas, não dizem que é a mesma. */
const COMUNS = new Set(
  'viagem viagens viajar ferias passeio passagem passagens hotel para pela pelo com familia casal todos nossa nosso ano janeiro fevereiro marco abril maio junho julho agosto setembro outubro novembro dezembro'.split(
    ' ',
  ),
)
const palavras = (s: string) =>
  semAcento(s)
    .split(/[^a-z]+/)
    .filter(p => p.length >= 4 && !COMUNS.has(p))
const pareceViagem = (s: string) => /\b(viage\w*|viajar|ferias|passage\w*|cruzeiro|hotel)\b/.test(semAcento(s))
const mesesDeDistancia = (a: string, b: string) => {
  const n = (m: string) => Number(m.slice(0, 4)) * 12 + Number(m.slice(5, 7))
  return Math.abs(n(a) - n(b))
}

/** O mesmo lugar em meses próximos; ou, sem o lugar no nome, viagem do mesmo mês com preço parecido (até 20%). */
export function viagemRepetida(d: DesejoDeViagem, viagens: ViagemPlanejada[]): ViagemPlanejada | null {
  const lugares = palavras(d.nome)
  return (
    viagens.find(v => {
      if (v.situacao === 'feita') return false
      const distancia = mesesDeDistancia(d.mes, v.mes)
      if (distancia <= 3 && palavras(v.nome).some(p => lugares.includes(p))) return true
      const preco = v.pacote + v.custos_la
      return pareceViagem(d.nome) && distancia <= 1 && Math.abs(d.valor - preco) <= preco * 0.2
    }) ?? null
  )
}
