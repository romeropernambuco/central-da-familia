// O teto da viagem e o cofrinho do cruzeiro (dono, 23/12/2026), com uma família inventada, em centavos.
import { afterEach, describe, expect, it } from 'vitest'
import { compararCompra, type CompraEmEstudo } from './antesDeComprar'
import { cabeDesejo, futuro, impacto2029, mesesDevendo, type FuturoEntrada } from './futuro'
import {
  frase2029,
  lerCamposDoCofrinho,
  lerCompra,
  lerDinheiro,
  lerParcelas,
  maiorTeto,
  porQueDoTeto,
  quantoTira,
  recadoDaViagem,
  responderViagem,
} from './frasesDaViagemDaFamilia'
import { esconderValores } from './olho'
import { mesMais, parcelasDe } from './plano'
import {
  calcularCofrinho,
  estudarViagem,
  falta2029SemViagem,
  guardarPara,
  lerCofrinho,
  tetosDaViagem,
  VALOR_MAXIMO,
} from './viagemDaFamilia'

function familia(saldo_caixa: number, x: Partial<FuturoEntrada> = {}): FuturoEntrada {
  return {
    hoje: '2026-12-23',
    saldo_caixa,
    aplicacoes: [],
    recebimentos: [
      { id: 'r', dono: '', valor: 5_000_000, mes_previsto: '2027-06', mes_novo: null, certo: true, recebido: false },
    ],
    compromissos: [],
    dividas: [],
    desvios: [],
    desejos: [],
    imoveis: [],
    parametros: {
      mes_base: '2026-12',
      virada: '2029-01',
      gasto_2029_hoje: 100_000,
      renda_certa_2029: 0,
      margem: '0.10',
      taxa_real_trabalho: '0.04',
      taxa_bruta_ano: { 2026: '0.12', 2027: '0.11', 2028: '0.10' },
      ipca_ano: { 2026: '0', 2027: '0', 2028: '0' },
      aliq_proj: '0.225',
      piso_meses: 1,
      teto_mes: 100_000,
      mes_reajuste: 1,
    },
    ...x,
  }
}
const FOLGADA = familia(20_000_000)
const CURTA = familia(4_000_000)
const SEM_NADA = familia(0, { recebimentos: [] })
const VIAGEM: CompraEmEstudo = { valor: 2_000_000, parcelas: 10 }
const recado = (e: FuturoEntrada, c = VIAGEM, limite: number | null = null) =>
  recadoDaViagem(e, estudarViagem(e, c)!, limite)
const tudo = (r: { forte: string; resto: string[] }) => [r.forte, ...r.resto].join(' ').replace(/\u00a0/g, ' ')
afterEach(() => esconderValores(false))

