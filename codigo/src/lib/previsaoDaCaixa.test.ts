import { describe, expect, it } from 'vitest'
import { futuro, type FuturoEntrada } from './futuro'
import { entradaDoCenario, type EntradaPronta } from './futuroReceitas'
import { fonteDaPrevisao, ligarCaixa } from './previsaoDaCaixa'
import { ErroFormatoProjecao, lerProjecaoCrua } from './projecao'
import { fimDoPlano } from './projecaoRitmo'
import { numerosRumo2029, rumoDoCenario } from './rumo2029'
import { medir2029 } from './resistencia2029'

// Tudo inventado, com números redondos: dá para conferir de cabeça.
function entrada(): FuturoEntrada {
  return {
    hoje: '2028-10-09',
    saldo_caixa: 50_000,
    aplicacoes: [
      {
        id: 'a',
        banco: 'Banco fictício',
        titular: null,
        titulares: [],
        saldo: 20_000,
        taxa_bruta_anual: '0.1',
        isenta: false,
        aplicada_em: '2028-01-01',
        resgate_previsto: '2028-11-15',
        fgc: true,
      },
    ],
    recebimentos: [
      { id: 'sal', dono: '', valor: 30_000, mes_previsto: '2028-11', mes_novo: null, certo: true, recebido: false },
    ],
    compromissos: [{ mes: '2028-12', valor: 5_000, tipo: 'conta_grande' }],
    dividas: [],
    desvios: [],
    desejos: [],
    imoveis: [],
    parametros: {
      mes_base: '2028-10',
      virada: '2029-01',
      gasto_2029_hoje: 1_000,
      renda_certa_2029: 0,
      margem: '0.1',
      taxa_real_trabalho: '0.04',
      taxa_bruta_ano: { 2028: '0' },
      ipca_ano: { 2028: '0' },
      aliq_proj: '0.225',
      aliq_aluguel: '0.275',
      piso_meses: 0,
      teto_mes: 10_000,
      mes_reajuste: 1,
    },
  }
}
const pronta = (e = entrada(), confirmar: string[] = []): EntradaPronta => ({ entrada: e, confirmar })
type Mes = { ordem: number; previsto_fica?: unknown; previsto_sai?: unknown }
/** ordem 24 = out/2028 (0 = out/2026) */
const caixa = (meses: Mes[]) =>
  lerProjecaoCrua({
    gerado_em: '2028-10-09T11:00:00Z',
    taxa_mes: 0.01,
    linha_de_base: [],
    meses: meses.map(m => {
      const n = 9 + m.ordem
      return { ano: 2026 + Math.floor(n / 12), mes: (n % 12) + 1, previsto_entra: 900, previsto_sai: 600, ...m }
    }),
  })
// guardado: 1.000 em out, 1.300 em nov, 1.600 em dez/2028
const tres = () => [
  { ordem: 24, previsto_fica: 1000 },
  { ordem: 25, previsto_fica: 1300 },
  { ordem: 26, previsto_fica: 1600 },
]
const ate2029 = (sai: unknown = 700) => [
  ...tres(),
  ...Array.from({ length: 12 }, (_, i) => ({ ordem: 27 + i, previsto_fica: 1600 + 100 * (i + 1), previsto_sai: sai })),
]
const oficial = (ent: EntradaPronta) => entradaDoCenario(ent, 'garantido')!
const GASTO = 'gasto por mês em 2029 (por ora, o limite do mês de hoje)'

describe('sem a Caixa: a conta de hoje não muda em nada', () => {
  it('sem previsão devolve a mesma entrada, sem aviso', () => {
    const ent = pronta()
    const r = ligarCaixa(ent, null)
    expect(r.ent).toBe(ent)
    expect(r.aviso).toBeNull()
  })
})

