import { describe, expect, it } from 'vitest'
import { cadernoVazio, mesMais, type CadernoImovel, type DespesaImovel } from './aluguel'
import { cadernoContraCadastro, fraseDoCaderno, MESES_MINIMOS, type CadastroDoImovel } from './cadernoContraCadastro'
import { NBSP } from './formato'

// Imóvel inventado. Dinheiro em reais, como no caderno.
const HOJE = '2026-12-23'
const CADASTRO: CadastroDoImovel = { aluguel: 3000, custos_mes: 600, vacancia: '0' }
const dinheiro = (texto: string) => texto.replaceAll('R$ ', `R$${NBSP}`)

/** Aluguel de 3.000 recebido em cada mês de `de` até `ate`, menos os meses de `menos`. */
const recebidos = (de: string, ate: string, menos: string[] = []) => {
  const out: CadernoImovel['recebimentos'] = []
  for (let m = de; m <= ate; m = mesMais(m, 1))
    if (!menos.includes(m)) out.push({ mes: m, data: `${m}-08`, valor: 3000 })
  return out
}
const despesa = (data: string, valor: number): DespesaImovel => ({
  id: `d-${data}-${valor}`,
  data,
  valor,
  descricao: 'x',
})
/** Um ano fechado inteiro (dez/2025 a nov/2026), com o aluguel de todo mês e as despesas dadas. */
const umAno = (despesas: DespesaImovel[], menos: string[] = []): CadernoImovel => ({
  ...cadernoVazio(),
  desde: '2025-12',
  recebimentos: recebidos('2025-12', '2026-11', menos),
  despesas,
})
/** 12 despesas iguais, uma por mês do ano fechado. */
const todoMes = (valor: number) => Array.from({ length: 12 }, (_, i) => despesa(`${mesMais('2025-12', i)}-15`, valor))

describe('só compara com 1 ano de caderno', () => {
  it('caderno vazio: faltam os 12 meses e não sai número nenhum', () => {
    const x = cadernoContraCadastro(cadernoVazio(), CADASTRO, HOJE)
    expect(x).toEqual({ suficiente: false, mesesDeCaderno: 0, faltam: 12 })
    expect(MESES_MINIMOS).toBe(12)
    expect(fraseDoCaderno(x, 'Sala')).toBe('Faltam 12 meses de caderno para comparar.')
  })

  it('11 meses de caderno não bastam, mesmo com despesa alta anotada', () => {
    const c: CadernoImovel = { ...cadernoVazio(), desde: '2026-01', despesas: [despesa('2026-03-10', 50_000)] }
    const x = cadernoContraCadastro(c, CADASTRO, HOJE)
    expect(x).toEqual({ suficiente: false, mesesDeCaderno: 11, faltam: 1 })
    expect(fraseDoCaderno(x, 'Sala')).toBe('Falta 1 mês de caderno para comparar.')
  })

  it('7 meses: faltam 5, contando do primeiro aluguel anotado quando o caderno não diz o começo', () => {
    const c: CadernoImovel = { ...cadernoVazio(), recebimentos: recebidos('2026-05', '2026-11') }
    const x = cadernoContraCadastro(c, CADASTRO, HOJE)
    expect(x).toEqual({ suficiente: false, mesesDeCaderno: 7, faltam: 5 })
    expect(fraseDoCaderno(x, 'Sala')).toBe('Faltam 5 meses de caderno para comparar.')
  })

  it('com 12 meses exatos compara o ano fechado, sem o mês de hoje', () => {
    const x = cadernoContraCadastro(umAno(todoMes(600)), CADASTRO, HOJE)
    expect(x).toMatchObject({ suficiente: true, mesesDeCaderno: 12, de: '2025-12', ate: '2026-11' })
  })

  it('no primeiro dia do ano o ano fechado é o ano anterior inteiro', () => {
    const c: CadernoImovel = { ...cadernoVazio(), desde: '2026-01', recebimentos: recebidos('2026-01', '2026-12') }
    expect(cadernoContraCadastro(c, CADASTRO, '2027-01-01')).toMatchObject({
      suficiente: true,
      mesesDeCaderno: 12,
      de: '2026-01',
      ate: '2026-12',
    })
    expect(cadernoContraCadastro(c, CADASTRO, '2026-12-31')).toMatchObject({ suficiente: false, faltam: 1 })
  })
})