describe('o teto da viagem', () => {
  const tira = (e: FuturoEntrada, valor: number, vezes: number, de: string) =>
    parcelasDe(valor / 100, vezes)
      .map((v, i) => impacto2029(e, { mes: mesMais(de, i), valor: Math.round(v * 100) }).perda_renda_mensal!)
      .reduce((s, x) => s + x, 0)
  const derruba = (e: FuturoEntrada, valor: number, vezes: number, de: string) =>
    mesesDevendo(
      futuro({
        ...e,
        desvios: [
          ...e.desvios,
          ...parcelasDe(valor / 100, vezes).map((v, i) => ({
            mes: mesMais(de, i),
            valor: Math.round(v * 100),
            origem: 'x',
          })),
        ],
      }).linha,
    ).size > 0
  const DE = { agora: '2027-01', parcelar: '2027-01', esperar: '2027-07' }

  it('quem segura é 2029: o teto respeita o limite e R$ 100 a mais já passa', () => {
    for (const t of tetosDaViagem(FOLGADA, 5_000, 10)!) {
      const vezes = t.saida === 'parcelar' ? 10 : 1
      expect(t.segura).toBe('2029')
      expect(tira(FOLGADA, t.valor, vezes, DE[t.saida])).toBeLessThanOrEqual(5_000)
      expect(tira(FOLGADA, t.valor + 100_00, vezes, DE[t.saida])).toBeGreaterThan(5_000)
    }
  })
  it('quem segura é a reserva: o teto cabe e R$ 100 a mais já derruba', () => {
    for (const t of tetosDaViagem(CURTA, 1_000_000, 10)!) {
      const vezes = t.saida === 'parcelar' ? 10 : 1
      expect(t.segura).toBe('reserva')
      expect(derruba(CURTA, t.valor, vezes, DE[t.saida])).toBe(false)
      expect(derruba(CURTA, t.valor + 100_00, vezes, DE[t.saida])).toBe(true)
    }
  })
  it('a viagem que já está no plano conta: o teto da próxima fica menor', () => {
    const comOutra = { ...CURTA, desvios: [{ mes: '2027-02', valor: 1_000_000, origem: 'viagem:outra' }] }
    const antes = tetosDaViagem(CURTA, 1_000_000, 1)![0].valor
    expect(tetosDaViagem(comOutra, 1_000_000, 1)![0].valor).toBeLessThanOrEqual(antes - 900_000)
  })
  it('limite zero, reserva já apertada e 2029 já começado não inventam teto', () => {
    const zero = tetosDaViagem(FOLGADA, 0, 1)!
    expect(zero.map(t => [t.valor, t.segura])).toEqual([
      [0, '2029'],
      [0, '2029'],
    ])
    expect(porQueDoTeto(FOLGADA, maiorTeto(zero), 0)).toMatch(/Com esse limite, não dá/)
    const apertada = tetosDaViagem(SEM_NADA, 10_000, 1)!
    expect(apertada.every(t => t.valor === 0 && t.segura === 'reserva')).toBe(true)
    expect(porQueDoTeto(SEM_NADA, apertada[0], 10_000)).toMatch(/sem mexer na reserva de 1 mês/)
    expect(tetosDaViagem({ ...FOLGADA, hoje: '2029-02-01' }, 10_000, 1)).toBeNull()
  })
  it('limite enorme para no maior valor aceito', () => {
    const rica = familia(900_000_000_000)
    expect(maiorTeto(tetosDaViagem(rica, VALOR_MAXIMO, 1)!).valor).toBe(VALOR_MAXIMO)
  })
})

describe('o recado da viagem', () => {
  it('cabe: diz o que fazer, em que mês, quanto tira, por quê e até que preço vale', () => {
    const r = recado(FOLGADA)
    expect(r.tom).toBe('bom')
    expect(tudo(r)).toMatch(/^Esperem 6 meses\. Cabe em julho de 2027 e tira R\$ \d+ por mês de 2029\./)
    expect(tudo(r)).toMatch(/rende por mais tempo.*Se o preço passar de R\$ [\d.]+, parcelar fica melhor/)
  })
  it('o preço que empata é o ponto de virada, real a real', () => {
    const { preco } = estudarViagem(FOLGADA, VIAGEM)!.empate!
    expect(compararCompra(FOLGADA, { ...VIAGEM, valorDepois: preco })!.menosTira).not.toBe('agora')
    expect(compararCompra(FOLGADA, { ...VIAGEM, valorDepois: preco + 100 })!.menosTira).toBe('parcelar')
  })
  it('esperar mais caro: parcelar vira a melhor e o recado diz por quê', () => {
    expect(tudo(recado(FOLGADA, { ...VIAGEM, valorDepois: 3_000_000 }))).toMatch(
      /^Parcelem\..*Esperar sairia mais caro/,
    )
  })
  it('avisa quando passa do limite escolhido', () => {
    expect(tudo(recado(FOLGADA, VIAGEM, 100))).toContain('Atenção: passa do limite de R$ 1 por mês')
    expect(tudo(recado(FOLGADA, VIAGEM, 1_000_000))).not.toContain('Atenção')
  })
  it('não cabe em saída nenhuma', () => {
    const r = recado(CURTA, { valor: 50_000_000, parcelas: 12 })
    expect(r.tom).toBe('ruim')
    expect(tudo(r)).toMatch(/Ainda não cabe\. Todas as saídas mexem na reserva de 1 mês.*também não cabe/)
  })
  it('já falta sem a viagem: manda esperar e não recomenda saída', () => {
    expect(tudo(recado(SEM_NADA))).toMatch(/^Esperem\. Mesmo sem a viagem, já falta dinheiro/)
  })
  it('rendimento que não ganha da inflação: cabe, mas não inventa o efeito', () => {
    const e = { ...FOLGADA, parametros: { ...FOLGADA.parametros, taxa_real_trabalho: '0' } }
    expect(recado(e).forte).toBe('Cabe, mas não dá para dizer quanto tira de 2029.')
    expect(tetosDaViagem(e, 10_000, 1)).toBeNull()
  })
  it('2029 já começou: não há conta', () => {
    expect(estudarViagem({ ...FOLGADA, hoje: '2029-01-10' }, VIAGEM)).toBeNull()
  })
  it('diz se 2029 já falta sem viagem nenhuma', () => {
    expect(falta2029SemViagem(SEM_NADA)).toBeGreaterThan(0)
    expect(frase2029(falta2029SemViagem(SEM_NADA))).toMatch(/Mesmo sem esta viagem, já faltam/)
    expect(frase2029(-5_000)).toMatch(/tem sobra de R\$\s50 por mês/)
  })
})

