import { describe, expect, it } from 'vitest'
import type { FichaFonte } from './fontesDeRenda'
import { CONVENCAO, folha2029, fraseDasContas, lerContasFixas, type ContaFixa } from './folha2029'

// dados inventados: nenhuma renda ou conta aqui é da família
function ficha(parte: Partial<FichaFonte> & { id: string }): FichaFonte {
  return {
    tipo: 'aluguel',
    nome: `Fonte ${parte.id}`,
    dono: 'Fulana',
    brutoMes: null,
    limpoMes: 100000,
    certa: true,
    dia: 5,
    meses: null,
    ate: null,
    estimativa: false,
    falta: [],
    ...parte,
  }
}
const conta = (id: string, valor: number, dia: number | null = 10): ContaFixa => ({
  id,
  nome: `Conta ${id}`,
  valor,
  dia,
})
const somaDe = (valores: number[]) => valores.reduce((total, v) => total + v, 0)

describe('folha2029: o dia a dia fecha com o total do mês', () => {
  const folha = folha2029({
    fichas: [ficha({ id: 'casa', limpoMes: 500000, dia: 5 })],
    contas: [conta('escola', 120000, 10), conta('luz', 35050, null)],
    gastoMes: 400001,
    caixaInicial: 1000,
  })

  it.each([
    ['2029-01', 31, 7901 + 20],
    ['2029-02', 28, 8748 + 7],
    ['2029-04', 30, 8165 + 1],
  ])('%s tem %i dias e o centavo que sobra vai no último dia', (mes, dias, ultimoDia) => {
    const m = folha.meses.find(x => x.mes === mes)!
    expect(m.dias).toBe(dias)
    expect(m.diaADia).toHaveLength(dias)
    expect(m.outrosGastos).toBe(244951)
    expect(somaDe(m.diaADia.map(d => d.saidas))).toBe(400001)
    expect(somaDe(m.diaADia.map(d => d.entradas))).toBe(500000)
    expect(m.diaADia[dias - 1].saidas).toBe(ultimoDia)
    expect(m.saldoFinal).toBe(m.saldoInicial + 500000 - 400001)
  })

  it('o saldo de um mês passa para o seguinte e o caixa inicial só entra em janeiro', () => {
    expect(folha.meses).toHaveLength(12)
    expect(folha.meses[0].saldoInicial).toBe(1000)
    expect(folha.meses[0].saldoFinal).toBe(100999)
    expect(folha.meses[1].saldoInicial).toBe(100999)
    expect(folha.meses[11].saldoFinal).toBe(1000 + 12 * 99999)
  })

  it('conta sem dia sai no dia 1 e a com dia sai no dia dela', () => {
    const janeiro = folha.meses[0]
    expect(janeiro.diaADia[0].saidas).toBe(7901 + 35050)
    expect(janeiro.diaADia[9].saidas).toBe(7901 + 120000)
    expect(janeiro.diaADia[1].saidas).toBe(7901)
  })
})

