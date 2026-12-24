import { describe, expect, it } from 'vitest'
import { faixaDe2029, fraseDoQueFalta, oQueFaltaInformar, type Faixa } from './faltaInformar'
import { futuro } from './futuro'
import { entradaDoBanco, type FuturoBanco } from './futuroReceitas'
import { NBSP } from './formato'
import { numerosRumo2029 } from './rumo2029'

// Família inventada. Dinheiro em centavos.
type Aplicacao = FuturoBanco['aplicacoes'][number]
const aplicacao = (a: Partial<Aplicacao> & { id: string }): Aplicacao => ({
  titular_membro: 'm1',
  titular_nome: 'Ana',
  titulares: [{ membro_id: 'm1', nome: 'Ana' }],
  banco: 'Banco Azul',
  tipo: 'cdb',
  saldo_centavos: 0,
  pct_cdi: '100',
  isenta: false,
  aplicada_em: '2026-01-10',
  resgate_previsto: null,
  ...a,
})
const banco = (j: Partial<FuturoBanco> = {}): FuturoBanco => ({
  hoje: '2026-12-23',
  mes_base: '2026-12',
  aplicacoes: [],
  cdi_hoje: { pct_ano: '14.90' },
  saldo_caixa: 5_000_000,
  recebimentos: [],
  limites_mes: [{ envelope_id: 'e1', limite_centavos: 1_000_000 }],
  config: null,
  parcelas_futuras: [],
  desejos: [],
  parametros: {
    gasto_2029_hoje: 2_000_000,
    renda_certa_2029: 0,
    margem: '0.10',
    taxa_real_trabalho: '0.04',
    aliq_proj: '0.225',
    aliq_renda: '0.15',
    taxa_bruta_ano: {},
    ipca_ano: {},
    piso_meses: 6,
    mes_reajuste: 1,
    travado_focus: false,
  },
  focus: [2026, 2027, 2028].map(ano => ({
    ano,
    selic_fim: '0.12',
    ipca: '0.04',
    divulgado_em: '2026-12-18',
    fonte: 'inventado',
  })),
  ...j,
})

const completa = aplicacao({ id: 'a1', saldo_centavos: 300_000_000, resgate_previsto: '2028-06-30' })
const semTaxa = aplicacao({ id: 'a2', saldo_centavos: 20_000_000, pct_cdi: '', resgate_previsto: '2028-12-15' })
const taxaZero = aplicacao({
  id: 'a3',
  banco: 'Banco Verde',
  titular_nome: null,
  saldo_centavos: 18_000_000,
  pct_cdi: 0,
  resgate_previsto: '2028-03-10',
})
const poupanca = aplicacao({ id: 'p1', tipo: 'poupanca', saldo_centavos: 1_000_000, pct_cdi: '' })
const dinheiro = (texto: string) => texto.replaceAll('R$ ', `R$${NBSP}`)

