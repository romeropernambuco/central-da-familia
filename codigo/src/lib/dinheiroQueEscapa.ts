// O dinheiro que escapa (dono, 23/12/2026): o que sai todo mês sem ninguém decidir, o que subiu e o que parece
// anotado duas vezes. Só a conta: a tela pergunta e a pessoa decide. Nada é gravado aqui.
// Gastos em reais, como em Lancamento; o efeito em 2029 sai em centavos, pela mesma conta da Mesa de decisões.
import type { Lancamento } from '../api/tipos'
import { centavos, diasEntre, mesAnterior } from './formato'
import type { FuturoEntrada } from './futuro'
import { grupoDoGasto } from './iconeDoGasto'
import { montarMesa } from './mesaDecisoes'
import { mesMais } from './plano'

/** Aviso de aumento só acima de R$ 100 por mês (decisão do dono, 23/12/2026). */
export const AUMENTO_MINIMO = 100
const MESES_DO_COSTUME = 3
const DIAS_DO_DOBRO = 3
/** Mês que começou a ser anotado depois deste dia pode estar pela metade. */
const DIA_DO_COMECO = 7

export interface SaiTodoMes {
  nome: string
  /** média por mês, em reais */
  porMes: number
  /** 'assinatura' = uma vez por mês e quase o mesmo valor; 'costume' = várias vezes ou valor que varia */
  jeito: 'assinatura' | 'costume'
}
export interface Subiu {
  nome: string
  antes: number
  agora: number
  aumento: number
  /** quanto subiu, em % do que era */
  pct: number
  /** o que mais pesou: cada compra saiu mais cara ou foram mais compras */
  motivo: 'mais caro' | 'mais vezes'
}
export interface DinheiroQueEscapa {
  /** null = ainda não há 3 meses fechados com gastos anotados */
  todoMes: SaiTodoMes[] | null
  /** null = ainda não há 4 meses fechados: o último e os 3 com que ele se compara */
  subiu: Subiu[] | null
  /** pares com cara de ser a mesma conta: é suspeita, quem diz é a pessoa */
  emDobro: [Lancamento, Lancamento][]
  /** o que falta para as duas listas de cima; ausente = não falta nada */
  falta?: MesesQueFaltam
}
export interface MesesQueFaltam {
  /** meses completos seguidos, contando do último mês fechado para trás */ completos: number
  /** mês (AAAA-MM) em que cada lista passa a dar, se a família anotar todos até lá */
  chega: { todoMes: string; subiu: string }
  /** o mês fechado mais novo que ficou de fora porque começou a ser anotado tarde */
  pelaMetade: { mes: string; dia: number } | null
}

