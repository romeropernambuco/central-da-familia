import { describe, expect, it } from 'vitest'
import { futuro, type FuturoEntrada, type Imovel } from './futuro'
import { numerosRumo2029 } from './rumo2029'
import {
  aplicarChoque,
  medir2029,
  problemasPequenos,
  quantoCabe,
  SEM_CHOQUE,
  testarResistencia,
  type Choque,
} from './resistencia2029'

const imovel = (id: string, aluguel_bruto: number, extra: Partial<Imovel> = {}): Imovel => ({
  id,
  dono: 'Teste',
  apelido: `Imóvel ${id}`,
  valor: 80_000_000,
  uso: 'aluga',
  aluguel_bruto,
  custos_mes: 100_000,
  vacancia: '0',
  tem_contrato: true,
  contrato_ate: '2030-12',
  venda_valor: null,
  venda_mes: null,
  venda_contrato: false,
  ...extra,
})
function familia(gasto = 1_700_000, extra: Partial<FuturoEntrada> = {}): FuturoEntrada {
  return {
    hoje: '2026-12-23',
    saldo_caixa: 360_000_000,
    aplicacoes: [],
    recebimentos: [],
    compromissos: [],
    dividas: [],
    desvios: [],
    desejos: [],
    imoveis: [imovel('A', 1_000_000), imovel('B', 650_000)],
    parametros: {
      mes_base: '2026-12',
      virada: '2029-01',
      gasto_2029_hoje: gasto,
      renda_certa_2029: 0,
      margem: '0.10',
      taxa_real_trabalho: '0.04',
      taxa_bruta_ano: { 2026: '0.12', 2027: '0.11', 2028: '0.10' },
      ipca_ano: { 2026: '0.04', 2027: '0.04', 2028: '0.04' },
      aliq_proj: '0.225',
      aliq_renda: '0.15',
      aliq_aluguel: '0.275',
      piso_meses: 6,
      teto_mes: 1_000_000,
      mes_reajuste: 1,
    },
    ...extra,
  }
}
const oficial = (e: FuturoEntrada) => numerosRumo2029(futuro(e), e)