describe('o custo do caderno contra o do cadastro', () => {
  it('caderno igual ao cadastro: diferença de 0% e nada a ajustar', () => {
    const x = cadernoContraCadastro(umAno(todoMes(600)), CADASTRO, HOJE)
    if (!x.suficiente) throw new Error('era para comparar')
    expect(x.custo).toEqual({ cadastrado: 600, caderno: 600, diferencaPct: 0, cadastroZerado: false })
    expect(x.mesesVazios).toEqual({ cadastrado: 0, caderno: 0, diferencaPct: null, cadastroZerado: true })
    expect(x.sobraPorMes).toEqual({ cadastrado: 2400, caderno: 2400, diferencaPct: 0, cadastroZerado: false })
    expect(x.sugestao).toEqual({ custos_mes: 600, vacancia: '0' })
    expect(fraseDoCaderno(x, 'Sala')).toBe('Sala: o caderno bate com o cadastro.')
  })

  it('custo maior: 840 contra 600 dá 40% a mais, e a sugestão é o valor do caderno', () => {
    const x = cadernoContraCadastro(umAno(todoMes(840)), CADASTRO, HOJE)
    if (!x.suficiente) throw new Error('era para comparar')
    expect(x.custo).toEqual({ cadastrado: 600, caderno: 840, diferencaPct: 40, cadastroZerado: false })
    expect(x.sobraPorMes).toEqual({ cadastrado: 2400, caderno: 2160, diferencaPct: -10, cadastroZerado: false })
    expect(x.sugestao.custos_mes).toBe(840)
    expect(fraseDoCaderno(x, 'Sala')).toBe(
      dinheiro(
        'Sala: o cadastro diz R$ 600 de custo por mês; o caderno mostra R$ 840 (40% a mais). Vale ajustar o cadastro.',
      ),
    )
  })

  it('custo menor, com centavos: a soma do ano dividida por 12, arredondada no centavo', () => {
    // 6.300,05 no ano ÷ 12 = 525,0041...: fica 525,00; contra 600 dá 12,5% a menos
    const x = cadernoContraCadastro(
      umAno([despesa('2026-02-03', 6000.02), despesa('2026-09-30', 300.03)]),
      CADASTRO,
      HOJE,
    )
    if (!x.suficiente) throw new Error('era para comparar')
    expect(x.custo).toEqual({ cadastrado: 600, caderno: 525, diferencaPct: -12.5, cadastroZerado: false })
    expect(fraseDoCaderno(x, 'Sala')).toBe(
      dinheiro(
        'Sala: o cadastro diz R$ 600 de custo por mês; o caderno mostra R$ 525 (12,5% a menos). Vale ajustar o cadastro.',
      ),
    )
    const centavos = cadernoContraCadastro(umAno([despesa('2026-02-03', 1000.01)]), CADASTRO, HOJE)
    expect(centavos).toMatchObject({ custo: { caderno: 83.33 }, sugestao: { custos_mes: 83.33 } })
  })

  it('cadastro zerado: não divide por zero, diz que o cadastro está zerado', () => {
    const x = cadernoContraCadastro(umAno(todoMes(840)), { ...CADASTRO, custos_mes: 0 }, HOJE)
    if (!x.suficiente) throw new Error('era para comparar')
    expect(x.custo).toEqual({ cadastrado: 0, caderno: 840, diferencaPct: null, cadastroZerado: true })
    expect(fraseDoCaderno(x, 'Sala')).toBe(
      dinheiro('Sala: o cadastro está zerado no custo; o caderno mostra R$ 840 por mês. Vale ajustar o cadastro.'),
    )
  })

  it('despesa do mês de hoje e de antes do ano fechado não entra', () => {
    const c = umAno([despesa('2025-11-30', 9000), despesa('2025-12-01', 1200), despesa('2026-11-30', 1200)])
    c.despesas.push(despesa('2026-12-01', 9000))
    c.desde = '2024-01'
    c.recebimentos = recebidos('2024-01', '2026-11')
    const x = cadernoContraCadastro(c, CADASTRO, HOJE)
    expect(x).toMatchObject({ suficiente: true, mesesDeCaderno: 35, custo: { caderno: 200 } })
  })

  it('caderno de 1 ano sem despesa nenhuma: custo zero de verdade, 100% a menos', () => {
    const x = cadernoContraCadastro(umAno([]), CADASTRO, HOJE)
    expect(x).toMatchObject({ custo: { cadastrado: 600, caderno: 0, diferencaPct: -100, cadastroZerado: false } })
  })
})

