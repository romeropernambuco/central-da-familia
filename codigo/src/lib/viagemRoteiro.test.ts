import { describe, expect, it } from 'vitest'
import {
  ID_MAPA,
  estadoDaTarefa,
  lerLinkDoMapa,
  lerRoteiros,
  paraGuardar,
  passagensCompradas,
  proximaTarefa,
  proximaViagem,
  reguaDasFeitas,
  sugestaoDaRegua,
  tarefasEmOrdem,
  tarefasSugeridas,
  totaisDoRoteiro,
  type RoteiroViagem,
} from './viagemRoteiro'

const base = (m: Partial<RoteiroViagem> = {}): RoteiroViagem => ({
  id: 'r1',
  nome: 'Serra',
  ida: '2027-05-29',
  volta: '2027-06-06',
  pessoas: 7,
  quartos: 3,
  situacao: 'planejando',
  orcado: { passagens: 12000, hospedagem: 9000, comida: 6000 },
  pago: { passagens: 12000 },
  compras: { ligado: false, teto: 0, gasto: 0 },
  aReceber: [],
  tarefas: [],
  ...m,
})

describe('lerRoteiros: o que vem do banco', () => {
  it('descarta o que não é roteiro e conserta o que dá', () => {
    const l = lerRoteiros([
      null,
      'x',
      { id: 'sem-data' },
      { id: 'invertida', ida: '2027-06-06', volta: '2027-05-29' },
      { id: 'dia-torto', ida: '2027-02-31x', volta: '2027-03-02' },
      {
        id: 'ok',
        nome: '  Praia  ',
        ida: '2027-01-10',
        volta: '2027-01-15',
        pessoas: 99,
        quartos: 0,
        situacao: 'em vigia',
        orcado: { comida: '1500.456', hospedagem: -3, inventada: 10 },
        pago: 'nada',
        compras: { ligado: 'sim', teto: 800 },
        aReceber: [
          { id: 'a', nome: 'Revenda', valor: 500 },
          { id: 'b', valor: 0 },
          { nome: 'sem id', valor: 9 },
        ],
        tarefas: [
          { id: 't', texto: ' Mala ', ate: 'amanhã', feita: 1 },
          { id: 'u', texto: '' },
        ],
      },
    ])
    expect(l).toHaveLength(1)
    expect(l[0]).toEqual({
      id: 'ok',
      nome: 'Praia',
      ida: '2027-01-10',
      volta: '2027-01-15',
      pessoas: 30,
      quartos: 1,
      situacao: 'planejando',
      orcado: { comida: 1500.46 },
      pago: {},
      compras: { ligado: false, teto: 800, gasto: 0 },
      aReceber: [{ id: 'a', nome: 'Revenda', valor: 500, recebido: false }],
      tarefas: [{ id: 't', texto: 'Mala', ate: null, feita: false }],
    })
  })
  it('dado antigo ou vazio vira lista vazia', () => {
    expect(lerRoteiros(undefined)).toEqual([])
    expect(lerRoteiros({})).toEqual([])
  })
  it('o que foi lido, guardado e lido de novo fica igual; o link do mapa não vira roteiro', () => {
    const l = [base()]
    const guardado = paraGuardar(l, 'https://exemplo.com/mapa')
    expect(lerRoteiros(guardado)).toEqual(l)
    expect(lerLinkDoMapa(guardado)).toBe('https://exemplo.com/mapa')
    expect(paraGuardar(l, '')).toEqual(l)
  })
  it('link do mapa só passa se for https e sem aspas', () => {
    expect(lerLinkDoMapa([{ id: ID_MAPA, link: 'javascript:alert(1)' }])).toBe('')
    expect(lerLinkDoMapa([{ id: ID_MAPA, link: 'http://exemplo.com' }])).toBe('')
    expect(lerLinkDoMapa([{ id: ID_MAPA, link: 'https://a.com/"onclick' }])).toBe('')
    expect(lerLinkDoMapa(null)).toBe('')
  })
})

