// Compra da assessora com valor, correção em 7 dias e histórico (pedido do dono, 20/12). Família de EXEMPLO.
// O mesmo, papel por papel, no banco de teste: banco/rascunhos-para-revisao/C_teste.sql (24 de 24).
import { afterEach, describe, expect, it, vi } from 'vitest'
import { apiExemplo, exemploComo, reiniciarExemplo } from './api/exemplo'
import { esconderValores } from './lib/olho'
import { fraseDaMudanca } from './telas/lancamentos/Lancamentos'

const F = 'fam-silva'
const em = (dia: string, hora = 10) => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(`${dia}T${String(hora).padStart(2, '0')}:00:00-03:00`))
}
afterEach(() => {
  vi.useRealTimers()
  esconderValores(false)
})
const tudo = (x: unknown) => JSON.stringify(x)

describe('compra da assessora: valor, Suas compras e Corrigir', () => {
  it('ela anota com valor, vê só a dela com o valor dela e corrige; o casal vê o gasto e o histórico', async () => {
    em('2026-12-16')
    reiniciarExemplo()
    exemploComo('equipe')
    await apiExemplo.anotarCompraEquipe!(F, { tipo: 'casa', nome: 'Detergente', valor: 45.9, foto: 'exemplo' })
    let minhas = await apiExemplo.minhasComprasEquipe!(F)
    expect(minhas).toHaveLength(1)
    expect(minhas[0]).toMatchObject({ nome: 'Detergente', valor: 45.9, tem_nota: true, corrigido: false })
    expect(minhas[0].pode_corrigir).toBe(true)
    // o resumo da Casa continua sem valor nenhum
    const casa = await apiExemplo.casaDaEquipe(F)
    expect(tudo(casa)).not.toMatch(/R\$|"valor"|45\.9/)
    expect(casa.comprado.some(c => c.nome === 'Detergente')).toBe(true)
    // ela não abre o histórico
    await expect(apiExemplo.historicoGasto!(F, minhas[0].id)).rejects.toThrow(/Só o casal/)
    await apiExemplo.corrigirCompraEquipe!(F, minhas[0].id, { valor: 49.9 })
    minhas = await apiExemplo.minhasComprasEquipe!(F)
    expect(minhas[0]).toMatchObject({ valor: 49.9, corrigido: true })

    exemploComo('ana')
    const gastos = await apiExemplo.lancamentos(F, '2026-12')
    const g = gastos.find(l => l.descricao === 'Detergente')!
    expect(g.valor).toBe(49.9)
    expect(g.corrigido).toBe(true)
    expect(g.meu).toBe(false)
    const h = await apiExemplo.historicoGasto!(F, g.id)
    expect(h.map(x => x.acao)).toEqual(['criou', 'mudou'])
    expect(h[1]).toMatchObject({ quem: 'Carla', antes: { valor: 45.9 }, depois: { valor: 49.9 } })
    expect(fraseDaMudanca(h[1])).toBe('Carla corrigiu de R$\u00a045,90 para R$\u00a049,90')
    // o casal não usa o Corrigir da assessora numa compra que não é dele
    await expect(apiExemplo.corrigirCompraEquipe!(F, g.id, { valor: 1 })).rejects.toThrow(/Só quem anotou/)
  })

  it('sem valor não anota; depois de 7 dias ela não corrige mais', async () => {
    em('2026-12-10')
    reiniciarExemplo()
    exemploComo('equipe')
    await expect(apiExemplo.anotarCompraEquipe!(F, { tipo: 'casa', nome: 'Sabão', valor: 0 })).rejects.toThrow(
      /Escreva quanto custou/,
    )
    await apiExemplo.anotarCompraEquipe!(F, { tipo: 'casa', nome: 'Sabão', valor: 12 })
    const [c] = await apiExemplo.minhasComprasEquipe!(F)
    em('2026-12-18')
    const [depois] = await apiExemplo.minhasComprasEquipe!(F)
    expect(depois.pode_corrigir).toBe(false)
    await expect(apiExemplo.corrigirCompraEquipe!(F, c.id, { valor: 21 })).rejects.toThrow(/Passou de 7 dias/)
  })

  it('a assessora não vê no resumo da Casa o nome das compras do casal; o casal continua vendo', async () => {
    em('2026-12-16')
    reiniciarExemplo()
    exemploComo('ana')
    const env = (await apiExemplo.resumoHoje(F)).envelopes.find(e => e.casa)!
    await apiExemplo.lancar({
      familia: F,
      envelope: env.id,
      valor: 300,
      data: '2026-12-16',
      descricao: 'Presente escondido',
      chave: 'chave-teste-presente',
    })
    expect((await apiExemplo.casaDaEquipe(F)).comprado.some(c => c.nome === 'Presente escondido')).toBe(true)
    exemploComo('equipe')
    expect((await apiExemplo.casaDaEquipe(F)).comprado.some(c => c.nome === 'Presente escondido')).toBe(false)
    expect(await apiExemplo.minhasComprasEquipe!(F)).toEqual([])
  })

  it('olho fechado: o histórico não mostra valor', () => {
    esconderValores(true)
    const frase = fraseDaMudanca({
      acao: 'mudou',
      quando: '2026-12-16T13:00:00Z',
      quem: 'Carla',
      antes: { valor: 45.9, descricao: 'Detergente' },
      depois: { valor: 49.9, descricao: 'Detergente' },
    })
    expect(frase).not.toMatch(/45|49/)
  })
})