describe('os meses sem aluguel contra os meses vazios do cadastro', () => {
  it('2 meses sem receber contra 8% cadastrado (0,96 mês por ano)', () => {
    const x = cadernoContraCadastro(
      umAno(todoMes(600), ['2026-03', '2026-07']),
      { ...CADASTRO, vacancia: '0.08' },
      HOJE,
    )
    if (!x.suficiente) throw new Error('era para comparar')
    expect(x.mesesVazios).toEqual({ cadastrado: 0.96, caderno: 2, diferencaPct: 108.3, cadastroZerado: false })
    // cadastro: 3.000 × 92% − 600 = 2.160; caderno: 3.000 × 10/12 − 600 = 1.900
    expect(x.sobraPorMes).toEqual({ cadastrado: 2160, caderno: 1900, diferencaPct: -12, cadastroZerado: false })
    expect(x.sugestao).toEqual({ custos_mes: 600, vacancia: '0.1667' })
    expect(x.mesesDoProblema).toBe(0)
    expect(x.problemaAberto).toBe(false)
    expect(fraseDoCaderno(x, 'Sala')).toBe(
      'Sala: o cadastro conta com 0,96 meses sem aluguel por ano; o caderno mostra 2 meses. Vale ajustar o cadastro.',
    )
  })

  it('cadastro sem mês vazio e caderno com 3: avisa que está zerado, sem percentual', () => {
    const x = cadernoContraCadastro(umAno(todoMes(600), ['2026-01', '2026-02', '2026-03']), CADASTRO, HOJE)
    if (!x.suficiente) throw new Error('era para comparar')
    expect(x.mesesVazios).toEqual({ cadastrado: 0, caderno: 3, diferencaPct: null, cadastroZerado: true })
    expect(x.sugestao.vacancia).toBe('0.25')
    expect(fraseDoCaderno(x, 'Sala')).toBe(
      'Sala: o cadastro está zerado nos meses vazios; o caderno mostra 3 meses sem aluguel. Vale ajustar o cadastro.',
    )
  })

  it('"não me pagou" ainda aberto: conta os meses, mas avisa que o plano já desconta', () => {
    const c = umAno(todoMes(600), ['2026-10', '2026-11'])
    c.problema = { etapa: 'advogado', desde: '2026-10', volta: null, advogado: null, divida: 6000, andamento: [] }
    const x = cadernoContraCadastro(c, CADASTRO, HOJE)
    if (!x.suficiente) throw new Error('era para comparar')
    expect(x.mesesVazios.caderno).toBe(2)
    expect(x.mesesDoProblema).toBe(2)
    expect(x.problemaAberto).toBe(true)
    expect(fraseDoCaderno(x, 'Sala')).toBe(
      'Sala: o cadastro está zerado nos meses vazios; o caderno mostra 2 meses sem aluguel. Vale ajustar o cadastro.' +
        ' Atenção: 2 meses sem aluguel são do problema em aberto, que o plano já desconta.',
    )
  })

  it('problema que já acabou conta nos meses vazios, sem o aviso', () => {
    const c = umAno(todoMes(600), ['2026-04'])
    c.problema = { etapa: 'vazio', desde: '2026-04', volta: '2026-05', advogado: null, divida: 0, andamento: [] }
    const x = cadernoContraCadastro(c, CADASTRO, HOJE)
    expect(x).toMatchObject({ mesesVazios: { caderno: 1 }, mesesDoProblema: 1, problemaAberto: false })
    expect(fraseDoCaderno(x, 'Sala')).toBe(
      'Sala: o cadastro está zerado nos meses vazios; o caderno mostra 1 mês sem aluguel. Vale ajustar o cadastro.',
    )
  })

  it('ano inteiro sem receber: 12 meses, sugestão de 100% e sobra negativa (só o custo)', () => {
    const c: CadernoImovel = { ...cadernoVazio(), desde: '2025-12', despesas: todoMes(600) }
    const x = cadernoContraCadastro(c, { ...CADASTRO, vacancia: '0.5' }, HOJE)
    if (!x.suficiente) throw new Error('era para comparar')
    expect(x.mesesVazios).toEqual({ cadastrado: 6, caderno: 12, diferencaPct: 100, cadastroZerado: false })
    expect(x.sobraPorMes).toEqual({ cadastrado: 900, caderno: -600, diferencaPct: -166.7, cadastroZerado: false })
    expect(x.sugestao.vacancia).toBe('1')
  })

  it('meses vazios ilegíveis no cadastro: sem comparação nesse item, e o custo continua', () => {
    const x = cadernoContraCadastro(umAno(todoMes(840)), { ...CADASTRO, vacancia: '' }, HOJE)
    if (!x.suficiente) throw new Error('era para comparar')
    expect(x.mesesVazios).toEqual({ cadastrado: null, caderno: 0, diferencaPct: null, cadastroZerado: false })
    expect(x.sobraPorMes.cadastrado).toBeNull()
    expect(x.custo.diferencaPct).toBe(40)
  })

  it('custo e meses vazios diferentes: a frase junta os dois', () => {
    const x = cadernoContraCadastro(umAno(todoMes(840), ['2026-06']), CADASTRO, HOJE)
    expect(fraseDoCaderno(x, 'Loja da praça')).toBe(
      dinheiro(
        'Loja da praça: o cadastro diz R$ 600 de custo por mês; o caderno mostra R$ 840 (40% a mais); ' +
          'o cadastro está zerado nos meses vazios; o caderno mostra 1 mês sem aluguel. Vale ajustar o cadastro.',
      ),
    )
  })

  it('o caderno e o cadastro não são alterados', () => {
    const c = umAno(todoMes(840), ['2026-06'])
    const cadastro = { ...CADASTRO }
    const antes = structuredClone({ c, cadastro })
    cadernoContraCadastro(c, cadastro, HOJE)
    expect({ c, cadastro }).toEqual(antes)
  })
})
