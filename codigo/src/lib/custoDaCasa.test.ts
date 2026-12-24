import { describe, expect, it } from 'vitest'
import {
  aliviarSemana,
  contasFixasParaPerguntar,
  cortePorMes,
  faltaInformar,
  folhaDaCasa,
  lerOpcoes,
  mediaPorMes,
  mesDaCasa,
  mesSeguinte,
  mudouDeMes,
  servicosComPreco,
  somar,
  visitasNoMes,
  type FontesDaCasa,
} from './custoDaCasa'

// Casa inventada. 23/12/2026 é uma quarta-feira.
const casa = (m: Partial<FontesDaCasa> = {}): FontesDaCasa => ({
  hoje: '2026-12-23',
  servicos: [{ id: 's1', nome: 'Pessoa', servico: 'Diarista', dia: 2, valor: 200 }],
  feiras: [{ id: 'f', nome: 'Feira', teto: 600 }],
  contasFixas: [
    { id: 'c1', nome: 'Condomínio', valor: 1100.1, dia: 5 },
    { id: 'c2', nome: 'Conta de luz', valor: 360.2, dia: 8 },
    { id: 'c3', nome: 'Água', valor: 140, dia: 12 },
    { id: 'c4', nome: 'Internet', valor: 120 },
    { id: 'c5', nome: 'Academia', valor: 999, dia: 5 },
  ],
  contasAno: [
    { id: 'a1', nome: 'IPTU', valor: 1200, mes: 2, dia: 10, parcelas: 1, pagas: [] },
    { id: 'a2', nome: 'Seguro do carro', valor: 2400, mes: 3, dia: 10, parcelas: 1, pagas: [] },
    { id: 'a3', nome: 'Matrícula', valor: 5000, mes: 1, dia: 10, parcelas: 1, pagas: [] },
  ],
  folha: { pessoas: [{ id: 'p', nome: 'Pessoa', salario: 1800 }] },
  opcoes: { usaGas: false, doAno: { a1: true, a2: false } },
  ...m,
})

describe('o mês da casa', () => {
  it('as 5 semanas de janeiro mais o que não tem semana somam o mês, centavo a centavo', () => {
    const m = mesDaCasa(casa(), '2027-01')
    expect(m.semanas.map(s => `${s.de.slice(8)}-${s.ate.slice(8)}`)).toEqual([
      '01-03',
      '04-10',
      '11-17',
      '18-24',
      '25-31',
    ])
    // 4 feiras de 600, 4 terças de 200, condomínio, luz e água; fora das semanas: internet e IPTU de 1 mês
    expect(somar(m.semanas.map(s => s.total))).toBe(4 * 600 + 4 * 200 + 1100.1 + 360.2 + 140)
    expect(m.semSemana).toEqual([
      { id: 'c4', nome: 'Internet', valor: 120, motivo: 'sem dia' },
      { id: 'a1', nome: 'IPTU', valor: 100, motivo: 'por ano' },
    ])
    expect(m.total).toBe(5020.3)
    expect(m.apertam).toEqual([m.semanas[1]])
    expect(m.semanas[1].total).toBe(2260.3)
  })
  it.each(['2026-02', '2027-02', '2027-05', '2027-08', '2028-02'])(
    'em %s as semanas cobrem o mês sem repetir dia',
    mes => {
      const m = mesDaCasa(casa(), mes)
      const gastos = m.semanas.flatMap(s => s.gastos)
      expect(somar([...gastos.map(g => g.valor), ...m.semSemana.map(x => x.valor)])).toBe(m.total)
      expect(m.semanas[0].de).toBe(`${mes}-01`)
      expect(mesSeguinte(mes)).not.toBe(mes)
    },
  )
  it('mês que começa no domingo tem 6 semanas', () => {
    expect(mesDaCasa(casa(), '2027-08').semanas).toHaveLength(6)
  })
  it('conta do dia 31 vence no último dia do mês curto', () => {
    const f = casa({ contasFixas: [{ id: 'x', nome: 'Luz', valor: 50, dia: 31 }] })
    const gastos = mesDaCasa(f, '2027-02').semanas.flatMap(s => s.gastos)
    expect(gastos.find(g => g.id === 'x')?.data).toBe('2027-02-28')
  })
  it('semanas empatadas aparecem todas, e trocar o dia não é sugerido', () => {
    const m = mesDaCasa(casa({ servicos: [], contasFixas: [] }), '2027-01')
    expect(m.apertam).toHaveLength(4)
    expect(aliviarSemana(m)).toBeNull()
  })
  it('sugere a conta que mais alivia a semana, sem mudar o mês', () => {
    const a = aliviarSemana(mesDaCasa(casa(), '2027-01'))!
    expect(a.conta.nome).toBe('Condomínio')
    expect(a.para.de).toBe('2027-01-01')
    expect([a.de, a.ate]).toEqual([2260.3, 1160.2])
  })
})