describe('totaisDoRoteiro: com compras e sem compras', () => {
  it('sem compras: a viagem pura, o pago e o que falta', () => {
    expect(totaisDoRoteiro(base(), false)).toMatchObject({ orcado: 27000, pago: 12000, falta: 15000, total: 27000 })
  })
  it('com compras: soma o teto e tira o que ainda volta', () => {
    const r = base({
      compras: { ligado: true, teto: 5000, gasto: 0 },
      aReceber: [
        { id: 'a', nome: 'Revenda', valor: 8500, recebido: false },
        { id: 'b', nome: 'Imposto', valor: 500, recebido: true },
      ],
    })
    const t = totaisDoRoteiro(r, true)
    expect(t).toMatchObject({ compras: 5000, aReceber: 9000, jaRecebido: 500, total: 23000 })
    expect(totaisDoRoteiro(r, false).total).toBe(27000)
  })
  it('compras desligadas não entram nem com o botão ligado', () => {
    expect(totaisDoRoteiro(base({ compras: { ligado: false, teto: 5000, gasto: 900 } }), true).compras).toBe(0)
  })
  it('pagar mais que o previsto não some: vale o maior', () => {
    const t = totaisDoRoteiro(base({ orcado: { comida: 1000 }, pago: { comida: 1400 } }), false)
    expect(t).toMatchObject({ orcado: 1400, falta: 0 })
  })
  it('gasto de compras acima do teto conta o gasto', () => {
    expect(totaisDoRoteiro(base({ compras: { ligado: true, teto: 1000, gasto: 1600 } }), true).compras).toBe(1600)
  })
  it('viagem feita: vale o que custou, e as compras pelo gasto', () => {
    const r = base({ situacao: 'feita', pago: { comida: 4000 }, compras: { ligado: true, teto: 9000, gasto: 3000 } })
    expect(totaisDoRoteiro(r, true)).toMatchObject({ orcado: 4000, falta: 0, compras: 3000, total: 7000 })
  })
  it('o que volta nunca deixa a conta negativa', () => {
    const r = base({
      orcado: { comida: 100 },
      pago: {},
      aReceber: [{ id: 'a', nome: 'x', valor: 900, recebido: false }],
    })
    expect(totaisDoRoteiro(r, true).total).toBe(0)
  })
})

describe('a lista "antes de ir"', () => {
  const fora = { fora: true, criancas: true, chegaDeMadrugada: true, saiDeMadrugada: true }
  it('conta os prazos para trás a partir da ida', () => {
    const t = tarefasSugeridas(base(), fora, '2026-12-03')
    const por = Object.fromEntries(t.map(x => [x.id, x.ate]))
    expect(por.doc).toBe('2026-12-30')
    expect(por.hotel).toBe('2027-02-28')
    expect(por.vespera).toBe('2027-02-28')
    expect(por.ultima).toBe('2027-02-28')
    expect(por.seguro).toBe('2027-04-29')
    expect(por.copia).toBe('2027-05-26')
    expect(t.every(x => !x.feita)).toBe(true)
    expect(t.find(x => x.id === 'carro')!.texto).toContain('não cabe em um só')
  })
  it('viagem dentro do Brasil, de dia: sem documento, seguro, chip nem as tarefas de madrugada', () => {
    const ids = tarefasSugeridas(
      base({ pessoas: 2 }),
      { fora: false, criancas: false, chegaDeMadrugada: false, saiDeMadrugada: false },
      '2026-12-03',
    ).map(x => x.id)
    expect(ids).toEqual(['mala', 'teto', 'hotel', 'assento', 'passeio', 'carro', 'roupa', 'copia'])
  })
  it('viagem em cima da hora: nenhuma tarefa nasce atrasada', () => {
    const t = tarefasSugeridas(base(), fora, '2027-05-20')
    expect(t.every(x => x.ate! >= '2027-05-20')).toBe(true)
    expect(t.every(x => estadoDaTarefa(x, '2027-05-20') === 'perto')).toBe(true)
  })
  it('estado: feita, atrasada, perto (14 dias) e depois', () => {
    const t = (ate: string | null, feita = false) => ({ id: 'x', texto: 'x', ate, feita })
    expect(estadoDaTarefa(t('2027-01-01', true), '2027-03-01')).toBe('feita')
    expect(estadoDaTarefa(t('2027-02-28'), '2027-03-01')).toBe('atrasada')
    expect(estadoDaTarefa(t('2027-03-01'), '2027-03-01')).toBe('perto')
    expect(estadoDaTarefa(t('2027-03-15'), '2027-03-01')).toBe('perto')
    expect(estadoDaTarefa(t('2027-03-16'), '2027-03-01')).toBe('depois')
    expect(estadoDaTarefa(t(null), '2027-03-01')).toBe('depois')
  })
  it('ordem de fazer: abertas pelo prazo, sem prazo depois, feitas no fim', () => {
    const r = base({
      tarefas: [
        { id: 'feita', texto: 'a', ate: '2027-01-01', feita: true },
        { id: 'sem', texto: 'b', ate: null, feita: false },
        { id: 'tarde', texto: 'c', ate: '2027-04-01', feita: false },
        { id: 'cedo', texto: 'd', ate: '2027-02-01', feita: false },
      ],
    })
    expect(tarefasEmOrdem(r).map(t => t.id)).toEqual(['cedo', 'tarde', 'sem', 'feita'])
    expect(proximaTarefa(r)!.id).toBe('cedo')
    expect(proximaTarefa(base())).toBeNull()
  })
})

