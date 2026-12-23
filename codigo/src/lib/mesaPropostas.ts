// As decisões que a família pode pôr na Mesa, tiradas do cadastro (imóveis e desejos) e de três perguntas soltas.
// Aqui não há conta de 2029: quem calcula é lib/mesaDecisoes.ts. Valor que falta fica null, nunca zero.
import { compararMes, mesDaData, type FuturoEntrada, type Mes } from './futuro'
import { mesCurto } from './formato'
import type { Decisao, Mudanca } from './mesaDecisoes'
import { mesMais } from './plano'

export interface Proposta {
  id: string
  tipo: Mudanca['tipo']
  /** a coisa que ela mexe; duas propostas com o mesmo alvo não ficam ligadas juntas */ alvo: string
  acao: string
  /** nome do imóvel ou do desejo: é privado, o olho fechado esconde */ nome: string | null
  /** rótulo do campo de valor; null = esta decisão não pede valor */ pede: string | null
  /** centavos; null = falta informar */ valor: number | null
  mes: Mes | null
  /** meses que a pessoa pode escolher; vazio = não pede mês */ meses: Mes[]
}

/** Seis à vista: cabe no celular, e a busca do menor conjunto continua rápida. */
export const MAXIMO_NA_TELA = 6
/** Os dois lugares que sobram ficam para "gastar menos" e "guardar mais". */
const DO_CADASTRO_NO_INICIO = MAXIMO_NA_TELA - 2
/** Alugar, vender e receber levam um tempo: a sugestão é daqui a 3 meses, e a pessoa muda. */
const MESES_ATE_ACONTECER = 3

function mesesEntre(de: Mes, ate: Mes): Mes[] {
  const lista: Mes[] = []
  for (let m = de; compararMes(m, ate) <= 0; m = mesMais(m, 1)) lista.push(m)
  return lista
}
/** O mês preferido, ou o mais perto dele que dá para escolher. */
function sugerir(meses: Mes[], preferido: Mes): Mes | null {
  if (!meses.length) return null
  if (compararMes(preferido, meses[0]) < 0) return meses[0]
  return meses.includes(preferido) ? preferido : meses[meses.length - 1]
}
const positivo = (v: number | null | undefined) => (v && v > 0 ? v : null)

function dosImoveis(e: FuturoEntrada, meses: Mes[]): Proposta[] {
  const contaEm2029 = mesMais(e.parametros.virada, 11)
  const emBreve = sugerir(meses, mesMais(mesDaData(e.hoje), MESES_ATE_ACONTECER))
  return (e.imoveis ?? []).flatMap(i => {
    if (i.uso === 'mora' || i.venda_contrato) return []
    const comum = { alvo: `imovel:${i.id}`, nome: i.apelido, meses }
    const vender: Proposta = {
      ...comum,
      id: `vender:${i.id}`,
      tipo: 'vender',
      acao: 'Vender',
      pede: 'Valor da venda',
      valor: positivo(i.venda_valor) ?? positivo(i.valor),
      mes: i.venda_mes ? sugerir(meses, i.venda_mes) : emBreve,
    }
    const jaConta = i.tem_contrato && i.contrato_ate && compararMes(i.contrato_ate, contaEm2029) >= 0
    if (jaConta) return [vender]
    const alugar: Proposta = {
      ...comum,
      id: `alugar:${i.id}`,
      tipo: 'alugar',
      acao: 'Alugar com contrato',
      pede: 'Aluguel por mês',
      valor: positivo(i.aluguel_bruto),
      mes: emBreve,
    }
    // Quem já marcou a venda no cadastro vê a venda primeiro.
    return i.uso === 'vende' || i.venda_valor ? [vender, alugar] : [alugar, vender]
  })
}