describe('teste de resistência de 2029', () => {
  it('sem problema nenhum, é a mesma conta do cartão Rumo a 2029', () => {
    const e = familia()
    expect(aplicarChoque(e, SEM_CHOQUE)).toEqual(e)
    const m = medir2029(e)
    expect(m.gasto).toBe(oficial(e).gasto_necessario)
    expect(m.falta).toBe(oficial(e).falta_sem_margem)
  })

  it('gastar exatamente o que cabe zera a falta com margem', () => {
    // sem inflação até a virada, o gasto de hoje é o gasto de 2029
    const no = (gasto: number) => {
      const x = familia(gasto)
      x.parametros.ipca_ano = { 2026: '0', 2027: '0', 2028: '0' }
      return x
    }
    const cabe = quantoCabe(futuro(no(1)), no(1))
    expect(cabe).toBeGreaterThan(0)
    expect(Math.abs(oficial(no(cabe)).falta_com_margem!)).toBeLessThanOrEqual(5)
    expect(oficial(no(cabe + 10_000)).falta_com_margem!).toBeGreaterThan(0)
  })

  it('cada problema piora 2029, e o dobro do problema piora mais', () => {
    const e = familia()
    const base = medir2029(e).falta
    const casos: ((k: number) => Choque)[] = [
      k => ({ ...SEM_CHOQUE, juros: -k }),
      k => ({ ...SEM_CHOQUE, inflacao: k }),
      k => ({ ...SEM_CHOQUE, gasto: 5 * k }),
      k => ({ ...SEM_CHOQUE, vazio: 3 * k }),
    ]
    for (const caso of casos) {
      const um = medir2029(e, caso(1)).falta
      expect(um).toBeGreaterThan(base)
      expect(medir2029(e, caso(2)).falta).toBeGreaterThan(um)
    }
  })

  it('imóvel vazio continua pagando os custos: perde mais que o aluguel dos meses vazios', () => {
    const e = familia()
    const s = futuro(e)
    const vazio = futuro(aplicarChoque(e, { ...SEM_CHOQUE, vazio: { A: 3 } }))
    const liquido = s.imoveis!.find(i => i.id === 'A')!.aluguel_liquido_mes
    expect(s.aluguel_liquido_2029! - vazio.aluguel_liquido_2029!).toBeGreaterThan(liquido / 4)
  })

  it('só testa o imóvel que conta para 2029', () => {
    const e = familia(1_700_000, {
      imoveis: [imovel('A', 1_000_000), imovel('sem', 900_000, { tem_contrato: false, contrato_ate: null })],
    })
    expect(problemasPequenos(e).map(p => p.id)).toEqual(['juros', 'inflacao', 'imovel:A', 'gasto'])
    expect(problemasPequenos(familia(1, { imoveis: undefined })).map(p => p.id)).toEqual(['juros', 'inflacao', 'gasto'])
  })

  it('não muda os dados da família', () => {
    const e = familia()
    const antes = JSON.stringify(e)
    testarResistencia(e)
    aplicarChoque(e, { juros: -2, inflacao: 2, gasto: 10, vazio: 6 })
    expect(JSON.stringify(e)).toBe(antes)
  })

  it('acha a dupla que derruba quando nenhum problema derruba sozinho', () => {
    const r = testarResistencia(familia(1_700_000))
    expect(r.situacao).toBe('dupla')
    expect(r.quedas).toHaveLength(1)
    expect(r.quedas[0].problemas.map(p => p.id)).toEqual(['juros', 'inflacao'])
    expect(r.quedas[0].falta).toBeGreaterThan(0)
  })

  it('distingue as outras situações', () => {
    expect(testarResistencia(familia(1_400_000)).situacao).toBe('aguenta')
    const sozinho = testarResistencia(familia(2_150_000))
    expect(sozinho.situacao).toBe('sozinho')
    expect(sozinho.quedas.every(q => q.problemas.length === 1 && q.falta > 0)).toBe(true)
    const naoFecha = testarResistencia(familia(4_000_000))
    expect(naoFecha.situacao).toBe('nao fecha')
    expect(naoFecha.quedas).toHaveLength(1)
    expect(testarResistencia(familia(0))).toMatchObject({ situacao: 'sem gasto', quedas: [] })
  })

  it('o patrimônio encolhe quando falta e cresce quando sobra, sem ficar abaixo de zero', () => {
    const sobra = medir2029(familia(1_400_000)).patrimonio
    expect(sobra).toHaveLength(17)
    expect(sobra[16]).toBeGreaterThan(sobra[0])
    const falta = medir2029(familia(9_000_000)).patrimonio
    expect(falta[1]).toBeLessThan(falta[0])
    expect(falta[16]).toBe(0)
  })

  it('juros abaixo da inflação e taxas que faltam não travam a conta', () => {
    expect(medir2029(familia(), { ...SEM_CHOQUE, juros: -9 }).falta).toBeGreaterThan(0)
    const semTaxas = familia(1_700_000, { hoje: '2028-12-10' })
    semTaxas.parametros.mes_base = '2028-12'
    semTaxas.parametros.taxa_bruta_ano = {}
    semTaxas.parametros.ipca_ano = {}
    expect(medir2029(semTaxas, { ...SEM_CHOQUE, juros: -1 }).falta).toBeGreaterThan(medir2029(semTaxas).falta)
  })

  it('depois da virada, testa a vida de renda do mês atual', () => {
    const e = familia(1_700_000, { hoje: '2029-05-10' })
    e.parametros.taxa_bruta_ano[2029] = '0.10'
    e.parametros.ipca_ano[2029] = '0.04'
    const base = medir2029(e)
    expect(base.falta).toBe(oficial(e).falta_sem_margem)
    expect(base.desde).toBe('2029-05')
    expect(medir2029(familia()).desde).toBe('2029-01')
    expect(medir2029(e, { ...SEM_CHOQUE, juros: -1 }).falta).toBeGreaterThan(base.falta)
  })
})