describe('folha2029: quem paga em cada mês', () => {
  it('ficha sazonal só aparece nos meses dela', () => {
    const folha = folha2029({ fichas: [ficha({ id: 'safra', meses: [1, 7] })], contas: [], gastoMes: 0 })
    expect(folha.meses.filter(m => m.totalCerto === 100000).map(m => m.mes)).toEqual(['2029-01', '2029-07'])
    expect(folha.meses[1].entradas.certas).toEqual([])
    expect(folha.meses[1].totalCerto).toBe(0)
  })

  it('ficha que acaba em junho paga até junho e some em julho', () => {
    const folha = folha2029({
      fichas: [ficha({ id: 'contrato', ate: '2029-06' }), ficha({ id: 'velho', ate: '2028-12' })],
      contas: [],
      gastoMes: 0,
    })
    expect(folha.meses[5].entradas.certas.map(e => e.fonteId)).toEqual(['contrato'])
    expect(folha.meses[5].totalCerto).toBe(100000)
    expect(folha.meses[6].entradas.certas).toEqual([])
    expect(folha.meses[6].totalCerto).toBe(0)
    expect(folha.meses[0].entradas.certas.map(e => e.fonteId)).toEqual(['contrato'])
  })

  it('ficha sem valor aparece em semValor, não soma e é avisada', () => {
    const folha = folha2029({
      fichas: [ficha({ id: 'a', limpoMes: 30000 }), ficha({ id: 'b', limpoMes: null, dia: null })],
      contas: [conta('x', 10000)],
      gastoMes: 20000,
    })
    const janeiro = folha.meses[0]
    expect(janeiro.entradas.semValor).toEqual([
      { fonteId: 'b', nome: 'Fonte b', tipo: 'aluguel', certa: true, dia: null },
    ])
    expect(janeiro.totalCerto).toBe(30000)
    expect(janeiro.sobra).toBe(10000)
    expect(folha.falta).toEqual(['1 fonte sem valor: a conta não soma o que não sabe.'])
  })

  it('renda incerta fica separada: não entra na sobra, no saldo nem paga conta', () => {
    const folha = folha2029({
      fichas: [ficha({ id: 'certa', limpoMes: 50000 }), ficha({ id: 'talvez', limpoMes: 70000, certa: false })],
      contas: [conta('x', 60000)],
      gastoMes: 60000,
    })
    const janeiro = folha.meses[0]
    expect(janeiro.totalCerto).toBe(50000)
    expect(janeiro.totalIncerto).toBe(70000)
    expect(janeiro.sobra).toBe(-10000)
    expect(janeiro.sobraComIncertas).toBe(60000)
    expect(janeiro.saldoFinal).toBe(-10000)
    expect(janeiro.quemPagaCadaConta[0].partes).toEqual([{ fonteId: 'certa', tipo: 'aluguel', valor: 50000 }])
    expect(janeiro.quemPagaCadaConta[0].falta).toBe(10000)
  })

  it('dia 31 cai no último dia de fevereiro e de abril; sem dia, cai no último dia', () => {
    const folha = folha2029({
      fichas: [ficha({ id: 'fim', dia: 31 }), ficha({ id: 'semdia', dia: null, limpoMes: 2000 })],
      contas: [],
      gastoMes: 0,
    })
    const [fim, semDia] = folha.meses[1].entradas.certas
    expect(fim).toMatchObject({ dia: 31, diaNoMes: 28 })
    expect(semDia).toMatchObject({ dia: null, diaNoMes: 28 })
    expect(folha.meses[1].diaADia[27].entradas).toBe(102000)
    expect(folha.meses[3].entradas.certas[0].diaNoMes).toBe(30)
    expect(folha.meses[0].entradas.certas[0].diaNoMes).toBe(31)
  })
})

describe('folha2029: o pior dia e o caixa que precisa existir', () => {
  it('conta que vence antes de a renda cair deixa o saldo negativo', () => {
    const folha = folha2029({
      fichas: [ficha({ id: 'casa', limpoMes: 300000, dia: 10 })],
      contas: [conta('escola', 200000, 5)],
      gastoMes: 300000,
    })
    const janeiro = folha.meses[0]
    // 100.000 de dia a dia em 31 dias = 3.225 por dia e 25 centavos no último
    expect(janeiro.diaADia[4].saldo).toBe(-216125)
    expect(janeiro.piorDia).toEqual({ dia: 10, saldo: -232250 })
    expect(janeiro.precisaNoDia1).toBe(232250)
    expect(janeiro.diaADia[9].saldo).toBe(67750)
    expect(janeiro.saldoFinal).toBe(0)
    expect(janeiro.sobra).toBe(0)
  })

  it('no mesmo dia a saída conta antes da entrada', () => {
    const folha = folha2029({
      fichas: [ficha({ id: 'casa', limpoMes: 100000, dia: 10 })],
      contas: [conta('escola', 100000, 10)],
      gastoMes: 100000,
    })
    const janeiro = folha.meses[0]
    expect(janeiro.diaADia[9]).toEqual({
      dia: 10,
      saidas: 100000,
      entradas: 100000,
      saldoDepoisDasSaidas: -100000,
      saldo: 0,
    })
    expect(janeiro.piorDia).toEqual({ dia: 10, saldo: -100000 })
    expect(janeiro.precisaNoDia1).toBe(100000)
  })

  it('quando o saldo nunca fica negativo, não precisa de nada no dia 1', () => {
    const folha = folha2029({
      fichas: [ficha({ id: 'casa', limpoMes: 100000, dia: 1 })],
      contas: [conta('escola', 40000, 2)],
      gastoMes: 40000,
      caixaInicial: 40000,
    })
    expect(folha.meses[0].piorDia).toEqual({ dia: 1, saldo: 40000 })
    expect(folha.meses[0].precisaNoDia1).toBe(0)
    expect(folha.reservaParaAtravessar).toBe(0)
  })

  it('resumo do ano: mês mais apertado, falta e reserva pelo saldo corrido', () => {
    const entrada = {
      fichas: [ficha({ id: 'casa', dia: null, meses: [1, 2, 4, 5, 6, 7, 8, 9, 10, 11, 12] })],
      contas: [conta('escola', 100000, 1)],
      gastoMes: 100000,
    }
    const folha = folha2029(entrada)
    expect(folha.mesMaisApertado).toEqual({ mes: '2029-03', sobra: -100000 })
    expect(folha.mesesQueFaltam).toBe(1)
    expect(folha.faltaNoAno).toBe(100000)
    // março fecha devendo 100.000 e abril ainda paga a escola no dia 1, antes de a renda cair
    expect(folha.meses[3].saldoInicial).toBe(-100000)
    expect(folha.meses[3].piorDia).toEqual({ dia: 1, saldo: -200000 })
    expect(folha.meses[3].precisaNoDia1).toBe(100000)
    expect(folha.reservaParaAtravessar).toBe(200000)
    // a reserva é o total que precisa existir em 1º de janeiro: o caixa que já existe não muda esse número
    expect(folha2029({ ...entrada, caixaInicial: 50000 }).reservaParaAtravessar).toBe(200000)
  })
})

