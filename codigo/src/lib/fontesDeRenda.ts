// A ficha de cada fonte de renda: o que é, de quem é, quanto rende limpo por mês, em que dia cai, se é certa ou incerta
// e o que ainda falta informar. Só conta, sem tela e sem rede. Valores em centavos inteiros.
// O total de 2029 continua sendo o do motor (lib/rumo2029.ts): as fichas abrem esse total, nunca somam por cima dele.
import { mesCurto, reais } from './formato'
import { Dec, type FuturoEntrada, type FuturoSaida, type Imovel, type ImovelSaida, type Mes } from './futuro'
import { numerosRumo2029 } from './rumo2029'

export type TipoFonte = 'aplicacoes' | 'aluguel' | 'renda_certa' | 'empresa' | 'energia_solar' | 'emprestado' | 'outro'

export interface FichaFonte {
  id: string
  tipo: TipoFonte
  /** nome que a família deu (privado: o olho fechado esconde) */
  nome: string
  /** de quem é; null = falta informar */
  dono: string | null
  /** centavos por mês antes de imposto e despesa; null = falta informar */
  brutoMes: number | null
  /** centavos por mês que sobram para a família, já sem despesa, mês vazio e imposto; null = falta informar, nunca zero */
  limpoMes: number | null
  /** true = entra na conta de 2029; false = aparece, mas a conta não depende dela */
  certa: boolean
  /** dia do mês em que o dinheiro cai (1 a 31); null = falta informar */
  dia: number | null
  /** meses do ano em que paga (1 a 12); null = todos os meses */
  meses: number[] | null
  /** último mês em que paga (fim do contrato, por exemplo); null = sem fim conhecido */
  ate: Mes | null
  /** true = o imposto é estimado: a tela escreve "conferir com o contador" */
  estimativa: boolean
  /** o que falta informar nesta ficha, em frases curtas */
  falta: string[]
}

/** Ficha que a família informa (academias, energia solar, dinheiro emprestado...). O que falta, a conta descobre. */
export type FichaExtra = Omit<FichaFonte, 'falta'>

export interface FichasDoPlano {
  fichas: FichaFonte[]
  /** soma do que é certo, nunca maior que a renda de 2029 que o plano conta */
  totalCerto: number
  /** soma do que aparece mas ainda não entra na conta */
  totalIncerto: number
  /** quanto a família precisa por mês em 2029 (do motor) */
  gasto: number
  /** quanto falta por mês, sem a folga de segurança (do motor); negativo = sobra */
  falta: number
  /** quanto as fichas certas informadas passam da renda certa do plano; essa diferença ainda não está no plano */
  acimaDoPlano: number
  /** quantas fichas têm alguma coisa faltando */
  faltaInformar: number
}

/** Sugestão a confirmar com o dono: acima desta parte (%) do total certo, o mês depende demais de uma fonte só. */
export const LIMITE_DE_CONCENTRACAO = 40

const FALTA_DONO = 'de quem é'
const FALTA_VALOR = 'quanto entra limpo por mês'
const FALTA_ALUGARIA = 'quanto alugaria por mês'
const diaValido = (dia: number | null): dia is number => dia !== null && Number.isInteger(dia) && dia >= 1 && dia <= 31
const valorValido = (v: number | null): v is number => v !== null && Number.isSafeInteger(v) && v >= 0
const soma = (fichas: FichaFonte[], certa: boolean) =>
  fichas.reduce((total, f) => total + (f.certa === certa && f.limpoMes !== null ? f.limpoMes : 0), 0)

function fichaDasAplicacoes(s: FuturoSaida): FichaFonte {
  return {
    id: 'aplicacoes',
    tipo: 'aplicacoes',
    nome: 'O que o guardado rende',
    // o guardado é de mais de uma pessoa: a ficha é da família, não de um dono só
    dono: 'Família',
    brutoMes: null,
    limpoMes: s.renda_sustentavel,
    certa: true,
    dia: null,
    meses: null,
    ate: null,
    estimativa: true,
    falta: ['em que dia o rendimento cai na conta'],
  }
}

