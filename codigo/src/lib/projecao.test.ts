import { describe, expect, it } from 'vitest'
import {
  comparar,
  ErroFormatoProjecao,
  lerProjecaoCrua,
  mesDoSinal,
  mesesVisiveis,
  quandoFoi,
  textoPercentual,
  totaisDesdeOInicio,
  variacao,
  type MesProjecao,
} from './projecao'

const ROTULOS = ['out/2026', 'nov/2026', 'dez/2026', 'jan/2027', 'fev/2027']
/** Mês inventado: valores redondos, nada da família de verdade. */
function mes(ordem: number, extra: Partial<MesProjecao> = {}): MesProjecao {
  return {
    ordem,
    rotulo: ROTULOS[ordem],
    ano: ordem < 3 ? 2026 : 2027,
    mes: ((9 + ordem) % 12) + 1,
    previstoEntra: 10000,
    previstoSai: 8000,
    realizadoEntra: 0,
    realizadoSai: 0,
    abertoEntra: 0,
    abertoSai: 0,
    linhasAbertas: 0,
    lancamentos: 0,
    previstoFica: 2000,
    foraDoPrevisto: [],
    diferentes: [],
    fechadoEm: null,
    ...extra,
  }
}

describe('projeção: ler a resposta do Caixa', () => {
  it('aceita número como texto, ordena pelos meses e traz os itens com tipo certo', () => {
    const p = lerProjecaoCrua({
      gerado_em: '2026-12-09T10:00:00-03:00',
      meses: [
        { ordem: 1, rotulo: 'nov/2026', previsto_entra: '10000.10', lancamentos: '3' },
        {
          ordem: 0,
          rotulo: 'out/2026',
          previsto_sai: 8000,
          fora_do_previsto: [{ tipo: 'entrada', descricao: 'Bônus', valor: '1500', data: '2026-10-05' }, 'lixo'],
          diferentes: [{ tipo: 'saida', descricao: 'Luz', previsto: 300, realizado: '360.5' }],
          fechado_em: '2026-11-02T08:00:00-03:00',
        },
      ],
    })
    expect(p.geradoEm).toBe('2026-12-09T10:00:00-03:00')
    expect(p.meses.map(m => m.ordem)).toEqual([0, 1])
    expect(p.meses[1]).toMatchObject({ previstoEntra: 10000.1, lancamentos: 3, realizadoSai: 0, fechadoEm: null })
    expect(p.meses[0].foraDoPrevisto).toEqual([
      { tipo: 'entrada', descricao: 'Bônus', valor: 1500, data: '2026-10-05' },
    ])
    expect(p.meses[0].diferentes).toEqual([{ tipo: 'saida', descricao: 'Luz', previsto: 300, realizado: 360.5 }])
    expect(p.meses[0].fechadoEm).toBe('2026-11-02T08:00:00-03:00')
  })

  it('aceita o JSON em texto; valor estranho vira zero, tipo desconhecido vira saída', () => {
    const p = lerProjecaoCrua(
      JSON.stringify({ meses: [{ ordem: 0, previsto_sai: 'abc', diferentes: [{ tipo: 'x', previsto: null }] }] }),
    )
    expect(p.geradoEm).toBeNull()
    expect(p.meses[0].previstoSai).toBe(0)
    expect(p.meses[0].diferentes[0]).toMatchObject({ tipo: 'saida', previsto: 0, descricao: '' })
  })

  it('formato errado vira erro próprio, nunca tela com zero', () => {
    for (const ruim of [null, 'não é json', [], { meses: 'x' }, {}])
      expect(() => lerProjecaoCrua(ruim)).toThrow(ErroFormatoProjecao)
  })

  it('lista de meses vazia é válida', () => {
    expect(lerProjecaoCrua({ meses: [] }).meses).toEqual([])
  })
})

describe('projeção: porcentagem', () => {
  it('acima e abaixo do previsto, arredondado, com milhar em pt-BR', () => {
    expect(variacao(8000, 8640)).toBeCloseTo(0.08)
    expect(textoPercentual(variacao(8000, 8640))).toBe('8% acima')
    expect(textoPercentual(variacao(10000, 8800))).toBe('12% abaixo')
    expect(textoPercentual(variacao(100, 100))).toBe('igual ao previsto')
    expect(textoPercentual(variacao(100, 100.4))).toBe('igual ao previsto')
    expect(textoPercentual(variacao(100, 1350))).toBe('1.250% acima')
  })
  it('sem previsto não divide por zero', () => {
    expect(variacao(0, 500)).toBeNull()
    expect(textoPercentual(null)).toBe('sem previsto')
  })
})