describe('com a Caixa: nada conta duas vezes', () => {
  it('o guardado de cada mês é o da Caixa; salário, limite, compromisso e saldo da Central não somam', () => {
    const { ent, aviso } = ligarCaixa(pronta(), caixa(tres()))
    const s = futuro(oficial(ent))
    expect(aviso).toBeNull()
    expect(s.linha.map(l => l.saldo_final)).toEqual([130_000, 160_000])
    // a entrada original continua intacta
    expect(ent.entrada).toEqual(entrada())
  })

  it('compra nova em teste sai uma vez só: 1.600 menos 100', () => {
    const e = oficial(ligarCaixa(pronta(), caixa(tres())).ent)
    const s = futuro({ ...e, desvios: [...e.desvios, { mes: '2028-11', valor: 10_000, origem: 'teste' }] })
    expect(s.linha.at(-1)!.saldo_final).toBe(150_000)
  })

  it('com juros, aluguel com contrato e venda com contrato na Central, ainda bate no centavo com a Projeção', () => {
    const e = entrada()
    e.hoje = '2026-12-09'
    e.parametros = {
      ...e.parametros,
      mes_base: '2026-12',
      taxa_bruta_ano: { 2026: '0.12', 2027: '0.1', 2028: '0.09' },
      ipca_ano: { 2026: '0.04', 2027: '0.04', 2028: '0.04' },
    }
    const casa = {
      dono: '',
      valor: 100_000,
      custos_mes: 0,
      vacancia: '0',
      venda_valor: null,
      venda_mes: null,
      venda_contrato: false,
    }
    e.imoveis = [
      {
        ...casa,
        id: 'i',
        apelido: 'A',
        uso: 'aluga',
        aluguel_bruto: 9_999,
        tem_contrato: true,
        contrato_ate: '2030-12',
      },
      {
        ...casa,
        id: 'v',
        apelido: 'B',
        uso: 'vende',
        aluguel_bruto: 0,
        tem_contrato: false,
        contrato_ate: null,
        venda_valor: 77_777,
        venda_mes: '2027-05',
        venda_contrato: true,
      },
    ]
    const p = caixa(Array.from({ length: 27 }, (_, ordem) => ({ ordem, previsto_fica: 3210.37 * (ordem + 1) - 5000 })))
    p.linhaDeBase = [{ ordem: 26, fica: 1 }]
    const s = futuro(oficial(ligarCaixa(pronta(e), p).ent))
    expect(s.linha.at(-1)!.saldo_final).toBe(Math.round(fimDoPlano(p)!.projetado * 100))
    expect(s.linha.find(l => l.mes === '2027-05')!.saldo_final).toBe(Math.round((3210.37 * 8 - 5000) * 100))
  })

  it('os três cenários de receita dão o mesmo número: a previsão já traz as receitas', () => {
    const { ent } = ligarCaixa(pronta(), caixa(tres()))
    const fim = (['garantido', 'previstos', 'tudo'] as const).map(
      c => futuro(entradaDoCenario(ent, c)!).linha.at(-1)!.saldo_final,
    )
    expect(fim).toEqual([160_000, 160_000, 160_000])
  })

  it('o choque do teste de 2029 muda a conta por cima da previsão', () => {
    const e = oficial(ligarCaixa(pronta(), caixa(tres())).ent)
    expect(medir2029(e).patrimonio[0]).toBe(160_000)
    expect(medir2029(e, { juros: 0, inflacao: 0, gasto: 50, vazio: 0 }).gasto).toBe(1_500)
  })

  it('compras da lista ficam fora e a tela sabe quantas são', () => {
    const e = entrada()
    const d = { dono: '', valor: 10_000, mes: '2028-11', volta_de: null, volta: 0, volta_mes: null }
    e.desejos = [
      { ...d, id: 'x' },
      { ...d, id: 'y', situacao: 'feito' },
    ] as unknown as FuturoEntrada['desejos']
    const { ent } = ligarCaixa(pronta(e), caixa(tres()))
    expect(futuro(oficial(ent)).linha.at(-1)!.saldo_final).toBe(160_000)
    expect(ent.daCaixa!.comprasFora).toBe(1)
  })
})

describe('guardado da Caixa e da Central', () => {
  it('mostra os dois e a diferença, sem escolher em silêncio', () => {
    const { ent } = ligarCaixa(pronta(), caixa(tres()))
    expect(ent.daCaixa).toMatchObject({ guardadoCentral: 70_000, guardadoCaixa: 100_000, mes: '2028-10' })
  })
})