describe('o cofrinho do cruzeiro', () => {
  const C = { meta: 1_000_000, ja: 200_000, porMes: 100_000 }
  it('enche antes do que a soma dos depósitos, porque rende, e usar tira o mesmo que um desejo', () => {
    const r = calcularCofrinho(FOLGADA, C)
    expect(r.cheio).toBe('2027-08')
    expect(r.linha.find(l => l.mes === '2027-07')!.saldo).toBeLessThan(C.meta)
    const desejo = { id: 'd', dono: '', volta: 0, volta_mes: null, antecipado: null, volta_certa: false } as const
    const igual = cabeDesejo(FOLGADA, { ...desejo, valor: C.meta, mes: '2027-08', volta_de: 'nada' })
    expect(r.uso).toMatchObject({ tira: igual.tira_por_mes_2029, reserva: 'cabe' })
  })
  it('nunca enche: diz null e ainda sabe quanto faltaria guardar', () => {
    const pouco = { meta: 10_000_000, ja: 0, porMes: 100 }
    const r = calcularCofrinho(FOLGADA, pouco)
    expect(r).toMatchObject({ cheio: null, uso: null })
    expect(r.linha.at(-1)!.mes).toBe('2028-12')
    expect(guardarPara(FOLGADA, pouco, '2028-12')!.porMes).toBeGreaterThan(300_000)
  })
  it('guardar por mês é o menor valor em reais que enche no mês pedido', () => {
    for (const mes of ['2027-01', '2027-05', '2028-12']) {
      const { porMes } = guardarPara(FOLGADA, C, mes)!
      const enche = (v: number) => {
        const { cheio } = calcularCofrinho(FOLGADA, { ...C, porMes: v })
        return cheio !== null && cheio <= mes
      }
      expect(porMes % 100).toBe(0)
      expect(enche(porMes)).toBe(true)
      expect(enche(porMes - 100)).toBe(false)
    }
    expect(guardarPara(FOLGADA, C, '2029-03')).toBeNull()
  })
  it('já cheio: não pede depósito', () => {
    const cheio = { meta: 100_000, ja: 100_000, porMes: 0 }
    expect(calcularCofrinho(FOLGADA, cheio).cheio).toBe('2027-01')
    expect(guardarPara(FOLGADA, cheio, '2027-01')!.porMes).toBe(0)
  })
  it('usar o cofrinho derruba a reserva de quem tem pouco', () => {
    expect(calcularCofrinho(CURTA, { meta: 9_500_000, ja: 9_500_000, porMes: 0 }).uso!.reserva).toBe('aperta')
    expect(calcularCofrinho(SEM_NADA, { meta: 100, ja: 100, porMes: 0 }).uso!.reserva).not.toBe('cabe')
  })
  it('último mês do plano e 2029 já começado não quebram', () => {
    expect(calcularCofrinho({ ...FOLGADA, hoje: '2028-12-10' }, C)).toEqual({ linha: [], cheio: null, uso: null })
    expect(calcularCofrinho({ ...FOLGADA, hoje: '2029-05-10' }, C).linha).toEqual([])
  })
  it('só lê da configuração um cofrinho inteiro e possível', () => {
    expect(lerCofrinho({ meta: 5000, ja: 0, porMes: 10.5 })).toEqual({ meta: 5000, ja: 0, porMes: 10.5 })
    for (const v of [null, {}, [], 'x', { meta: 0, ja: 0, porMes: 1 }, { meta: 1, ja: -1, porMes: 1 }, { meta: '1' }])
      expect(lerCofrinho(v)).toBeNull()
    expect(lerCofrinho({ meta: 1e12, ja: 0, porMes: 1 })).toBeNull()
  })
})