describe('a próxima viagem e a régua das feitas', () => {
  it('a próxima é a que sai primeiro e ainda não acabou', () => {
    const l = [
      base({ id: 'longe', ida: '2027-11-01', volta: '2027-11-08' }),
      base({ id: 'perto' }),
      base({ id: 'passou', ida: '2026-11-19', volta: '2026-11-27' }),
      base({ id: 'feita', ida: '2027-01-01', volta: '2027-01-05', situacao: 'feita' }),
    ]
    expect(proximaViagem(l, '2026-12-03')!.id).toBe('perto')
    expect(proximaViagem(l, '2027-06-06')!.id).toBe('perto')
    expect(proximaViagem(l, '2027-06-07')!.id).toBe('longe')
    expect(proximaViagem([], '2026-12-03')).toBeNull()
  })
  const feita = base({
    id: 'f',
    situacao: 'feita',
    ida: '2026-11-19',
    volta: '2026-11-27',
    pessoas: 2,
    quartos: 1,
    pago: { passagens: 4000, hospedagem: 3200, comida: 4800, transporte: 800, passeios: 800, taxas: 1360 },
  })
  it('mede a noite por quarto, o dia por pessoa e o imprevisto sobre o resto', () => {
    // 8 noites, 9 dias, 2 pessoas: 3.200 / 8 = 400; (4.800 + 800 + 800) / 18 = 355,56; 1.360 / 13.600 = 10%
    expect(reguaDasFeitas([feita, base()])).toEqual({ viagens: 1, porNoite: 400, porPessoaDia: 355.56, imprevisto: 10 })
  })
  it('sem viagem feita com gasto não há régua', () => {
    expect(reguaDasFeitas([base()])).toBeNull()
    expect(reguaDasFeitas([base({ situacao: 'feita', pago: { passagens: 900 } })])).toBeNull()
    expect(
      reguaDasFeitas([base({ situacao: 'feita', ida: '2027-01-01', volta: '2027-01-01', pago: { comida: 90 } })]),
    ).toBeNull()
  })
  it('duas viagens: a régua é a média pesada pelas noites e pelos dias', () => {
    const outra = base({
      id: 'g',
      situacao: 'feita',
      ida: '2027-01-01',
      volta: '2027-01-03',
      pessoas: 4,
      quartos: 2,
      pago: { hospedagem: 2400, comida: 1200 },
    })
    // noites: 8 + 2 x 2 = 12, hospedagem 5.600; pessoa-dias: 18 + 12 = 30, dia a dia 7.600
    expect(reguaDasFeitas([feita, outra])).toMatchObject({ viagens: 2, porNoite: 466.67, porPessoaDia: 253.33 })
  })
  it('a sugestão multiplica hospedagem por quarto e o dia a dia por pessoa', () => {
    const regua = reguaDasFeitas([feita])!
    // 8 noites x 3 quartos x 400 = 9.600; 9 dias x 7 pessoas x 355,56 = 22.400,28; 10% = 3.200,03
    expect(sugestaoDaRegua(regua, base())).toEqual({
      hospedagem: 9600,
      diaADia: 22400.28,
      taxas: 3200.03,
      total: 35200.31,
    })
  })
})

describe('passagens já compradas', () => {
  it('lista só viagem que ainda vai acontecer e já tem passagem paga, da mais próxima em diante', () => {
    const lista = passagensCompradas([
      base({ id: 'longe', ida: '2027-09-10', volta: '2027-09-15', pago: { passagens: 7000 } }),
      base({ id: 'perto' }),
      base({ id: 'sem', pago: { hospedagem: 900 } }),
      base({ id: 'feita', situacao: 'feita' }),
    ])
    expect(lista.map(p => p.id)).toEqual(['perto', 'longe'])
    expect(lista[0]).toMatchObject({ pago: 12000, pessoas: 7, porPessoa: 1714.29 })
  })
})