describe('o que falta fica dito, nunca vira zero', () => {
  it('mês faltando: não usa a Caixa e diz qual mês', () => {
    const ent = pronta()
    const r = ligarCaixa(ent, caixa([tres()[0], tres()[2]]))
    expect(r.ent).toBe(ent)
    expect(r.aviso).toContain('nov/28')
  })

  it('guardado vazio ou com letra conta como mês faltando, não como zero', () => {
    for (const ruim of [undefined, null, '', 'abc']) {
      const r = ligarCaixa(pronta(), caixa([tres()[0], { ordem: 25, previsto_fica: ruim }, tres()[2]]))
      expect(r.ent.daCaixa).toBeUndefined()
      expect(r.aviso).toContain('nov/28')
    }
  })

  it('mês repetido e lista vazia também não entram na conta', () => {
    expect(ligarCaixa(pronta(), caixa([...tres(), tres()[1]])).ent.daCaixa).toBeUndefined()
    expect(ligarCaixa(pronta(), caixa([])).aviso).toContain('out/28')
  })

  it('formato errado é erro, nunca conta com zero', () => {
    expect(() => lerProjecaoCrua({ meses: 'x' })).toThrow(ErroFormatoProjecao)
  })

  it('gasto de 2029: o que a família informou vale mais que a Caixa', () => {
    const { ent } = ligarCaixa(pronta(), caixa(ate2029()))
    expect(ent.daCaixa!.gasto).toBe('familia')
    expect(numerosRumo2029(futuro(oficial(ent)), oficial(ent)).gasto_necessario).toBe(1_000)
  })

  it('gasto não informado: usa a média do que a Caixa prevê sair em 2029 e avisa', () => {
    const e = entrada()
    e.parametros.ipca_ano = { 2028: '0.05' }
    const { ent } = ligarCaixa(pronta(e, [GASTO, 'outra coisa']), caixa(ate2029()))
    expect(ent.daCaixa!.gasto).toBe('caixa')
    expect(numerosRumo2029(futuro(oficial(ent)), oficial(ent)).gasto_necessario).toBe(70_000)
    expect(ent.confirmar.join()).not.toContain('limite do mês de hoje')
    expect(ent.confirmar).toContain('outra coisa')
  })

  it('sem gasto informado e sem 2029 completo na Caixa: usa a soma dos limites, a regra de hoje, e avisa', () => {
    for (const meses of [tres(), ate2029().slice(0, -1), ate2029(null), ate2029(0)]) {
      const e = entrada()
      e.parametros.gasto_2029_hoje = e.parametros.teto_mes
      const { ent } = ligarCaixa(pronta(e, [GASTO]), caixa(meses))
      expect(ent.daCaixa!.gasto).toBe('limites')
      expect(ent.confirmar).toEqual([GASTO])
      const n = numerosRumo2029(futuro(oficial(ent)), oficial(ent))
      expect(n.gasto_necessario).toBe(e.parametros.teto_mes)
      expect(n.cobre_pct).not.toBeNull()
    }
  })

  it('sem gasto informado, sem 2029 na Caixa e sem limite nenhum: falta informar, sem inventar', () => {
    const e = entrada()
    e.parametros.gasto_2029_hoje = 0
    const { ent } = ligarCaixa(pronta(e, [GASTO]), caixa(tres()))
    expect(ent.daCaixa!.gasto).toBe('falta')
    expect(ent.confirmar[0]).toContain('falta informar')
    expect(numerosRumo2029(futuro(oficial(ent)), oficial(ent)).cobre_pct).toBeNull()
  })

  it('quando cobre: só vai até onde a Caixa prevê', () => {
    const conta = (meses: Mes[]) => {
      const { ent } = ligarCaixa(pronta(), caixa(meses))
      const e = oficial(ent)
      return rumoDoCenario(e, futuro(e), {}, true, { ate: ent.daCaixa!.ate, receitas: [] }).linha.map(l => l.mes)
    }
    expect(conta(tres())).toEqual(['2029-01'])
    expect(conta(ate2029()).at(-1)).toBe('2030-01')
  })

  it('de 2029 em diante a conta é o que a família tem de verdade: não usa a previsão', () => {
    const e = entrada()
    e.hoje = '2029-03-01'
    expect(ligarCaixa(pronta(e), caixa(ate2029())).ent.daCaixa).toBeUndefined()
  })
})

it('a fonte sai com dia e mês', () => {
  expect(fonteDaPrevisao('2028-10-09T11:00:00Z')).toBe('Previsão da Caixa da Família, de 09/10')
  expect(fonteDaPrevisao(null)).toBe('Previsão da Caixa da Família, sem data')
})
