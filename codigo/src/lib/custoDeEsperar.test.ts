import { describe, expect, it } from 'vitest'
import { custoDeEsperar, filaDeEspera, fraseDaEspera, MAXIMO_DE_MESES, type Espera } from './custoDeEsperar'
import { type FuturoEntrada, type Imovel } from './futuro'
import { montarMesa, type Decisao } from './mesaDecisoes'

// Família inventada, em centavos. Hoje é dez/2026 e a virada é jan/2029.
const imovel = (id: string, extra: Partial<Imovel> = {}): Imovel => ({
  id,
  dono: 'Teste',
  apelido: `Imóvel ${id}`,
  valor: 50_000_000,
  uso: 'parado',
  aluguel_bruto: 0,
  custos_mes: 50_000,
  vacancia: '0',
  tem_contrato: false,
  contrato_ate: null,
  venda_valor: null,
  venda_mes: null,
  venda_contrato: false,
  ...extra,
})
function familia(extra: Partial<FuturoEntrada> = {}): FuturoEntrada {
  return {
    hoje: '2026-12-23',
    saldo_caixa: 360_000_000,
    aplicacoes: [],
    recebimentos: [],
    compromissos: [],
    dividas: [],
    desvios: [],
    desejos: [],
    imoveis: [imovel('A'), imovel('B')],
    parametros: {
      mes_base: '2026-12',
      virada: '2029-01',
      gasto_2029_hoje: 1_700_000,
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
const alugarA: Decisao = { id: 'alugar', tipo: 'alugar', imovel: 'A', aluguel: 300_000, mes: '2027-01' }
const venderB: Decisao = { id: 'vender', tipo: 'vender', imovel: 'B', valor: 50_000_000, mes: '2027-01' }
const entrada: Decisao = { id: 'entrada', tipo: 'entrada', valor: 10_000_000, mes: '2027-01' }
const guardar: Decisao = { id: 'guardar', tipo: 'guardar', valor: 100_000 }
// Cada mês olhado é uma rodada inteira da Mesa. Com a máquina ocupada o prazo padrão não basta, e teste que
// falha de vez em quando é defeito: por isso o prazo maior em todos.
const DEMORADO = 120_000
const melhoras = (e: Espera) => e.meses.map(m => m.melhora2029)
// Cada mês olhado é uma rodada inteira da Mesa: a espera longa da entrada é calculada uma vez e reaproveitada.
let guardada: Espera | null = null
const esperaDaEntrada = () => (guardada ??= custoDeEsperar(familia(), entrada)!)
// Perto da virada sobram poucos meses para olhar, e o teste fica leve.
const perto = (d: Decisao): Decisao => ('mes' in d ? { ...d, mes: '2028-10' } : d)
const esperaSemImovel = () => custoDeEsperar(familia(), perto({ ...alugarA, imovel: 'Z' }))!

describe('custo de esperar', { timeout: DEMORADO }, () => {
  it('decisão sem mês, e adiar, não têm custo de esperar', () => {
    const e = familia()
    expect(custoDeEsperar(e, { id: 'g', tipo: 'gastar_menos', valor: 50_000 })).toBeNull()
    expect(custoDeEsperar(e, guardar)).toBeNull()
    expect(custoDeEsperar(e, { id: 'x', tipo: 'desistir', desejo: 'carro' })).toBeNull()
    expect(custoDeEsperar(e, { id: 'a', tipo: 'adiar', desejo: 'carro', mes: '2028-06' })).toBeNull()
  })

  it('alugar: vai do mês da decisão até dez/2028 e a melhora nunca aumenta com a espera', () => {
    const e = familia()
    const emJulho: Decisao = { ...alugarA, mes: '2028-07' }
    const espera = custoDeEsperar(e, emJulho)!
    expect(espera.meses.map(m => m.mes)).toEqual(['2028-07', '2028-08', '2028-09', '2028-10', '2028-11', '2028-12'])
    const lista = melhoras(espera) as number[]
    lista.forEach((valor, i) => i > 0 && expect(valor).toBeLessThanOrEqual(lista[i - 1]))
    // cada mês é o mesmo número que a Mesa dá para a decisão naquele mês
    expect(lista[0]).toBe(montarMesa(e, [emJulho], []).decisoes[0].sozinha)
    expect(lista[5]).toBe(montarMesa(e, [{ ...alugarA, mes: '2028-12' }], []).decisoes[0].sozinha)
    expect(lista[5]).toBeGreaterThan(0)
  })

  it('entrada única: cada mês depois rende menos, e o resumo fecha centavo a centavo', () => {
    const espera = esperaDaEntrada()
    expect(espera.meses).toHaveLength(24) // de jan/2027 a dez/2028, o último mês antes da virada
    expect(espera.meses[0].mes).toBe('2027-01')
    const lista = melhoras(espera) as number[]
    lista.forEach((valor, i) => i > 0 && expect(valor).toBeLessThan(lista[i - 1]))
    expect(espera.ultimoMesQueVale).toBe('2028-12')
    expect(espera.piorSeEsperar).toBe(lista[0] - lista[23])
    expect(espera.porMes2029).toBe(Math.round((lista[0] - lista[23]) / 23))
    expect(espera.porMes2029).toBeGreaterThan(0)
    // o dinheiro até a virada fica separado, e sem número enquanto não dá para medir: nunca zero
    expect(espera.meses.every(m => m.guardadoNaVirada === null)).toBe(true)
  })

  it('mês depois da virada vira erro e o último mês que vale fica antes', () => {
    const espera = custoDeEsperar(familia(), { ...venderB, mes: '2028-10' }, '2029-03')!
    expect(espera.meses.map(m => m.mes)).toEqual(['2028-10', '2028-11', '2028-12', '2029-01', '2029-02', '2029-03'])
    expect(espera.meses.slice(3).every(m => m.erro !== null && m.melhora2029 === null)).toBe(true)
    expect(espera.meses.slice(0, 3).every(m => m.erro === null)).toBe(true)
    expect(espera.ultimoMesQueVale).toBe('2028-12')
    expect(espera.piorSeEsperar).toBe(espera.meses[0].melhora2029! - espera.meses[2].melhora2029!)
  })

  it('alugar ainda conta se começar no mês da virada, e não conta um mês depois', () => {
    const espera = custoDeEsperar(familia(), { ...alugarA, mes: '2028-12' }, '2029-02')!
    expect(espera.ultimoMesQueVale).toBe('2029-01')
    expect(espera.meses[2].erro).not.toBeNull()
  })

  it('imóvel que não existe: erro em todos os meses e nenhum número inventado', () => {
    const espera = esperaSemImovel()
    expect(espera.meses).toHaveLength(3)
    expect(espera.meses.every(m => m.erro !== null && m.melhora2029 === null)).toBe(true)
    expect(espera).toMatchObject({ ultimoMesQueVale: null, piorSeEsperar: null, porMes2029: null })
  })

  it('mês que já passou não conta: o resumo começa no primeiro mês que vale', () => {
    const espera = custoDeEsperar(familia(), { ...entrada, mes: '2026-11' }, '2027-03')!
    expect(espera.meses[0].erro).not.toBeNull()
    expect(espera.meses[1].erro).not.toBeNull() // dez/2026 é o mês de hoje
    expect(espera.piorSeEsperar).toBe(espera.meses[2].melhora2029! - espera.meses[4].melhora2029!)
    expect(espera.porMes2029).toBe(Math.round(espera.piorSeEsperar! / 2))
  })

  it('um mês só para olhar: o limite aparece, mas o custo de esperar fica sem número', () => {
    const espera = custoDeEsperar(familia(), { ...entrada, mes: '2028-12' })!
    expect(espera.meses).toHaveLength(1)
    expect(espera).toMatchObject({ ultimoMesQueVale: '2028-12', piorSeEsperar: null, porMes2029: null })
  })

  it('mês escrito errado e `ate` distante não travam a conta', () => {
    const torto = custoDeEsperar(familia(), { ...entrada, mes: '2027-13' })!
    expect(torto.meses).toHaveLength(1)
    expect(torto.meses[0].erro).not.toBeNull()
    const longe = custoDeEsperar(familia(), { ...entrada, mes: '2028-12' }, '2099-12')!
    expect(longe.meses).toHaveLength(MAXIMO_DE_MESES)
    expect(longe.ultimoMesQueVale).toBe('2028-12')
  })

  it('a entrada oficial não é alterada', () => {
    const e = familia()
    const antes = JSON.stringify(e)
    custoDeEsperar(e, alugarA, '2027-02')
    custoDeEsperar(e, venderB, '2027-02')
    filaDeEspera(e, [perto(entrada)])
    expect(JSON.stringify(e)).toBe(antes)
  })
})

describe('fila de espera', { timeout: DEMORADO }, () => {
  it('ordena da que mais perde por esperar para a que menos perde, e deixa fora quem não tem mês', () => {
    const e = familia()
    const semImovel: Decisao = { ...alugarA, id: 'fantasma', imovel: 'Z' }
    const fila = filaDeEspera(e, [semImovel, entrada, guardar, venderB, alugarA].map(perto))
    expect(fila.map(x => x.id)).toEqual(['vender', 'alugar', 'entrada', 'fantasma'])
    expect(fila[0].piorSeEsperar!).toBeGreaterThan(fila[1].piorSeEsperar!)
    expect(fila[1].piorSeEsperar!).toBeGreaterThan(fila[2].piorSeEsperar!)
    expect(fila[3].piorSeEsperar).toBeNull()
  })

  it('lista vazia devolve fila vazia', () => {
    expect(filaDeEspera(familia(), [])).toEqual([])
  })
})

describe('frase da espera', { timeout: DEMORADO }, () => {
  const pronta = (extra: Partial<Espera>): Espera => ({
    id: 'x',
    meses: [
      { mes: '2028-11', melhora2029: 5_000, guardadoNaVirada: null, erro: null },
      { mes: '2028-12', melhora2029: null, guardadoNaVirada: null, erro: 'Fora do prazo.' },
    ],
    porMes2029: 1_200,
    ultimoMesQueVale: '2028-11',
    piorSeEsperar: 12_000,
    ...extra,
  })

  it('diz quanto cada mês tira de 2029 e depois de quando não conta mais', () => {
    expect(fraseDaEspera(pronta({}), 'Alugar a sala')).toMatch(
      /^Alugar a sala: cada mês de espera tira R\$\s12 por mês de 2029\. Depois de nov\/28 não conta mais em 2029\.$/,
    )
  })

  it('não afirma que acabou quando a conta não olhou o mês seguinte', () => {
    const frase = fraseDaEspera(esperaDaEntrada(), 'Receber a entrada')
    expect(frase).toContain('cada mês de espera tira R$')
    expect(frase).toContain('Vale pelo menos até dez/28')
    expect(frase).not.toContain('não conta mais')
  })

  it('esperar que não muda nada é dito assim, sem número', () => {
    const frase = fraseDaEspera(pronta({ porMes2029: 0, piorSeEsperar: 0 }), 'Vender o lote')
    expect(frase).toContain('esperar não muda 2029; decidir cedo só ajuda o caixa de agora.')
    expect(frase).not.toContain('R$')
  })

  it('sem número, diz que não dá para calcular e repete o motivo da Mesa', () => {
    const frase = fraseDaEspera(esperaSemImovel(), 'Alugar a sala')
    expect(frase).toBe('Alugar a sala: não dá para calcular o custo de esperar. Este imóvel não está mais no cadastro.')
    const umMes = fraseDaEspera(pronta({ porMes2029: null, piorSeEsperar: null }), 'Alugar a sala')
    expect(umMes).toContain('não dá para calcular')
    expect(umMes).not.toContain('R$')
  })

  it('média que arredonda para zero mostra o total em vez de R$ 0', () => {
    const frase = fraseDaEspera(pronta({ porMes2029: 0, piorSeEsperar: 4 }), 'Receber')
    expect(frase).toMatch(/esperar até nov\/28 tira R\$\s0,04 por mês de 2029/)
  })
})
