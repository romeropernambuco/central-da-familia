// Mês de ensaio (pedido do dono, 24/12/2026): a família escolhe um mês para viver com o salário de 2029; o app acompanha
// e no fim diz se passou ou quanto faltou. O salário de 2029 sai do motor em reais de 2029: aqui ele é trazido ao valor
// do mês do ensaio. É só um teste: não muda limite nem move dinheiro. Tudo em centavos.
import { fatorInflacao, type Mes, type Taxa } from './futuro'
import { fimDoMes } from './formato'

export interface Ensaio {
  id: string
  /** 'AAAA-MM' */
  mes: string
  /** o salário combinado no dia em que marcou (centavos, a preços do mês do ensaio) */
  salario: number
  /** 'AAAA-MM-DD' */
  criado_em: string
}

/** O salário de 2029 a preços do mês do ensaio. null = não dá para dizer (renda zerada ou falta o IPCA de algum ano). */
export function salarioDoEnsaio(renda2029: number, mes: Mes, virada: Mes, ipca: Record<number, Taxa>): number | null {
  if (!(renda2029 > 0)) return null
  try {
    const v = Math.round(renda2029 / Number(fatorInflacao(mes, virada, ipca)))
    return v > 0 ? v : null
  } catch {
    return null
  }
}

/** O ensaio que vale é o último marcado. Dado estranho é ignorado (a tela volta ao convite). */
export function lerEnsaio(cru: unknown): Ensaio | null {
  if (!Array.isArray(cru)) return null
  const bons = (cru as Record<string, unknown>[]).filter(
    x =>
      x &&
      typeof x === 'object' &&
      typeof x.id === 'string' &&
      typeof x.mes === 'string' &&
      /^\d{4}-(0[1-9]|1[0-2])$/.test(x.mes) &&
      Number.isInteger(x.salario) &&
      (x.salario as number) > 0 &&
      typeof x.criado_em === 'string',
  ) as unknown as Ensaio[]
  return bons.length ? bons[bons.length - 1] : null
}

export type SituacaoDoEnsaio =
  | { estado: 'sem_ensaio' }
  | { estado: 'marcado'; mes: string; salario: number; faltamDias: number }
  | { estado: 'sem_leitura'; mes: string; salario: number }
  | {
      estado: 'andamento'
      mes: string
      salario: number
      gasto: number
      gastoPct: number
      /** quanto resta do salário; negativo = já passou */
      resta: number
      restaPct: number
      /** dias que faltam no mês, contando hoje */
      diasRestantes: number
      /** quanto dá para gastar por dia até o fim (arredondado para baixo) */
      porDia: number
      /** se continuar assim, o mês fecha em...; null nos 2 primeiros dias ou sem gasto */
      fecha: number | null
      fechaPct: number | null
      semLancamentos: boolean
    }
  | {
      estado: 'encerrado'
      mes: string
      salario: number
      gasto: number
      passou: boolean
      /** sobra (se passou) ou falta, sempre positivo */
      diferenca: number
      pct: number
      /** poucos dias com gasto anotado: pode faltar coisa */
      poucosDados: boolean
    }
  | { estado: 'encerrado_sem_dados'; mes: string; salario: number }

export const POUCOS_DIAS = 5
const pct1 = (parte: number, todo: number) => Math.round((parte / todo) * 1000) / 10
const dias = (de: string, ate: string) => Math.round((Date.parse(ate) - Date.parse(de)) / 86_400_000)

export function situacaoDoEnsaio(x: {
  ensaio: Ensaio | null
  hoje: string
  /** o que saiu no mês do ensaio, em centavos; null = a leitura não veio */
  gasto: number | null
  /** em quantos dias do mês há gasto anotado */
  diasComGasto: number
}): SituacaoDoEnsaio {
  const e = x.ensaio
  if (!e) return { estado: 'sem_ensaio' }
  const base = { mes: e.mes, salario: e.salario }
  const mesHoje = x.hoje.slice(0, 7)
  if (mesHoje < e.mes) return { estado: 'marcado', ...base, faltamDias: dias(x.hoje, `${e.mes}-01`) }
  if (x.gasto === null) return { estado: 'sem_leitura', ...base }
  const gasto = Math.round(x.gasto)
  if (mesHoje === e.mes) {
    const dia = Number(x.hoje.slice(8, 10))
    const total = Number(fimDoMes(x.hoje).slice(8, 10))
    const diasRestantes = total - dia + 1
    const resta = e.salario - gasto
    const fecha = dia >= 3 && gasto > 0 ? Math.round((gasto / dia) * total) : null
    return {
      estado: 'andamento',
      ...base,
      gasto,
      gastoPct: pct1(gasto, e.salario),
      resta,
      restaPct: pct1(resta, e.salario),
      diasRestantes,
      porDia: Math.max(0, Math.floor(resta / diasRestantes)),
      fecha,
      fechaPct: fecha === null ? null : pct1(fecha, e.salario),
      semLancamentos: gasto === 0,
    }
  }
  if (gasto === 0 && x.diasComGasto === 0) return { estado: 'encerrado_sem_dados', ...base }
  const diferenca = e.salario - gasto
  return {
    estado: 'encerrado',
    ...base,
    gasto,
    passou: diferenca >= 0,
    diferenca: Math.abs(diferenca),
    pct: pct1(Math.abs(diferenca), e.salario),
    poucosDados: x.diasComGasto < POUCOS_DIAS,
  }
}