describe('falta informar', () => {
  const vazia = casa({ servicos: [], feiras: [], contasFixas: [], contasAno: [], folha: null, opcoes: lerOpcoes(null) })
  it('casa sem nada informado não vira zero', () => {
    expect(mesDaCasa(vazia, '2027-01').total).toBeNull()
    expect(mesDaCasa(vazia, '2027-01').apertam).toEqual([])
    expect(folhaDaCasa(vazia)).toBeNull()
    expect(faltaInformar(vazia).map(f => f.nome)).toEqual([
      'Condomínio',
      'Luz',
      'Água',
      'Internet',
      'Feira',
      'Serviços',
      'IPTU',
      'Seguro da casa',
      'Folha',
    ])
  })
  it('serviço sem preço e salário sem valor pedem o valor certo', () => {
    const f = casa({
      servicos: [{ id: 's', servico: 'Jardineiro', dia: 1, valor: 0 }],
      folha: { pessoas: [{ salario: 1200 }, { salario: 0 }] },
    })
    expect(faltaInformar(f).filter(x => ['servicos', 'folha'].includes(x.onde))).toEqual([
      { id: 's', nome: 'Jardineiro', oque: 'o valor por visita', onde: 'servicos' },
      { id: 'folha', nome: 'Folha', oque: 'o salário de 1 pessoa', onde: 'folha' },
    ])
    expect(servicosComPreco(f)).toEqual([])
  })
  it('só entra a conta do ano que o casal marcou como da casa', () => {
    expect(mesDaCasa(casa({ opcoes: lerOpcoes({}) }), '2027-01').semSemana.map(x => x.nome)).toEqual(['Internet'])
    expect(faltaInformar(casa()).map(x => x.nome)).toEqual(['Seguro da casa'])
  })
  it('dado torto não quebra a conta', () => {
    const f = casa({ servicos: 'x', contasFixas: [null, { nome: 'Luz', valor: 'abc' }], contasAno: {}, folha: [] })
    expect(mesDaCasa(f, '2027-01').total).toBe(2400)
    expect(lerOpcoes({ usaGas: 'sim', doAno: { a: 1, b: true } })).toEqual({ usaGas: false, doAno: { b: true } })
  })
})

describe('folha', () => {
  it('salário mais a parte do mês do 13º e do terço de férias, sem contar o mês de férias duas vezes', () => {
    expect(folhaDaCasa(casa())).toEqual({ salarios: 1800, reserva: 200, total: 2000 })
  })
})