describe('folha2029: contas fixas', () => {
  it('contas acima do plano aparecem, e a saída real é a das contas', () => {
    const folha = folha2029({
      fichas: [ficha({ id: 'casa', limpoMes: 120000, dia: 1 })],
      contas: [conta('escola', 150000, 10)],
      gastoMes: 100000,
    })
    const janeiro = folha.meses[0]
    expect(janeiro.outrosGastos).toBe(0)
    expect(janeiro.contasAcimaDoPlano).toBe(50000)
    // renda 1.200 contra 1.500 de contas fixas (acima do plano de 1.000): faltam 300, e a sobra mostra
    expect(janeiro.sobra).toBe(-30000)
    expect(somaDe(janeiro.diaADia.map(d => d.saidas))).toBe(150000)
    expect(janeiro.saldoFinal).toBe(-30000)
  })

  it('aluguel paga primeiro, o guardado por último, conta maior antes; conta paga em parte mostra a falta', () => {
    const folha = folha2029({
      fichas: [
        ficha({ id: 'cdb', tipo: 'aplicacoes', limpoMes: 20000 }),
        ficha({ id: 'pensao', tipo: 'renda_certa', limpoMes: 40000 }),
        ficha({ id: 'casa', tipo: 'aluguel', limpoMes: 100000 }),
      ],
      contas: [conta('agua', 30000), conta('escola', 150000)],
      gastoMes: 180000,
    })
    expect(folha.meses[0].quemPagaCadaConta).toEqual([
      {
        contaId: 'escola',
        nome: 'Conta escola',
        valor: 150000,
        dia: 10,
        partes: [
          { fonteId: 'casa', tipo: 'aluguel', valor: 100000 },
          { fonteId: 'pensao', tipo: 'renda_certa', valor: 40000 },
          { fonteId: 'cdb', tipo: 'aplicacoes', valor: 10000 },
        ],
        falta: 0,
      },
      {
        contaId: 'agua',
        nome: 'Conta agua',
        valor: 30000,
        dia: 10,
        partes: [{ fonteId: 'cdb', tipo: 'aplicacoes', valor: 10000 }],
        falta: 20000,
      },
    ])
    expect(CONVENCAO).toContain('A confirmar com o dono')
  })

  it('lista de contas vazia: o gasto inteiro vira dia a dia e a frase pede a informação', () => {
    const folha = folha2029({ fichas: [ficha({ id: 'casa' })], contas: [], gastoMes: 31000 })
    const janeiro = folha.meses[0]
    expect(janeiro.outrosGastos).toBe(31000)
    expect(janeiro.contasAcimaDoPlano).toBe(0)
    expect(janeiro.quemPagaCadaConta).toEqual([])
    expect(janeiro.diaADia[0].saidas).toBe(1000)
    expect(folha.falta).toEqual(['Falta informar as contas fixas.'])
    expect(fraseDasContas(folha)).toBe('Falta informar as contas fixas.')
  })

  it('lista de fichas vazia: tudo falta, e a folha avisa que a renda não foi informada', () => {
    const folha = folha2029({ fichas: [], contas: [conta('escola', 50000, 5)], gastoMes: 80000 })
    expect(folha.meses[0].entradas).toEqual({ certas: [], incertas: [], semValor: [] })
    expect(folha.meses[0].sobra).toBe(-80000)
    expect(folha.meses[0].quemPagaCadaConta[0]).toMatchObject({ partes: [], falta: 50000 })
    expect(folha.mesesQueFaltam).toBe(12)
    expect(folha.faltaNoAno).toBe(960000)
    expect(folha.meses[11].saldoFinal).toBe(-960000)
    expect(folha.reservaParaAtravessar).toBe(960000)
    expect(folha.falta).toEqual(['Falta informar as fontes de renda.'])
    expect(fraseDasContas(folha)).toBe(
      'Em 2029, a única conta fixa não é paga só com aluguel o ano todo. Para 1 ainda falta renda certa.',
    )
  })
})

