import { describe, expect, it } from 'vitest'
import { situacaoDoLimite, TEXTO_DO_LIMITE } from './limite'
import { estacoesDoOrcamento } from './estacoes'
import { normalizaResumo } from '../../api/normaliza'
import { camposAusentes } from '../../lib/resumo/contrato'

// 20/12: sem limite no mês, zero de verdade e resposta incompleta são coisas diferentes. Dados fictícios, no formato
// que produto._resumo manda (migração 07 + f_03): sem limite, livre e hoje vêm nulos e sem_limite = true.
const envBanco = (o: Record<string, unknown>) => ({
  id: 'e-ana',
  nome: 'Ana',
  regra: 'mensal',
  casa: false,
  limite_base: 1500,
  limite_mes: 1500,
  gasto_mes: 1500,
  livre: 0,
  hoje: 0,
  colchao: 0,
  sem_limite: false,
  ...o,
})
const lido = (e: Record<string, unknown>) =>
  normalizaResumo({ pode_gastar_hoje: 0, livre_mes: 0, colchao: 0, dias_restantes: 12, envelopes: [e] }).envelopes[0]

describe('Limite do mês: sem limite, zero de verdade ou indisponível', () => {
  it('o banco avisa sem_limite: é sem limite, mesmo com livre virando 0 na leitura', () => {
    const e = lido(
      envBanco({ limite_base: 0, limite_mes: 0, gasto_mes: 120, livre: null, hoje: null, sem_limite: true }),
    )
    expect(e.livre).toBe(0)
    expect(situacaoDoLimite(e, camposAusentes(e))).toBe('sem_limite')
  })
  it('limite gasto até o fim: R$ 0 de verdade continua com limite (e o 0 aparece)', () => {
    const e = lido(envBanco({}))
    expect(situacaoDoLimite(e, camposAusentes(e))).toBe('com_limite')
  })
  it('livre não veio e o banco não disse que falta limite: indisponível, nunca 0', () => {
    const semCampo = lido(envBanco({ livre: undefined, sem_limite: undefined }))
    expect(situacaoDoLimite(semCampo, camposAusentes(semCampo))).toBe('indisponivel')
    const nulo = lido(envBanco({ livre: null }))
    expect(situacaoDoLimite(nulo, camposAusentes(nulo))).toBe('indisponivel')
    const texto = lido(envBanco({ livre: 'abc' }))
    expect(situacaoDoLimite(texto, camposAusentes(texto))).toBe('indisponivel')
  })
  it('só true de verdade conta como aviso do banco', () => {
    expect(situacaoDoLimite({ livre: 0, sem_limite: 'true' }, [])).toBe('com_limite')
    expect(situacaoDoLimite({ livre: 0, sem_limite: 'true' }, ['livre'])).toBe('indisponivel')
  })
  it('o modo de exemplo não manda sem_limite: segue com limite, como antes', () => {
    expect(situacaoDoLimite({ livre: -50 }, [])).toBe('com_limite')
    expect(situacaoDoLimite({ livre: 300 }, [])).toBe('com_limite')
  })
  it('as frases não levam valor nem nome (valem com o olho fechado)', () => {
    for (const s of ['sem_limite', 'indisponivel'] as const)
      for (const frase of Object.values(TEXTO_DO_LIMITE[s])) {
        expect(frase).not.toMatch(/R\$|\d/)
        expect(frase).not.toMatch('Ana')
      }
  })
})

describe('Agentes do palco sem limite', () => {
  const base = {
    oculto: false,
    meu: true,
    gastoHoje: 0,
    dia: 20,
    dentro: false,
    passa: 120,
    sobra: 0,
    comprasNoMes: 1,
    repetidas: 0,
    somaRepetidas: 0,
    anotar: () => {},
    irPara: () => {},
  }
  it('sem limite: o analista não diz "passa R$ 120" e a tesoureira não fala de sobra', () => {
    const [, an, t] = estacoesDoOrcamento({ ...base, limite: 'sem_limite' })
    expect(an.fala).toBe(TEXTO_DO_LIMITE.sem_limite.previsao)
    expect(t.fala).toBe(TEXTO_DO_LIMITE.sem_limite.sobra)
  })
  it('indisponível: as mesmas falas, com o motivo certo', () => {
    const [, an, t] = estacoesDoOrcamento({ ...base, limite: 'indisponivel' })
    expect(an.fala).toBe(TEXTO_DO_LIMITE.indisponivel.previsao)
    expect(t.fala).toBe(TEXTO_DO_LIMITE.indisponivel.sobra)
  })
  it('com limite, ou sem dizer: as falas de antes', () => {
    const [, an1, t1] = estacoesDoOrcamento({ ...base, limite: 'com_limite' })
    const [, an2, t2] = estacoesDoOrcamento(base)
    expect(an1.fala).toBe('Se continuar assim, passa R$\u00a0120 no fim do mês.')
    expect(an2.fala).toBe(an1.fala)
    expect(t1.fala).toBe('Ainda não sobrou nada este mês.')
    expect(t2.fala).toBe(t1.fala)
  })
})
