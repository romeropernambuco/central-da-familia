import { describe, expect, it } from 'vitest'
import {
  cenariosByd,
  cenariosReserva,
  cobreDesde,
  lerDecisoesCruas,
  primeiroFuro,
  type DadosByd,
} from './projecaoDecisoes'
import type { PontoRitmo } from './projecaoRitmo'

// Números inventados, redondos: nada da família de verdade.
const ponto = (ordem: number, projetado: number): PontoRitmo => ({
  ordem,
  rotulo: `m${ordem}`,
  desvio: 0,
  acumulado: 0,
  previstoFica: projetado,
  projetado,
  base: null,
})

describe('lerDecisoesCruas', () => {
  it('lê reserva e BYD e ignora formato estranho', () => {
    const lidas = lerDecisoesCruas([
      {
        id: 'reserva',
        titulo: 'Reserva',
        pergunta: 'Quantos meses?',
        quem_decide: 'Fulano',
        estado: 'aberta',
        origem: 'teste',
        dados: {
          tipo: 'reserva',
          colchao_atual: '1000',
          seis_meses: { patrimonio: 600, todas: 1200 },
          opcoes_meses: [3, 6, 12],
          recomendacao: { meses: 6, base: 'patrimonio' },
          motivo: 'porque sim',
        },
      },
      {
        id: 'byd',
        dados: { tipo: 'byd', quitacao: { ordem: 2, valor: 1000 }, parcela: 100, juro_mes: 0.01, suspenso: {} },
      },
      'lixo',
    ])
    expect(lidas).toHaveLength(2)
    expect(lidas[0]).toMatchObject({ tipo: 'reserva', colchaoAtual: 1000, quemDecide: 'Fulano' })
    expect(lidas[1]).toMatchObject({ tipo: 'byd', parcela: 100, suspenso: { valor: null } })
    expect(lerDecisoesCruas('não é json')).toEqual([])
    expect(lerDecisoesCruas({ nao: 'lista' })).toEqual([])
  })
})

describe('reserva', () => {
  const pontos = [ponto(0, 500), ponto(1, 700), ponto(2, 1500), ponto(3, 2500)]

  it('primeiro mês abaixo da reserva, a partir de "desde"', () => {
    expect(primeiroFuro(pontos, 1000, 0, 3)).toEqual({ rotulo: 'm0', falta: 500 })
    expect(primeiroFuro(pontos, 1000, 2, 3)).toBeNull()
    expect(primeiroFuro(pontos, 2000, 2, 3)).toEqual({ rotulo: 'm2', falta: 500 })
  })

  it('a partir de quando a reserva fica coberta até o fim', () => {
    expect(cobreDesde(pontos, 1000, 0, 3)).toBe('m2')
    expect(cobreDesde(pontos, 100, 0, 3)).toBe('m0')
    expect(cobreDesde(pontos, 9000, 0, 3)).toBeNull()
  })

  it('3 e 12 meses saem proporcionais aos 6; marca o recomendado', () => {
    const c = cenariosReserva(
      {
        tipo: 'reserva',
        colchaoAtual: 0,
        seisMeses: { patrimonio: 600, todas: 1200 },
        opcoesMeses: [3, 6, 12],
        recomendacao: { meses: 6, base: 'patrimonio' },
        motivo: '',
      },
      pontos,
      1,
      3,
    )
    expect(c.map(x => [x.meses, x.base, x.valor])).toEqual([
      [3, 'patrimonio', 300],
      [3, 'todas', 600],
      [6, 'patrimonio', 600],
      [6, 'todas', 1200],
      [12, 'patrimonio', 1200],
      [12, 'todas', 2400],
    ])
    expect(c.filter(x => x.recomendado).map(x => [x.meses, x.base])).toEqual([[6, 'patrimonio']])
    expect(c.find(x => x.meses === 6 && x.base === 'todas')?.fura).toEqual({ rotulo: 'm1', falta: 500 })
  })
})

describe('BYD', () => {
  const byd: DadosByd = {
    tipo: 'byd',
    quitacao: { ordem: 1, valor: 1000 },
    parcela: 100,
    juroMes: 0,
    ultimaParcela: '',
    suspenso: { texto: '', valor: null },
  }
  // o plano já tem a quitação no mês 1: o guardado cai de 2000 para 1500
  const pontos = [ponto(0, 2000), ponto(1, 1500), ponto(2, 2500), ponto(3, 3500)]

  it('quitar é o plano de hoje, sem dívida no fim', () => {
    const r = cenariosByd(byd, pontos, 0, 0, 3)!
    expect(r.quitar.fim).toBe(3500)
    expect(r.quitar.dividaNoFim).toBe(0)
    expect(r.quitar.menor).toEqual({ rotulo: 'm1', valor: 1500 })
  })

  it('seguir: no mês da quitação sai só a parcela, depois a parcela todo mês; a dívida fica', () => {
    const r = cenariosByd(byd, pontos, 0, 0, 3)!
    // mês 1: +1000 -100 = +900; mês 2: -100; mês 3: -100 → +700 no fim
    expect(r.seguir.serie.map(x => x.projetado)).toEqual([2000, 2400, 3300, 4200])
    // dívida sem juro: 1000 - 100 - 100 - 100 = 700
    expect(r.seguir.dividaNoFim).toBe(700)
    expect(r.seguir.caixaLimpo).toBe(3500)
    expect(r.seguir.parcelaDepois).toBe(100)
  })

  it('a diferença rende só quando o saldo do mês anterior é positivo', () => {
    const r = cenariosByd(byd, [ponto(0, 0), ponto(1, -2000), ponto(2, -1000)], 0.1, 0, 2)!
    // mês 1: e = 900, saldo -1100 (negativo); mês 2: não rende, e = 800
    expect(r.seguir.serie.map(x => x.projetado)).toEqual([0, -1100, -200])
    expect(r.seguir.mesesNegativos).toBe(2)
  })

  it('sem o mês da quitação na projeção, não há cenário', () => {
    expect(cenariosByd({ ...byd, quitacao: { ordem: 9, valor: 1 } }, pontos, 0, 0, 3)).toBeNull()
  })
})