describe('fraseDasContas', () => {
  const grandes = ['a', 'b', 'c', 'd', 'e'].map(id => conta(id, 100000))
  const pequenas = ['f', 'g', 'h'].map(id => conta(id, 50000))
  const aluguel = ficha({ id: 'casa', limpoMes: 500000 })

  it('conta quantas o aluguel paga e quantas dependem do guardado', () => {
    const folha = folha2029({
      fichas: [aluguel, ficha({ id: 'cdb', tipo: 'aplicacoes', limpoMes: 150000 })],
      contas: [...pequenas, ...grandes],
      gastoMes: 650000,
    })
    expect(fraseDasContas(folha)).toBe(
      'Em 2029, os aluguéis pagam 5 das 8 contas fixas. As outras 3 dependem do que o guardado rende.',
    )
  })

  it('separa outra renda certa, guardado e o que ficou sem renda', () => {
    const folha = folha2029({
      ano: 2030,
      fichas: [
        aluguel,
        ficha({ id: 'pensao', tipo: 'renda_certa', limpoMes: 50000 }),
        ficha({ id: 'cdb', tipo: 'aplicacoes', limpoMes: 50000 }),
      ],
      contas: [...grandes, ...pequenas],
      gastoMes: 650000,
    })
    expect(folha.meses[1].dias).toBe(28)
    expect(fraseDasContas(folha)).toBe(
      'Em 2030, os aluguéis pagam 5 das 8 contas fixas. Outras rendas certas pagam mais 1. ' +
        '1 depende do que o guardado rende. Para 1 ainda falta renda certa.',
    )
  })

  it('vale o pior mês: aluguel que acaba no meio do ano deixa de pagar a conta', () => {
    const folha = folha2029({
      fichas: [ficha({ id: 'casa', limpoMes: 100000, ate: '2029-06' })],
      contas: [conta('escola', 100000)],
      gastoMes: 100000,
    })
    expect(folha.meses[0].quemPagaCadaConta[0].falta).toBe(0)
    expect(fraseDasContas(folha)).toBe(
      'Em 2029, a única conta fixa não é paga só com aluguel o ano todo. Para 1 ainda falta renda certa.',
    )
  })

  it('quando o aluguel paga tudo, diz só isso', () => {
    const folha = folha2029({ fichas: [aluguel], contas: grandes, gastoMes: 500000 })
    expect(fraseDasContas(folha)).toBe('Em 2029, os aluguéis pagam as 5 contas fixas.')
  })
})

describe('lerContasFixas', () => {
  it('passa reais para centavos e joga fora o que não dá para usar', () => {
    const cru = [
      { id: 'c1', nome: ' Escola ', valor: 1234.56, dia: 10 },
      { id: 'c2', nome: 'Luz', valor: 19.99 },
      { nome: 'Sem id', valor: 50, dia: 32 },
      { id: 'c4', nome: 'Dia quebrado', valor: 10, dia: 2.5 },
      { id: 'c5', nome: '', valor: 100 },
      { id: 'c6', nome: 'Valor em texto', valor: '100' },
      { id: 'c7', nome: 'Negativa', valor: -5 },
      { id: 'c8', nome: 'Zero', valor: 0 },
      { id: 'c9', nome: 'Infinita', valor: Number.NaN },
      null,
      'lixo',
      42,
    ]
    expect(lerContasFixas(cru)).toEqual([
      { id: 'c1', nome: 'Escola', valor: 123456, dia: 10 },
      { id: 'c2', nome: 'Luz', valor: 1999, dia: null },
      { id: 'conta-3', nome: 'Sem id', valor: 5000, dia: null },
      { id: 'c4', nome: 'Dia quebrado', valor: 1000, dia: null },
    ])
  })

  it.each([[null], [undefined], ['texto'], [{ nome: 'Escola', valor: 10 }], [7]])(
    '%j não é lista: devolve vazio',
    cru => {
      expect(lerContasFixas(cru)).toEqual([])
    },
  )
})