/** Imóvel vira ficha de aluguel. Onde a família mora e o que já foi vendido não rendem: não viram ficha. */
function fichaDoImovel(
  saida: ImovelSaida,
  cadastro: Imovel | undefined,
  diaDoAluguel: Record<string, number>,
): FichaFonte | null {
  if (saida.uso === 'mora' || saida.vendido) return null
  const aluga = saida.uso === 'aluga' || saida.aluguel_liquido_mes > 0
  if (!aluga && saida.uso !== 'parado') return null
  const bruto = cadastro && cadastro.aluguel_bruto > 0 ? cadastro.aluguel_bruto : null
  // alugado sem valor de aluguel é dado que não chegou, não é aluguel de zero
  const limpo = aluga && (bruto !== null || saida.aluguel_liquido_mes > 0) ? saida.aluguel_liquido_mes : null
  const dia = diaDoAluguel[saida.id] ?? null
  const falta: string[] = []
  if (!saida.dono.trim()) falta.push(FALTA_DONO)
  if (limpo === null) falta.push(aluga ? 'quanto é o aluguel por mês' : FALTA_ALUGARIA)
  else if (!diaValido(dia)) falta.push('em que dia o aluguel cai na conta')
  return {
    id: `aluguel:${saida.id}`,
    tipo: 'aluguel',
    nome: `Aluguel de ${saida.apelido}`,
    dono: saida.dono.trim() || null,
    brutoMes: bruto,
    limpoMes: limpo,
    certa: aluga && saida.entra_na_conta,
    dia: diaValido(dia) ? dia : null,
    meses: null,
    ate: saida.contrato_ate,
    // o imposto do aluguel é estimado
    estimativa: true,
    falta,
  }
}

/** Completa a ficha informada: o que veio vazio ou impossível vira "falta informar", nunca zero. */
function fichaDoExtra(extra: FichaExtra): FichaFonte {
  const dono = extra.dono?.trim() || null
  const limpoMes = valorValido(extra.limpoMes) ? extra.limpoMes : null
  const dia = diaValido(extra.dia) ? extra.dia : null
  const falta: string[] = []
  if (dono === null) falta.push(FALTA_DONO)
  if (limpoMes === null) falta.push(FALTA_VALOR)
  if (dia === null) falta.push('em que dia cai na conta')
  return { ...extra, dono, limpoMes, dia, falta }
}

/** Abre a renda de 2029 do motor em fichas. O total continua sendo o do motor: as fichas explicam, não somam por cima.
 *  `diaDoAluguel` vem do caderno do aluguel (dia do vencimento por imóvel); quem chama passa. */
export function fichasDoPlano(
  e: FuturoEntrada,
  s: FuturoSaida,
  extras: FichaExtra[] = [],
  diaDoAluguel: Record<string, number> = {},
): FichasDoPlano {
  const motor = numerosRumo2029(s, e)
  const fichas: FichaFonte[] = [fichaDasAplicacoes(s)]
  for (const imovel of s.imoveis ?? []) {
    const ficha = fichaDoImovel(
      imovel,
      (e.imoveis ?? []).find(i => i.id === imovel.id),
      diaDoAluguel,
    )
    if (ficha) fichas.push(ficha)
  }
  const baseDoMotor = soma(fichas, true)
  const informadas = extras.map(fichaDoExtra)
  fichas.push(...informadas)
  // Contra contar em dobro: a renda certa do plano já pode conter as fichas informadas. Só o que sobra sem ficha
  // vira a ficha "sem origem"; o que passa do plano é avisado, mas não entra no total.
  const rendaCerta = e.parametros.renda_certa_2029
  const informado = soma(informadas, true)
  if (informado < rendaCerta)
    fichas.push({
      id: 'renda-certa-sem-ficha',
      tipo: 'renda_certa',
      nome: 'Renda certa sem ficha',
      dono: null,
      brutoMes: null,
      limpoMes: rendaCerta - informado,
      certa: true,
      dia: null,
      meses: null,
      ate: null,
      estimativa: false,
      falta: ['de onde vem esta renda e de quem é'],
    })
  return {
    fichas,
    totalCerto: baseDoMotor + rendaCerta,
    totalIncerto: soma(fichas, false),
    gasto: motor.gasto_necessario,
    falta: motor.falta_sem_margem,
    acimaDoPlano: Math.max(0, informado - rendaCerta),
    faltaInformar: fichas.filter(f => f.falta.length > 0).length,
  }
}