function dosDesejos(e: FuturoEntrada, nomes: Record<string, string>, meses: Mes[]): Proposta[] {
  const { virada } = e.parametros
  return e.desejos
    .filter(d => d.situacao !== 'feito' && d.situacao !== 'desisti' && compararMes(d.mes, virada) < 0)
    .sort((a, b) => b.valor - a.valor)
    .flatMap(d => {
      const comum = {
        alvo: `desejo:${d.id}`,
        nome: nomes[d.id] || `compra de ${mesCurto(d.mes)}`,
        pede: null,
        valor: null,
      }
      const depois = meses.filter(m => compararMes(m, d.mes) > 0)
      const desistir: Proposta = {
        ...comum,
        id: `desistir:${d.id}`,
        tipo: 'desistir',
        acao: 'Desistir de',
        mes: null,
        meses: [],
      }
      // compra paga com contrato adiantado não muda de mês pela Mesa
      if (d.volta_de === 'contrato' || !depois.length) return [desistir]
      const adiar: Proposta = {
        ...comum,
        id: `adiar:${d.id}`,
        tipo: 'adiar',
        acao: 'Adiar',
        mes: sugerir(depois, mesMais(d.mes, 12)),
        meses: depois,
      }
      return [adiar, desistir]
    })
}

/** Tudo o que pode ir para a Mesa. Vazio quando a virada já chegou. `nomes` = nome de cada desejo, pelo id. */
export function propostasDoCadastro(e: FuturoEntrada, nomes: Record<string, string> = {}): Proposta[] {
  const hoje = mesDaData(e.hoje)
  const meses = mesesEntre(mesMais(hoje, 1), mesMais(e.parametros.virada, -1))
  if (!meses.length) return []
  const solta = (id: Mudanca['tipo'], acao: string, pede: string): Proposta => ({
    id,
    tipo: id,
    alvo: id,
    acao,
    nome: null,
    pede,
    valor: null,
    mes: null,
    meses: [],
  })
  return [
    ...dosImoveis(e, meses),
    ...dosDesejos(e, nomes, meses),
    solta('gastar_menos', 'Gastar menos por mês em 2029', 'Quanto a menos por mês'),
    solta('guardar', 'Guardar mais todo mês até 2029', 'Quanto a mais por mês'),
    {
      ...solta('entrada', 'Contar com um dinheiro que entra uma vez', 'Quanto entra'),
      mes: sugerir(meses, mesMais(hoje, MESES_ATE_ACONTECER)),
      meses,
    },
  ]
}

/** O que já aparece na Mesa quando ela abre: uma decisão por coisa do cadastro, as prontas primeiro. */
export function mesaInicial(propostas: Proposta[]): string[] {
  const vistos = new Set<string>()
  const porCoisa = propostas.filter(p => {
    if (!p.nome || vistos.has(p.alvo)) return false
    vistos.add(p.alvo)
    return true
  })
  const pronta = (p: Proposta) => !p.pede || p.valor !== null
  const doCadastro = [...porCoisa.filter(pronta), ...porCoisa.filter(p => !pronta(p))].slice(0, DO_CADASTRO_NO_INICIO)
  const soltas = propostas.filter(p => !p.nome)
  return [...doCadastro, ...soltas].slice(0, MAXIMO_NA_TELA).map(p => p.id)
}

/** A decisão que vai para a conta; null = ainda falta informar algo. */
export function decisaoDaProposta(p: Proposta, valor: number | null, mes: Mes | null): Decisao | null {
  const coisa = p.alvo.slice(p.alvo.indexOf(':') + 1)
  if (p.pede && !valor) return null
  if (p.meses.length && !mes) return null
  switch (p.tipo) {
    case 'gastar_menos':
    case 'guardar':
      return { id: p.id, tipo: p.tipo, valor: valor! }
    case 'entrada':
      return { id: p.id, tipo: p.tipo, valor: valor!, mes: mes! }
    case 'alugar':
      return { id: p.id, tipo: p.tipo, imovel: coisa, aluguel: valor!, mes: mes! }
    case 'vender':
      return { id: p.id, tipo: p.tipo, imovel: coisa, valor: valor!, mes: mes! }
    case 'adiar':
      return { id: p.id, tipo: p.tipo, desejo: coisa, mes: mes! }
    case 'desistir':
      return { id: p.id, tipo: p.tipo, desejo: coisa }
  }
}