describe('projeção: sinal do mês', () => {
  it('sem lançamento é "sem dados", mesmo com números', () => {
    expect(comparar(mes(0, { realizadoEntra: 1 })).sinal).toBe('sem-dados')
  })
  it('sobra até R$ 500 de diferença é igual (plano pequeno)', () => {
    const c = comparar(mes(0, { realizadoEntra: 10000, realizadoSai: 8500, lancamentos: 10 }))
    expect(c).toMatchObject({ sobraPrevista: 2000, sobraRealizada: 1500, diferencaSobra: -500, sinal: 'igual' })
    expect(comparar(mes(0, { realizadoEntra: 10000, realizadoSai: 8500.01, lancamentos: 10 })).sinal).toBe('pior')
    expect(comparar(mes(0, { realizadoEntra: 10500.01, realizadoSai: 8000, lancamentos: 10 })).sinal).toBe('melhor')
  })
  it('em plano grande vale 2% da sobra planejada', () => {
    const grande = { previstoEntra: 100000, previstoSai: 50000, lancamentos: 5 } // sobra 50.000; 2% = 1.000
    expect(comparar(mes(0, { ...grande, realizadoEntra: 100000, realizadoSai: 51000 })).sinal).toBe('igual')
    expect(comparar(mes(0, { ...grande, realizadoEntra: 100000, realizadoSai: 51000.01 })).sinal).toBe('pior')
    expect(comparar(mes(0, { ...grande, realizadoEntra: 101000.01, realizadoSai: 50000 })).sinal).toBe('melhor')
  })
  it('conta no centavo, sem erro de vírgula', () => {
    const c = comparar(mes(0, { previstoEntra: 0.3, previstoSai: 0.1, realizadoEntra: 0.2, realizadoSai: 0.1 }))
    expect(c.sobraPrevista).toBe(0.2)
    expect(c.sobraRealizada).toBe(0.1)
    expect(c.diferencaSobra).toBe(-0.1)
  })
  it('traz a % de entradas e saídas', () => {
    const c = comparar(mes(0, { realizadoEntra: 9000, realizadoSai: 8800, lancamentos: 1 }))
    expect(c.entradas).toBeCloseTo(-0.1)
    expect(c.saidas).toBeCloseTo(0.1)
    expect(c.sinal).toBe('pior')
  })
  it('mês que acabou de começar: o que ainda está em aberto não conta como desvio', () => {
    // plano 10.000 / 8.000; só 1.000 de saída lançada, todo o resto em aberto
    const c = comparar(mes(0, { realizadoSai: 1000, abertoEntra: 10000, abertoSai: 7000, lancamentos: 1 }))
    expect(c.sobraRealizada).toBe(-1000)
    expect(c.sobraEsperada).toBe(2000)
    expect(c.diferencaSobra).toBe(0)
    expect(c.sinal).toBe('igual')
  })
  it('gasto fora do previsto, com o resto em aberto: pior, pelo valor do que fugiu', () => {
    // o plano inteiro em aberto e mais 3.000 de saída que não estava no plano
    const c = comparar(mes(0, { realizadoSai: 3000, abertoEntra: 10000, abertoSai: 8000, lancamentos: 1 }))
    expect(c.diferencaSobra).toBe(-3000)
    expect(c.saidas).toBeCloseTo(0.375)
    expect(c.sinal).toBe('pior')
  })
  it('entrada atrasada (ainda em aberto) não deixa o mês pior', () => {
    const c = comparar(mes(0, { realizadoEntra: 6000, abertoEntra: 4000, realizadoSai: 8000, lancamentos: 9 }))
    expect(c.sinal).toBe('igual')
    expect(c.entradas).toBe(0)
  })
})

describe('projeção: quais meses aparecem', () => {
  const plano = [mes(3), mes(0, { lancamentos: 40 }), mes(4), mes(1, { lancamentos: 12 }), mes(2)]
  it('do primeiro até o último com lançamento, mais o seguinte, do mais novo pro mais velho', () => {
    const v = mesesVisiveis(plano)
    expect(v.agora.map(m => m.rotulo)).toEqual(['dez/2026', 'nov/2026', 'out/2026'])
    expect(v.depois.map(m => m.rotulo)).toEqual(['jan/2027', 'fev/2027'])
    expect(mesDoSinal(plano)?.rotulo).toBe('nov/2026')
  })
  it('sem nenhum lançamento, mostra só o primeiro mês e não há sinal', () => {
    const v = mesesVisiveis([mes(1), mes(0)])
    expect(v.agora.map(m => m.ordem)).toEqual([0])
    expect(v.depois.map(m => m.ordem)).toEqual([1])
    expect(mesDoSinal([mes(0)])).toBeNull()
  })
  it('último mês do plano com lançamento: não inventa mês seguinte', () => {
    const v = mesesVisiveis([mes(0, { lancamentos: 1 }), mes(1, { lancamentos: 1 })])
    expect(v.agora.map(m => m.ordem)).toEqual([1, 0])
    expect(v.depois).toEqual([])
  })
  it('lista vazia não quebra', () => {
    expect(mesesVisiveis([])).toEqual({ agora: [], depois: [] })
    expect(totaisDesdeOInicio([])).toBeNull()
  })
})

describe('projeção: total desde o primeiro mês', () => {
  it('soma só os meses com lançamento e diz desde quando', () => {
    const t = totaisDesdeOInicio([
      mes(0, { realizadoEntra: 10000, realizadoSai: 7000, lancamentos: 30 }),
      mes(1, { realizadoEntra: 9500.5, realizadoSai: 8200.25, lancamentos: 20 }),
      mes(2, { realizadoEntra: 999, lancamentos: 0 }),
    ])!
    expect(t).toMatchObject({
      desde: 'out/2026',
      meses: 2,
      previstoEntra: 20000,
      previstoSai: 16000,
      realizadoEntra: 19500.5,
      realizadoSai: 15200.25,
      lancamentos: 50,
    })
    expect(t.comparacao).toMatchObject({ sobraPrevista: 4000, sobraRealizada: 4300.25, sinal: 'igual' })
    expect(totaisDesdeOInicio([mes(0)])).toBeNull()
  })
})

describe('projeção: quando o Caixa gerou os números', () => {
  it('mostra no horário do Recife, inclusive na virada do ano', () => {
    expect(quandoFoi('2026-12-09T11:05:00Z')).toBe('09/12/2026 às 08:05')
    expect(quandoFoi('2027-01-01T02:30:00Z')).toBe('31/12/2026 às 23:30')
  })
  it('sem data ou data estranha não inventa', () => {
    expect(quandoFoi(null)).toBe('data indisponível')
    expect(quandoFoi('ontem')).toBe('data indisponível')
  })
})