export interface PesoDaFonte {
  id: string
  nome: string
  limpoMes: number
  /** % do total certo, com 1 casa */
  parte: number
  /** quanto passa a faltar por mês se só esta fonte parar */
  seFalhar: number
}

/** De quem depende o mês: o peso de cada fonte certa e o buraco que ela deixa se parar sozinha.
 *  Soma as fichas que recebe: se as informadas passam da renda certa do plano, o total daqui fica maior que o do plano.
 *  Também não olha o fim do contrato: vale para o mês em que todas as fontes pagam. */
export function deQuemDependeOMes(fichas: FichaFonte[], gasto: number) {
  const certas = fichas.filter((f): f is FichaFonte & { limpoMes: number } => f.certa && f.limpoMes !== null)
  const totalCerto = certas.reduce((total, f) => total + f.limpoMes, 0)
  const fontes: PesoDaFonte[] = certas
    .map(f => ({
      id: f.id,
      nome: f.nome,
      limpoMes: f.limpoMes,
      parte: totalCerto > 0 ? Math.round((f.limpoMes / totalCerto) * 1000) / 10 : 0,
      seFalhar: Math.max(0, gasto - (totalCerto - f.limpoMes)),
    }))
    .sort((a, b) => b.limpoMes - a.limpoMes)
  const maior = fontes[0] ?? null
  return { fontes, totalCerto, maior, concentrada: maior !== null && maior.parte > LIMITE_DE_CONCENTRACAO }
}

/** Renda limpa = (bruto − despesa) × (1 − alíquota), nunca abaixo de zero. A alíquota vem sempre de quem chama:
 *  imposto é estimativa a conferir com o contador, e nenhum percentual fica escondido aqui. */
export function rendaLimpa(
  brutoMes: number,
  { despesaMes = 0, aliquota }: { despesaMes?: number; aliquota: string | number },
): { limpo: number; imposto: number; estimativa: true } {
  if (!Number.isSafeInteger(brutoMes) || !Number.isSafeInteger(despesaMes) || brutoMes < 0 || despesaMes < 0)
    throw new Error('Valores precisam ser centavos inteiros, sem sinal de menos.')
  const texto = String(aliquota).trim()
  if (!/^\d+(\.\d+)?$/.test(texto)) throw new Error(`Alíquota inválida: ${texto}`)
  const taxa = new Dec(texto)
  if (taxa.gt(1)) throw new Error(`Alíquota inválida: ${texto}`)
  const base = Math.max(0, brutoMes - despesaMes)
  const limpo = new Dec(base).times(new Dec(1).minus(taxa)).toDecimalPlaces(0, Dec.ROUND_HALF_UP).toNumber()
  // o imposto é o resto: limpo + imposto fecha com a base, sem centavo perdido
  return { limpo, imposto: base - limpo, estimativa: true }
}

/** Uma frase curta para a pessoa. Valor que não chegou vira "falta informar", nunca R$ 0. */
export function fraseDaFicha(f: FichaFonte): string {
  if (f.limpoMes === null) {
    const quanto = f.falta.find(x => x.startsWith('quanto')) ?? 'quanto entra por mês'
    return `${f.nome}: falta informar ${quanto}.`
  }
  const dia = f.dia === null ? 'falta informar o dia em que cai' : `cai no dia ${f.dia}`
  const certeza = !f.certa ? ', ainda não é certo' : f.ate ? `, certo até ${mesCurto(f.ate)}` : ''
  return `${f.nome}: ${reais(f.limpoMes / 100)} limpos por mês, ${dia}${certeza}.`
}
