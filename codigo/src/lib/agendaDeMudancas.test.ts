import { afterEach, describe, expect, it } from 'vitest'
import { agendaDeMudancas, fraseDaMudanca, proximasMudancas, type Mudanca } from './agendaDeMudancas'
import type { Negocio } from './dinheiroNaRua'
import {
  aliquotaIR,
  diasIR,
  futuro,
  rendimentoMes,
  type Aplicacao,
  type FuturoEntrada,
  type Imovel,
  type Recebimento,
} from './futuro'
import { esconderValores } from './olho'

// Família inventada, em centavos. Hoje é 23/12/2026; o aviso de 90 dias vai até 23/03/2027.
const HOJE = '2026-12-23'
const imovel = (id: string, extra: Partial<Imovel> = {}): Imovel => ({
  id,
  dono: 'Teste',
  apelido: `Sala ${id}`,
  valor: 50_000_000,
  uso: 'aluga',
  aluguel_bruto: 350_000,
  custos_mes: 42_000,
  vacancia: '0',
  tem_contrato: true,
  contrato_ate: '2027-03',
  venda_valor: null,
  venda_mes: null,
  venda_contrato: false,
  ...extra,
})
const aplicacao = (id: string, extra: Partial<Aplicacao> = {}): Aplicacao => ({
  id,
  titular: 'Teste',
  titulares: ['Teste'],
  banco: `Banco ${id}`,
  saldo: 20_000_000,
  taxa_bruta_anual: '0.11',
  isenta: false,
  aplicada_em: '2026-01-10',
  resgate_previsto: '2027-02-10',
  fgc: true,
  ...extra,
})
const recebimento = (id: string, extra: Partial<Recebimento> = {}): Recebimento => ({
  id,
  dono: 'Teste',
  valor: 500_000,
  mes_previsto: '2027-05',
  mes_novo: null,
  certo: true,
  recebido: false,
  descricao: `Entrada ${id}`,
  ...extra,
})
const negocio = (id: string, extra: Partial<Negocio> = {}): Negocio => ({
  id,
  nome: `Negócio ${id}`,
  tipo: 'emprestimo',
  minha_parte: 100,
  prazo: '2027-01-15',
  volta_prevista: 12_000,
  movimentos: [{ id: 'm1', data: '2026-10-01', tipo: 'pus', valor: 10_000 }],
  encerrado_em: null,
  criado_em: '2026-10-01',
  ...extra,
})
function familia(extra: Partial<FuturoEntrada> = {}): FuturoEntrada {
  return {
    hoje: HOJE,
    saldo_caixa: 100_000_000,
    aplicacoes: [],
    recebimentos: [],
    compromissos: [],
    dividas: [],
    desvios: [],
    desejos: [],
    imoveis: [],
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
const agenda = (e: FuturoEntrada, extra: { negocios?: Negocio[]; hoje?: string; dias?: number } = {}) =>
  agendaDeMudancas({ e, s: futuro(e), ...extra })
// (350.000 − 42.000) × (1 − 27,5%) = 223.300 centavos de aluguel líquido.
const ALUGUEL_LIQUIDO = 223_300
const venda = (venda_mes: string, venda_valor: number) => ({ venda_mes, venda_valor })
afterEach(() => esconderValores(false))

describe('agenda de mudanças', () => {
  it('sem nada com data cadastrada a lista é vazia', () => {
    const e = familia({
      aplicacoes: [aplicacao('sem data', { resgate_previsto: null })],
      imoveis: [imovel('sem fim', { contrato_ate: null }), imovel('casa', { uso: 'mora' })],
      recebimentos: [recebimento('incerto', { certo: false }), recebimento('chegou', { recebido: true })],
    })
    expect(agenda(e, { negocios: [negocio('fechado', { encerrado_em: '2026-12-01' })] })).toEqual([])
    expect(agenda(familia())).toEqual([])
  })

  it('contrato que acaba: perde o aluguel líquido do motor, a partir do mês seguinte', () => {
    const [m, ...resto] = agenda(familia({ imoveis: [imovel('A')] }))
    expect(resto).toEqual([])
    expect([m.quando, m.tipo, m.id, m.nome]).toEqual(['2027-03', 'contrato_acaba', 'A', 'Sala A'])
    expect([m.efeitoMes, m.valorUnico, m.dentroDoAviso]).toEqual([-ALUGUEL_LIQUIDO, null, true])
    expect(m.oQueDecidir).toBe('renovar o contrato')
  })

  it('aplicação que vence: o efeito é o rendimento líquido de um mês de 30 dias que para', () => {
    const a = aplicacao('A')
    const [m] = agenda(familia({ aplicacoes: [a] }))
    const esperado = rendimentoMes(a.saldo, '0.11', aliquotaIR(diasIR('2026-01-10', '2027-02-10')), 30)
    expect(esperado).toBeGreaterThan(0)
    expect([m.quando, m.tipo, m.nome, m.valorUnico]).toEqual(['2027-02-10', 'aplicacao_vence', 'Banco A', null])
    expect(m.efeitoMes).toBe(-esperado)
    expect(m.oQueDecidir).toBe('escolher onde reaplicar')
  })

  it('aplicação com destino na taxa da família: o efeito é a troca de taxa, não a perda toda', () => {
    const parada = agenda(familia({ aplicacoes: [aplicacao('A')] }))[0]
    const renovada = agenda(familia({ aplicacoes: [aplicacao('A', { destino_no_vencimento: 'referencia_familia' })] }))
    const naFamilia = rendimentoMes(20_000_000, '0.11', '0.225', 30)
    expect(renovada[0].efeitoMes).toBe(naFamilia + parada.efeitoMes!)
  })

  it('efeito que não dá para calcular fica null, nunca zero', () => {
    const e = familia({
      aplicacoes: [
        aplicacao('zerada', { taxa_bruta_anual: '0' }),
        aplicacao('sem taxa', { taxa_bruta_anual: undefined }),
        aplicacao('data ruim', { aplicada_em: 'undefined' }),
        aplicacao('ao contrário', { aplicada_em: '2027-06-01' }),
        aplicacao('sem ano', { resgate_previsto: '2030-01-10', destino_no_vencimento: 'referencia_familia' }),
      ],
      recebimentos: [recebimento('R')],
    })
    // O motor recusa aplicação com data torta; a agenda recebe a saída de um plano limpo e não pode quebrar.
    const negocios = [negocio('N'), negocio('sem volta', { volta_prevista: null })]
    const lista = agendaDeMudancas({ e, s: futuro(familia()), negocios })
    expect(lista).toHaveLength(8)
    for (const m of lista) {
      expect(m.efeitoMes).toBeNull()
      expect(m.motivoSemEfeito).toBeTruthy()
      expect(fraseDaMudanca(m)).toContain('não dá para calcular o efeito por mês')
    }
    expect(lista.find(m => m.id === 'sem volta')!.valorUnico).toBeNull()
  })

  it('venda marcada: entra o valor da venda e para o aluguel que havia', () => {
    const e = familia({
      imoveis: [
        imovel('alugado', { contrato_ate: '2028-12', ...venda('2027-08', 60_000_000), venda_contrato: true }),
        imovel('vazio', { uso: 'parado', aluguel_bruto: 0, tem_contrato: false, ...venda('2027-09', 40_000_000) }),
      ],
    })
    const lista = agenda(e)
    // O contrato do alugado acabaria depois da venda fechada: só a venda entra.
    expect(lista.map(m => [m.quando, m.tipo, m.id, m.efeitoMes, m.valorUnico])).toEqual([
      ['2027-08', 'venda_marcada', 'alugado', -ALUGUEL_LIQUIDO, 60_000_000],
      ['2027-09', 'venda_marcada', 'vazio', 0, 40_000_000],
    ])
    expect(lista.map(m => m.oQueDecidir).join(' | ')).toBe(
      'escolher onde aplicar o dinheiro da venda | fechar o contrato da venda',
    )
  })

  it('dinheiro emprestado: só a data e o que ainda falta voltar, em centavos', () => {
    const voltouParte = negocio('N', {
      movimentos: [
        { id: 'm1', data: '2026-10-01', tipo: 'pus', valor: 10_000 },
        { id: 'm2', data: '2026-12-01', tipo: 'voltou', valor: 4_500.5 },
      ],
    })
    const lista = agenda(familia(), { negocios: [voltouParte, negocio('atrasado', { prazo: '2026-12-22' })] })
    expect(lista).toHaveLength(1)
    expect(lista[0]).toMatchObject({ quando: '2027-01-15', tipo: 'dinheiro_volta', efeitoMes: null })
    expect(lista[0].valorUnico).toBe(749_950)
  })

  it('recebimento: valor único no mês novo; atrasado e repetição mensal ficam de fora', () => {
    const e = familia({
      recebimentos: [
        recebimento('R', { mes_novo: '2027-07' }),
        recebimento('atrasado', { mes_previsto: '2026-11' }),
        recebimento('salario@2027-02', { mes_previsto: '2027-02' }),
      ],
    })
    expect(agenda(e).map(m => [m.quando, m.id, m.valorUnico, m.efeitoMes])).toEqual([['2027-07', 'R', 500_000, null]])
  })

  it('ordena por data, misturando dia e mês (mês conta pelo dia 1º)', () => {
    const e = familia({
      imoveis: [imovel('I', { contrato_ate: '2027-02' })],
      aplicacoes: [aplicacao('A2', { resgate_previsto: '2027-02-01' }), aplicacao('A1')],
      recebimentos: [recebimento('R', { mes_previsto: '2026-12' })],
    })
    const lista = agenda(e, { negocios: [negocio('N')] })
    expect(lista.map(m => `${m.quando} ${m.id}`).join(' | ')).toBe(
      '2026-12 R | 2027-01-15 N | 2027-02-01 A2 | 2027-02 I | 2027-02-10 A1',
    )
  })

  it('janela de 90 dias: dentro, exatamente no limite e fora', () => {
    const e = familia({
      aplicacoes: [
        aplicacao('hoje', { resgate_previsto: HOJE }),
        aplicacao('limite', { resgate_previsto: '2027-03-23' }),
        aplicacao('fora', { resgate_previsto: '2027-03-24' }),
        aplicacao('ontem', { resgate_previsto: '2026-12-22' }),
      ],
      imoveis: [imovel('marco', { contrato_ate: '2027-03' }), imovel('abril', { contrato_ate: '2027-04' })],
    })
    const lista = agenda(e)
    expect(lista.map(m => `${m.id}:${m.dentroDoAviso}`).join(' ')).toBe(
      'hoje:true marco:true limite:true fora:false abril:false',
    )
    expect(proximasMudancas(lista).map(m => m.id)).toEqual(['hoje', 'marco', 'limite'])
  })

  it('aceita outro hoje e outro tamanho de aviso', () => {
    const e = familia({ aplicacoes: [aplicacao('A')] })
    expect(agenda(e, { dias: 10 })[0].dentroDoAviso).toBe(false)
    expect(agenda(e, { dias: 10, hoje: '2027-01-31' })[0].dentroDoAviso).toBe(true)
    expect(agenda(e, { hoje: '2027-02-11' })).toEqual([])
  })

  it('não altera a entrada recebida', () => {
    const e = familia({ imoveis: [imovel('A')], aplicacoes: [aplicacao('A')], recebimentos: [recebimento('R')] })
    const antes = structuredClone(e)
    agenda(e, { negocios: [negocio('N')] })
    expect(e).toEqual(antes)
  })
})

describe('frase da mudança', () => {
  const mudanca = (extra: Partial<Mudanca>): Mudanca => ({
    quando: '2027-03',
    tipo: 'contrato_acaba',
    id: 'x',
    nome: 'Sala A',
    efeitoMes: -ALUGUEL_LIQUIDO,
    valorUnico: null,
    dentroDoAviso: true,
    oQueDecidir: 'renovar o contrato',
    ...extra,
  })

  it('mês curto com ano inteiro e reais inteiros; com dia no cadastro, a data completa', () => {
    expect(fraseDaMudanca(mudanca({}))).toBe(
      'Em mar/2027 acaba o contrato de Sala A: menos R$\u00a02.233 por mês se não renovar.',
    )
    expect(fraseDaMudanca(mudanca({ quando: '2027-02-10', tipo: 'aplicacao_vence', nome: 'Banco A' }))).toBe(
      'No dia 10/02/2027 vence a aplicação de Banco A: menos R$\u00a02.233 por mês se ficar parada.',
    )
  })

  it('venda: valor único e o aluguel que para; sem aluguel, diz que a renda não muda', () => {
    const vendida = mudanca({ tipo: 'venda_marcada', valorUnico: 60_000_000 })
    expect(fraseDaMudanca(vendida)).toBe(
      'Em mar/2027 está marcada a venda de Sala A: entra R$\u00a0600.000 de uma vez; menos R$\u00a02.233 por mês.',
    )
    expect(fraseDaMudanca({ ...vendida, efeitoMes: 0 })).toBe(
      'Em mar/2027 está marcada a venda de Sala A: entra R$\u00a0600.000 de uma vez; a renda do mês não muda.',
    )
  })

  it('efeito null vira "não dá para calcular", nunca R$ 0; efeito positivo diz "mais"', () => {
    const entrada = mudanca({ tipo: 'recebimento', nome: 'Entrada R', efeitoMes: null, valorUnico: 500_000 })
    expect(fraseDaMudanca(entrada)).toBe(
      'Em mar/2027 está previsto o recebimento Entrada R: entra R$\u00a05.000 de uma vez; não dá para calcular o efeito por mês.',
    )
    expect(fraseDaMudanca(mudanca({ tipo: 'dinheiro_volta', efeitoMes: null }))).not.toContain('R$')
    const positivo = mudanca({ tipo: 'aplicacao_vence', efeitoMes: 12_345 })
    expect(fraseDaMudanca(positivo)).toContain('mais R$\u00a0123 por mês')
  })

  it('com o olho fechado some o nome e o valor', () => {
    esconderValores(true)
    expect(fraseDaMudanca(mudanca({}))).toBe(
      'Em mar/2027 acaba o contrato de •••: menos R$\u00a0••• por mês se não renovar.',
    )
  })
})