const chave = (d: string | null) =>
  (d || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
const soma = (l: Lancamento[]) => centavos(l.reduce((s, x) => s + x.valor, 0))
const agrupar = (lista: Lancamento[], por: (l: Lancamento) => string) => {
  const m = new Map<string, Lancamento[]>()
  for (const l of lista) {
    const k = por(l)
    if (k) m.set(k, [...(m.get(k) || []), l])
  }
  return m
}
/** Os `n` meses fechados antes de `mes`, do mais novo para o mais velho. */
const fechados = (mes: string, n: number) => {
  const out = [mesAnterior(mes)]
  while (out.length < n) out.push(mesAnterior(out[out.length - 1]))
  return out
}
const noMes = (lista: Lancamento[], mes: string) => lista.filter(l => l.data.startsWith(mes))

function saiTodoMes(lista: Lancamento[], meses: string[]): SaiTodoMes[] {
  return [...agrupar(lista, l => chave(l.descricao)).values()]
    .flatMap((compras): SaiTodoMes[] => {
      const porMes = meses.map(m => noMes(compras, m))
      if (porMes.some(m => !m.length)) return []
      const totais = porMes.map(soma)
      const media = centavos(totais.reduce((a, b) => a + b, 0) / meses.length)
      const fixo = porMes.every(m => m.length === 1) && Math.max(...totais) - Math.min(...totais) <= media * 0.1
      const ultima = porMes[0].reduce((a, b) => (b.data > a.data ? b : a))
      return [{ nome: ultima.descricao!.trim(), porMes: media, jeito: fixo ? 'assinatura' : 'costume' }]
    })
    .sort((a, b) => b.porMes - a.porMes)
}

// sem tipo conhecido, compara pelo nome: "Outros" junta coisas que não têm nada a ver
const nomeDoGrupo = (limite: (envelope: string) => string | null) => (l: Lancamento) => {
  const g = grupoDoGasto(l.descricao, limite(l.envelope_id), l.tipo).nome
  return g === 'Outros' ? chave(l.descricao) : g
}

function oQueSubiu(lista: Lancamento[], meses: string[], limite: (envelope: string) => string | null): Subiu[] {
  const nomeDe = nomeDoGrupo(limite)
  const [ultimo, ...anteriores] = meses
  return [...agrupar(lista, nomeDe)]
    .flatMap(([nome, compras]): Subiu[] => {
      const agora = noMes(compras, ultimo)
      const antes = anteriores.map(m => noMes(compras, m))
      // gasto que não tinha todo mês (médico, presente) não tem costume para comparar
      if (!agora.length || antes.some(m => !m.length)) return []
      const era = soma(antes.flat()) / antes.length
      const vezes = antes.flat().length / antes.length
      const aumento = centavos(soma(agora) - era)
      if (era <= 0 || aumento <= AUMENTO_MINIMO) return []
      const peloPreco = (soma(agora) / agora.length - era / vezes) * agora.length
      return [
        {
          nome: grupoDoGasto(null, null, nome).nome === nome ? nome : agora[0].descricao!.trim(),
          antes: centavos(era),
          agora: soma(agora),
          aumento,
          pct: Math.round((aumento / era) * 100),
          motivo: peloPreco >= aumento / 2 ? 'mais caro' : 'mais vezes',
        },
      ]
    })
    .sort((a, b) => b.aumento - a.aumento)
}

/** "Luz" e "Conta de luz" podem ser a mesma conta; "Luz" e "Mercado", não. */
const nomesParecidos = (a: string, b: string) => {
  const [x, y] = [a.split(' '), b.split(' ')].sort((p, q) => p.length - q.length)
  return !!a && !!b && x.every(p => y.includes(p))
}

function pareceEmDobro(lista: Lancamento[]): [Lancamento, Lancamento][] {
  const igual = (l: Lancamento) => `${chave(l.descricao)}|${centavos(l.valor)}`
  const vezes = agrupar(lista, igual)
  // 3 vezes ou mais com o mesmo nome e valor é costume (o café de todo dia), não engano
  const ordem = lista
    .filter(l => vezes.get(igual(l))!.length < 3)
    .sort((a, b) => a.data.localeCompare(b.data) || a.criado_em.localeCompare(b.criado_em))
  const usados = new Set<string>()
  const pares: [Lancamento, Lancamento][] = []
  ordem.forEach((a, i) => {
    if (usados.has(a.id)) return
    const b = ordem
      .slice(i + 1)
      .find(
        x =>
          !usados.has(x.id) &&
          centavos(x.valor) === centavos(a.valor) &&
          diasEntre(a.data, x.data) <= DIAS_DO_DOBRO &&
          nomesParecidos(chave(a.descricao), chave(x.descricao)),
      )
    if (!b) return
    usados.add(a.id).add(b.id)
    pares.push([a, b])
  })
  return pares.sort((x, y) => y[0].valor - x[0].valor)
}

const queValem = (lista: Lancamento[], hoje: string) =>
  lista.filter(l => !l.apagado_em && !l.parcela && l.valor > 0 && l.data <= hoje)
const aVista = (l: Lancamento) => (l.parcelas ?? 1) <= 1

/**
 * Quais meses fechados estão completos (23/12/2026). Quem começou a anotar no dia 20 tem um mês pequeno, e o mês seguinte
 * pareceria um aumento. Vale o costume da casa: começar tarde só conta como pela metade se outro mês começou cedo, ou se
 * ainda há poucos meses para saber.
 */
function mesesCompletos(vivos: Lancamento[], hoje: string) {
  const mes = hoje.slice(0, 7)
  const janela = fechados(mes, MESES_DO_COSTUME + 1)
  const comeco = (m: string) => noMes(vivos, m).reduce((d, l) => Math.min(d, Number(l.data.slice(8, 10))), Infinity)
  const dias = janela.map(comeco).filter(Number.isFinite)
  const cedo = Math.min(...dias)
  const tarde = (dia: number) =>
    dia > DIA_DO_COMECO && (dias.length < MESES_DO_COSTUME || cedo <= DIA_DO_COMECO || dia - cedo > DIA_DO_COMECO)
  const completo = (m: string) => Number.isFinite(comeco(m)) && !tarde(comeco(m))
  const falha = janela.findIndex(m => !completo(m))
  const completos = falha < 0 ? janela.length : falha
  // o mês de hoje também precisa ter começado cedo; sem nada anotado ainda, vale o dia de hoje
  const desteMes = Math.min(comeco(mes), Number(hoje.slice(8, 10)))
  const chega = (n: number) => mesMais(mes, tarde(desteMes) ? n + 1 : n - completos)
  const metade = janela.find(m => Number.isFinite(comeco(m)) && !completo(m))
  const falta: MesesQueFaltam = {
    completos,
    chega: { todoMes: chega(MESES_DO_COSTUME), subiu: chega(MESES_DO_COSTUME + 1) },
    pelaMetade: metade ? { mes: metade, dia: comeco(metade) } : null,
  }
  return falta
}

/**
 * `lancamentos`: o mês de `hoje` e os 4 anteriores. O mês em andamento só entra na busca de conta em dobro: comparar
 * meio mês com mês inteiro esconderia o aumento. Compra parcelada fica fora do que volta todo mês: ela acaba.
 */
export function dinheiroQueEscapa(
  lancamentos: Lancamento[],
  hoje: string,
  limite: (envelope: string) => string | null = () => null,
): DinheiroQueEscapa {
  const mes = hoje.slice(0, 7)
  const vivos = queValem(lancamentos, hoje)
  const semParcela = vivos.filter(aVista)
  const falta = mesesCompletos(vivos, hoje)
  const costume = fechados(mes, MESES_DO_COSTUME)
  const comparar = fechados(mes, MESES_DO_COSTUME + 1)
  return {
    todoMes: falta.completos >= costume.length ? saiTodoMes(semParcela, costume) : null,
    subiu: falta.completos >= comparar.length ? oQueSubiu(semParcela, comparar, limite) : null,
    emDobro: pareceEmDobro(vivos.filter(l => l.data.slice(0, 7) >= costume[0])),
    ...(falta.completos < comparar.length && { falta }),
  }
}

/** O gasto de todo mês já está dentro do grupo que subiu? (o aplicativo de comida dentro de "Restaurante") */
export function fazParteDe(
  lancamentos: Lancamento[],
  gasto: SaiTodoMes,
  grupo: Subiu,
  limite: (envelope: string) => string | null = () => null,
): boolean {
  const nomeDe = nomeDoGrupo(limite)
  return lancamentos.some(
    l => chave(l.descricao) === chave(gasto.nome) && [grupo.nome, chave(grupo.nome)].includes(nomeDe(l)),
  )
}

export interface MesDoGasto {
  mes: string
  total: number
  vezes: number
}
/** Um gasto de `subiu` nos 4 meses comparados, do mais velho para o mais novo. Junta os gastos do mesmo jeito que `subiu`. */
export function historiaDoGasto(
  lancamentos: Lancamento[],
  hoje: string,
  nome: string,
  limite: (envelope: string) => string | null = () => null,
): MesDoGasto[] {
  const nomeDe = nomeDoGrupo(limite)
  const dele = queValem(lancamentos, hoje).filter(l => aVista(l) && [nome, chave(nome)].includes(nomeDe(l)))
  return fechados(hoje.slice(0, 7), MESES_DO_COSTUME + 1)
    .reverse()
    .map(mes => ({ mes, total: soma(noMes(dele, mes)), vezes: noMes(dele, mes).length }))
}

/**
 * Quanto 2029 melhora por mês (centavos) se este gasto deixar de existir até lá. Vale quando ele está dentro do gasto
 * previsto para 2029. null = não dá para calcular (o corte passa do gasto previsto, ou o rendimento não repõe a inflação).
 */
export function efeitoDeCortar(entrada: FuturoEntrada, porMes: number): number | null {
  const valor = Math.round(porMes * 100)
  return montarMesa(entrada, [{ id: 'corte', tipo: 'gastar_menos', valor }], []).decisoes[0].sozinha
}