describe('o que falta informar', () => {
  it('nada faltando: lista vazia, sem faixa e sem frase', () => {
    const j = banco({ aplicacoes: [completa] })
    const f = oQueFaltaInformar(j)
    expect(f).toEqual({ aplicacoes: [], semSaldoDeConta: false, total: 0 })
    expect(faixaDe2029(j)).toBeNull()
    expect(fraseDoQueFalta(f, null)).toBeNull()
  })

  it('aplicação sem taxa entra na lista com o saldo dela, e a que tem taxa fica de fora', () => {
    const f = oQueFaltaInformar(banco({ aplicacoes: [completa, semTaxa] }))
    expect(f.aplicacoes).toEqual([
      { id: 'a2', banco: 'Banco Azul', titular: 'Ana', saldo: 20_000_000, motivo: 'sem taxa' },
    ])
    expect(f.total).toBe(20_000_000)
  })

  it('taxa vazia, nula ou ilegível é "sem taxa"; zero digitado (número ou texto) é "taxa zero"', () => {
    const motivoDe = (pct_cdi: unknown) =>
      oQueFaltaInformar(banco({ aplicacoes: [aplicacao({ id: 'x', pct_cdi: pct_cdi as string })] })).aplicacoes[0]
        ?.motivo
    expect(motivoDe('')).toBe('sem taxa')
    expect(motivoDe('  ')).toBe('sem taxa')
    expect(motivoDe(null)).toBe('sem taxa')
    expect(motivoDe('cem')).toBe('sem taxa')
    expect(motivoDe(0)).toBe('taxa zero')
    expect(motivoDe('0')).toBe('taxa zero')
    expect(motivoDe('0.00')).toBe('taxa zero')
    expect(motivoDe('0.5')).toBeUndefined()
    expect(motivoDe(110)).toBeUndefined()
  })

  it('soma os saldos das aplicações afetadas, centavo a centavo', () => {
    const quebrada = aplicacao({ id: 'a4', saldo_centavos: 1_234_567, pct_cdi: '' })
    const f = oQueFaltaInformar(banco({ aplicacoes: [completa, semTaxa, taxaZero, quebrada] }))
    expect(f.aplicacoes.map(a => [a.id, a.motivo])).toEqual([
      ['a2', 'sem taxa'],
      ['a3', 'taxa zero'],
      ['a4', 'sem taxa'],
    ])
    expect(f.aplicacoes[1]).toEqual({
      id: 'a3',
      banco: 'Banco Verde',
      titular: null,
      saldo: 18_000_000,
      motivo: 'taxa zero',
    })
    expect(f.total).toBe(39_234_567)
  })

  it('sem a taxa do dia: todas entram, e quem já estava sem taxa mantém o próprio motivo', () => {
    const f = oQueFaltaInformar(
      banco({ aplicacoes: [completa, semTaxa, taxaZero, poupanca], cdi_hoje: { pct_ano: null } }),
    )
    expect(f.aplicacoes.map(a => [a.id, a.motivo])).toEqual([
      ['a1', 'sem a taxa do dia'],
      ['a2', 'sem taxa'],
      ['a3', 'taxa zero'],
    ])
    expect(f.total).toBe(338_000_000)
  })

  it('poupança fica de fora, mesmo sem taxa e sem a taxa do dia', () => {
    expect(oQueFaltaInformar(banco({ aplicacoes: [poupanca] })).aplicacoes).toEqual([])
    expect(oQueFaltaInformar(banco({ aplicacoes: [poupanca], cdi_hoje: { pct_ano: null } })).aplicacoes).toEqual([])
  })

  it('sem saldo de conta: avisa, e saldo zero informado não é a mesma coisa', () => {
    expect(oQueFaltaInformar(banco({ saldo_caixa: null })).semSaldoDeConta).toBe(true)
    expect(oQueFaltaInformar(banco({ saldo_caixa: undefined })).semSaldoDeConta).toBe(true)
    expect(oQueFaltaInformar(banco({ saldo_caixa: 0 })).semSaldoDeConta).toBe(false)
    // só o saldo da conta faltando não gera faixa: não há valor para simular
    expect(faixaDe2029(banco({ aplicacoes: [completa], saldo_caixa: null }))).toBeNull()
  })

  it('lista vazia de aplicações não quebra', () => {
    expect(oQueFaltaInformar(banco())).toEqual({ aplicacoes: [], semSaldoDeConta: false, total: 0 })
    expect(faixaDe2029(banco())).toBeNull()
  })
})

describe('2029 em faixa', () => {
  const j = banco({ aplicacoes: [completa, semTaxa, taxaZero, poupanca] })

  it('o piso é a conta que está no ar hoje, e o teto nunca fica abaixo dele', () => {
    const faixa = faixaDe2029(j)!
    const entrada = entradaDoBanco(j).entrada!
    const hoje = numerosRumo2029(futuro(entrada), entrada)
    expect(faixa.piso).toEqual({ renda: hoje.renda, falta: hoje.falta_com_margem })
    expect(faixa.teto.renda).toBeGreaterThan(faixa.piso.renda)
    expect(faixa.teto.falta).toBeLessThan(faixa.piso.falta)
    expect(faixa.diferenca).toBe(faixa.teto.renda - faixa.piso.renda)
  })

  it('os números da faixa, centavo a centavo (trava da conta)', () => {
    expect(faixaDe2029(j)).toEqual(FAIXA_ESPERADA)
  })

  it('quem informa a taxa de uma das duas encolhe a faixa; informando as duas, ela some', () => {
    const cheia = faixaDe2029(j)!
    const umaInformada = faixaDe2029(banco({ aplicacoes: [completa, { ...semTaxa, pct_cdi: '100' }, taxaZero] }))!
    expect(umaInformada.diferenca).toBeGreaterThan(0)
    expect(umaInformada.diferenca).toBeLessThan(cheia.diferenca)
    const todas = banco({ aplicacoes: [completa, { ...semTaxa, pct_cdi: '100' }, { ...taxaZero, pct_cdi: '95' }] })
    expect(faixaDe2029(todas)).toBeNull()
  })

  it('aplicação sem data de resgate já rende como o resto no motor: a faixa existe, mas não abre', () => {
    const semData = { ...semTaxa, resgate_previsto: null }
    const faixa = faixaDe2029(banco({ aplicacoes: [completa, semData] }))!
    expect(faixa.diferenca).toBe(0)
    expect(faixa.teto).toEqual(faixa.piso)
  })

  it('sem a taxa do dia: todas rendem como o resto no teto', () => {
    const faixa = faixaDe2029(banco({ aplicacoes: [completa, semTaxa], cdi_hoje: { pct_ano: null } }))!
    expect(faixa.teto.renda).toBeGreaterThan(faixa.piso.renda)
  })

  it('taxa ilegível não derruba a faixa: entra no piso como entra a taxa vazia', () => {
    const ilegivel = faixaDe2029(banco({ aplicacoes: [completa, { ...semTaxa, pct_cdi: 'cem' }, taxaZero, poupanca] }))
    expect(ilegivel).toEqual(FAIXA_ESPERADA)
  })

  it('sem a Selic e o IPCA a conta de 2029 nem sai: sem faixa', () => {
    expect(faixaDe2029(banco({ aplicacoes: [semTaxa], focus: [] }))).toBeNull()
  })

  it('a entrada não é alterada', () => {
    const antes = structuredClone(j)
    Object.freeze(j.aplicacoes)
    j.aplicacoes.forEach(a => Object.freeze(a))
    faixaDe2029(j)
    oQueFaltaInformar(j)
    expect(j).toEqual(antes)
  })
})