describe('o que a pessoa digita', () => {
  it('valor vazio, zero, enorme, estranho e com centavos', () => {
    const erro = (t: string) => lerDinheiro(t, 'o preço').erro
    expect(erro('')).toBe('Falta informar o preço.')
    expect(erro('0')).toMatch(/maior que zero/)
    expect(erro('100000001')).toMatch(/grande demais/)
    expect(erro('99999999999999')).toMatch(/grande demais/)
    expect(erro('1,5,3')).toMatch(/Não entendi/)
    expect(lerDinheiro('0', 'o preço', true).valor).toBe(0)
    expect(lerDinheiro('1234,56', 'o preço').valor).toBe(123_456)
  })
  it('parcelas: 1 e 12 valem; vazio, 0 e 13 não', () => {
    expect([lerParcelas('1').valor, lerParcelas('12').valor]).toEqual([1, 12])
    for (const t of ['', '0', '13', '999']) expect(lerParcelas(t).erro).toMatch(/de 1 a 12/)
  })
  it('compra e cofrinho: o opcional pode ficar vazio, o resto não', () => {
    expect(lerCompra({ valor: '100', parcelas: '2', depois: '' }).valor).toEqual({ valor: 10_000, parcelas: 2 })
    expect(lerCompra({ valor: '100', parcelas: '2', depois: '0' }).erro).toMatch(/preço daqui a 6 meses/)
    expect(lerCamposDoCofrinho({ meta: '10', ja: '', porMes: '0' }).valor).toEqual({ meta: 1000, ja: 0, porMes: 0 })
    expect(lerCamposDoCofrinho({ meta: '10', ja: '', porMes: '' }).erro).toMatch(/quanto guardar por mês/)
  })
})

describe('pergunte à viagem', () => {
  const estudo = estudarViagem(FOLGADA, VIAGEM)!
  const cofre = { ...calcularCofrinho(FOLGADA, { meta: 500_000, ja: 0, porMes: 50_000 }), meta: 500_000 }
  const responder = (p: 'sobe' | 'menos' | 'duas', c: typeof cofre | null = cofre, limite: number | null = null) =>
    responderViagem(p, FOLGADA, estudo, c, limite)
      .join(' ')
      .replace(/\u00a0/g, ' ')
  it('responde às três', () => {
    expect(responder('sobe')).toMatch(/Esperar só vale até R\$ .* a mais que hoje/)
    expect(responder('menos')).toMatch(/2029 perde R\$ \d+ a menos por mês.*sairia por R\$ 18\.000/)
    expect(responder('duas')).toMatch(/Juntas, tiram R\$ .*continua inteira/)
    expect(responder('duas', cofre, 100)).toContain('Passa do limite de R$ 1')
    expect(responder('duas', null)).toMatch(/Falta o cofrinho encher/)
  })
  it('valor pequeno: não promete zero real', () => {
    expect(quantoTira(10)).toMatch(/menos de R\$\s1/)
  })
  it('olho fechado: nenhum valor sai nas frases', () => {
    esconderValores(true)
    expect(responder('menos') + tudo(recado(FOLGADA))).not.toMatch(/R\$ \d{2}/)
  })
})