describe('frequência em teste', () => {
  const diarista = servicosComPreco(casa())[0]
  it('a cada 15 dias continua a contagem na virada do mês', () => {
    // última visita combinada: 22/12. A próxima cai em 5/1, e não no primeiro dia de visita de janeiro por acaso
    expect(visitasNoMes(diarista, '2026-12', '2026-12-23', 'quinzena')).toEqual([
      '2026-12-01',
      '2026-12-08',
      '2026-12-15',
      '2026-12-22',
    ])
    expect(visitasNoMes(diarista, '2027-01', '2026-12-23', 'quinzena')).toEqual(['2027-01-05', '2027-01-19'])
    expect(visitasNoMes(diarista, '2027-02', '2026-12-23', 'quinzena')).toEqual(['2027-02-02', '2027-02-16'])
  })
  it('a cada 4 semanas', () => {
    expect(visitasNoMes(diarista, '2027-01', '2026-12-23', 'quatro')).toEqual(['2027-01-19'])
  })
  it('no dia da visita, ela conta como a última', () => {
    expect(visitasNoMes(diarista, '2027-01', '2026-12-29', 'quinzena')).toEqual(['2027-01-12', '2027-01-26'])
  })
  it('o corte por mês é a média do ano', () => {
    expect(cortePorMes(casa(), { s1: 'quinzena' })).toBe(433.33)
    expect(cortePorMes(casa(), { s1: 'quatro' })).toBe(650)
    expect(cortePorMes(casa(), {})).toBe(0)
    expect(mediaPorMes(casa())).toBe(5286.97)
  })
})

describe('contra o mês anterior', () => {
  it('conta as visitas e as feiras; o preço é o mesmo', () => {
    const linhas = mudouDeMes(casa(), '2027-01')
    const de = (id: string) => linhas.find(l => l.id === id)
    expect(de('s1')).toMatchObject({ vezesAntes: 5, vezesAgora: 4, antes: 1000, agora: 800 })
    expect(de('f')).toMatchObject({ vezesAntes: 4, vezesAgora: 4 })
    expect(de('c1')).toMatchObject({ antes: 1100.1, agora: 1100.1 })
  })
  it('serviço que some do mês com o teste continua na lista', () => {
    const f = casa({ servicos: [{ id: 's1', servico: 'Diarista', dia: 1, valor: 200 }], hoje: '2027-01-26' })
    // a última foi em 25/1; de 4 em 4 semanas cai em 22/2 e 22/3
    expect(mudouDeMes(f, '2027-03', { s1: 'quatro' }).find(l => l.id === 's1')).toMatchObject({ vezesAgora: 1 })
  })
})

describe('conta de outro lugar', () => {
  const praia = { id: 'c9', nome: 'Luz da praia', valor: 90, dia: 9 }
  const comPraia = (doAno: Record<string, boolean>) =>
    casa({ contasFixas: [{ id: 'c2', nome: 'Luz', valor: 360, dia: 8 }, praia], opcoes: { usaGas: false, doAno } })
  it('entra até o casal dizer que não é da casa; depois sai do mês, da média e da comparação', () => {
    const [antes, depois] = [comPraia({}), comPraia({ c9: false })]
    expect(contasFixasParaPerguntar(depois).map(c => c.nome)).toEqual(['Luz', 'Luz da praia'])
    expect(mesDaCasa(antes, '2027-01').total! - mesDaCasa(depois, '2027-01').total!).toBe(90)
    expect(mediaPorMes(antes) - mediaPorMes(depois)).toBeCloseTo(90, 2)
    expect(mudouDeMes(depois, '2027-01').map(x => x.nome)).not.toContain('Luz da praia')
  })
  it('se a única luz é de outro lugar, a luz da casa falta informar', () => {
    const f = casa({ contasFixas: [praia], opcoes: { usaGas: false, doAno: { c9: false } } })
    expect(faltaInformar(f).map(x => x.nome)).toContain('Luz')
  })
  it('feira sem teto aparece no que falta, mesmo com outra informada', () => {
    const f = casa({
      feiras: [
        { id: 'f', nome: 'Feira', teto: 600 },
        { id: 'g', nome: 'Padaria', teto: null },
      ],
    })
    expect(faltaInformar(f)).toContainEqual({ id: 'g', nome: 'Padaria', oque: 'o teto da semana', onde: 'orcamento' })
  })
})