describe('a frase para a família', () => {
  const faixa: Faixa = {
    piso: { renda: 1_590_000, falta: 410_000 },
    teto: { renda: 1_810_000, falta: 190_000 },
    diferenca: 220_000,
  }
  const duas = oQueFaltaInformar(banco({ aplicacoes: [semTaxa, { ...taxaZero, saldo_centavos: 18_000_000 }] }))

  it('diz quantas aplicações, quanto dinheiro e a faixa de 2029', () => {
    expect(fraseDoQueFalta(duas, faixa)).toBe(
      dinheiro(
        'Falta informar quanto rendem 2 aplicações (R$ 380.000). ' +
          'Enquanto isso, 2029 fica entre faltar R$ 4.100 e faltar R$ 1.900 por mês.',
      ),
    )
  })

  it('uma aplicação só fica no singular, e sobra não vira falta', () => {
    const uma = oQueFaltaInformar(banco({ aplicacoes: [semTaxa] }))
    const comSobra: Faixa = { ...faixa, teto: { renda: 2_090_000, falta: -90_000 } }
    expect(fraseDoQueFalta(uma, comSobra)).toBe(
      dinheiro(
        'Falta informar quanto rende 1 aplicação (R$ 200.000). ' +
          'Enquanto isso, 2029 fica entre faltar R$ 4.100 e sobrar R$ 900 por mês.',
      ),
    )
  })

  it('faixa fechada: diz que não muda a conta; sem faixa: só o que falta', () => {
    const fechada: Faixa = { piso: faixa.piso, teto: faixa.piso, diferenca: 0 }
    expect(fraseDoQueFalta(duas, fechada)).toBe(
      dinheiro('Falta informar quanto rendem 2 aplicações (R$ 380.000). Por enquanto isso não muda a conta de 2029.'),
    )
    expect(fraseDoQueFalta(duas, null)).toBe(dinheiro('Falta informar quanto rendem 2 aplicações (R$ 380.000).'))
  })

  it('só a taxa do dia faltando: a família não tem o que digitar', () => {
    const f = oQueFaltaInformar(banco({ aplicacoes: [completa], cdi_hoje: { pct_ano: null } }))
    expect(fraseDoQueFalta(f, null)).toBe(
      dinheiro('A taxa de hoje ainda não chegou: não dá para saber quanto rende 1 aplicação (R$ 3.000.000).'),
    )
  })

  it('sem saldo de conta: avisa sozinho ou junto com as aplicações', () => {
    expect(fraseDoQueFalta(oQueFaltaInformar(banco({ saldo_caixa: null })), null)).toBe(
      'Falta informar o dinheiro parado na conta: a conta de 2029 está sem ele.',
    )
    const f = oQueFaltaInformar(banco({ aplicacoes: [semTaxa], saldo_caixa: null }))
    expect(fraseDoQueFalta(f, null)).toBe(
      dinheiro(
        'Falta informar quanto rende 1 aplicação (R$ 200.000). Também falta informar o dinheiro parado na conta.',
      ),
    )
  })

  it('nunca escreve que a aplicação rende zero por cento', () => {
    const j = banco({ aplicacoes: [completa, semTaxa, taxaZero], saldo_caixa: null })
    expect(fraseDoQueFalta(oQueFaltaInformar(j), faixaDe2029(j))).not.toMatch(/0\s?%/)
  })
})

// Números travados da família inventada acima (centavos por mês). Mudou o motor ou a troca de formato? Este teste avisa.
const FAIXA_ESPERADA: Faixa = {
  piso: { renda: 1_233_336, falta: 1_146_184 },
  teto: { renda: 1_252_384, falta: 1_127_136 },
  diferenca: 19_048,
}
