import { describe, expect, it } from 'vitest'
import { gastoNaVirada } from './futuro'
import { lerEnsaio, salarioDoEnsaio, situacaoDoEnsaio, type Ensaio } from './ensaio2029'

// Família inventada: o salário do ensaio é R$ 10.000, em março de 2027.
const IPCA = { 2026: '0.04', 2027: '0.04', 2028: '0.04' }
const ensaio: Ensaio = { id: '2027-03', mes: '2027-03', salario: 1_000_000, criado_em: '2027-02-20' }
const sit = (hoje: string, gasto: number | null, diasComGasto = 20) =>
  situacaoDoEnsaio({ ensaio, hoje, gasto, diasComGasto })

describe('salário de 2029 trazido ao valor do mês do ensaio', () => {
  it('fica menor que o de 2029 e, levado de volta pela inflação, dá o mesmo número', () => {
    const s = salarioDoEnsaio(1_100_000, '2027-03', '2029-01', IPCA)!
    expect(s).toBeLessThan(1_100_000)
    expect(Math.abs(gastoNaVirada(s, '2027-03', '2029-01', IPCA) - 1_100_000)).toBeLessThanOrEqual(1)
  })

  it('na virada ou depois, não corrige', () => {
    expect(salarioDoEnsaio(1_100_000, '2029-01', '2029-01', IPCA)).toBe(1_100_000)
    expect(salarioDoEnsaio(1_100_000, '2029-06', '2029-01', IPCA)).toBe(1_100_000)
  })

  it('sem renda ou sem o IPCA de um ano: não dá para dizer', () => {
    expect(salarioDoEnsaio(0, '2027-03', '2029-01', IPCA)).toBeNull()
    expect(salarioDoEnsaio(-5, '2027-03', '2029-01', IPCA)).toBeNull()
    expect(salarioDoEnsaio(1_100_000, '2027-03', '2029-01', { 2027: '0.04' })).toBeNull()
  })
})

describe('situação do mês de ensaio', () => {
  it('sem ensaio marcado', () => {
    expect(situacaoDoEnsaio({ ensaio: null, hoje: '2027-02-20', gasto: 0, diasComGasto: 0 })).toEqual({
      estado: 'sem_ensaio',
    })
  })

  it('marcado para mês futuro: faltam 9 dias', () => {
    expect(sit('2027-02-20', null)).toEqual({ estado: 'marcado', mes: '2027-03', salario: 1_000_000, faltamDias: 9 })
  })

  it('mês pela metade: gastou 4.000 (40%), restam 6.000 (60%), 17 dias, 352,94 por dia, fecha em 8.266,67 (82,7%)', () => {
    expect(sit('2027-03-15', 400_000)).toEqual({
      estado: 'andamento',
      mes: '2027-03',
      salario: 1_000_000,
      gasto: 400_000,
      gastoPct: 40,
      resta: 600_000,
      restaPct: 60,
      diasRestantes: 17,
      porDia: 35_294,
      fecha: 826_667,
      fechaPct: 82.7,
      semLancamentos: false,
    })
  })

  it('já passou do salário no meio do mês: resta negativo e nada por dia', () => {
    const s = sit('2027-03-20', 1_050_000)
    expect(s).toMatchObject({ estado: 'andamento', resta: -50_000, restaPct: -5, porDia: 0 })
  })

  it('nos 2 primeiros dias não projeta o fechamento', () => {
    expect(sit('2027-03-02', 50_000)).toMatchObject({ estado: 'andamento', fecha: null, fechaPct: null })
  })

  it('no meio do mês sem gasto anotado: avisa, sem projetar', () => {
    expect(sit('2027-03-10', 0, 0)).toMatchObject({ estado: 'andamento', semLancamentos: true, fecha: null })
  })

  it('virada do mês: dia 31 ainda está em andamento, dia 1 já encerrou', () => {
    expect(sit('2027-03-31', 900_000)).toMatchObject({ estado: 'andamento', diasRestantes: 1 })
    expect(sit('2027-04-01', 900_000)).toMatchObject({ estado: 'encerrado' })
  })

  it('encerrado: passou e sobraram 800 (8%)', () => {
    expect(sit('2027-04-01', 920_000)).toEqual({
      estado: 'encerrado',
      mes: '2027-03',
      salario: 1_000_000,
      gasto: 920_000,
      passou: true,
      diferenca: 80_000,
      pct: 8,
      poucosDados: false,
    })
  })

  it('encerrado: não passou e faltaram 1.500 (15%)', () => {
    expect(sit('2027-04-01', 1_150_000)).toMatchObject({ passou: false, diferenca: 150_000, pct: 15 })
  })

  it('encerrado no valor exato: passou, com sobra zero', () => {
    expect(sit('2027-05-10', 1_000_000)).toMatchObject({ passou: true, diferenca: 0, pct: 0 })
  })

  it('encerrado sem nenhum gasto anotado nunca diz "passou"', () => {
    expect(sit('2027-04-01', 0, 0)).toEqual({ estado: 'encerrado_sem_dados', mes: '2027-03', salario: 1_000_000 })
  })

  it('encerrado com poucos dias anotados: dá o resultado e avisa', () => {
    expect(sit('2027-04-01', 300_000, 4)).toMatchObject({ estado: 'encerrado', passou: true, poucosDados: true })
  })

  it('a leitura dos gastos não veio: nunca mostra zero nem resultado', () => {
    expect(sit('2027-03-15', null)).toEqual({ estado: 'sem_leitura', mes: '2027-03', salario: 1_000_000 })
    expect(sit('2027-04-02', null)).toEqual({ estado: 'sem_leitura', mes: '2027-03', salario: 1_000_000 })
  })
})

describe('leitura do ensaio guardado', () => {
  it('vale o último marcado', () => {
    expect(lerEnsaio([{ ...ensaio, id: 'a', mes: '2027-01' }, ensaio])).toEqual(ensaio)
  })

  it('nada guardado ou dado estranho: volta ao convite', () => {
    expect(lerEnsaio(null)).toBeNull()
    expect(lerEnsaio('lixo')).toBeNull()
    expect(lerEnsaio([])).toBeNull()
    expect(lerEnsaio([{ ...ensaio, mes: '2027-13' }])).toBeNull()
    expect(lerEnsaio([{ ...ensaio, salario: 0 }])).toBeNull()
    expect(lerEnsaio([{ ...ensaio, salario: 10.5 }])).toBeNull()
    expect(lerEnsaio([null])).toBeNull()
  })
})
