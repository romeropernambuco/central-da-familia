import { beforeEach, describe, expect, it } from 'vitest'
import { arrumarDesejo, mesesComOsDoDesejo } from '../lib/edicaoDoDesejo'
import { colunasDoDesejo } from './desejosNoBanco'
import { apiExemplo, exemploComo, reiniciarExemplo } from './exemplo'
import { desfazer } from './desfazer'
import { protegerApi } from './protegida'
import type { Api, DesejoTela, NovoDesejo } from './tipos'

const sofa: NovoDesejo = {
  nome: ' Sofá ',
  valor: 1200.5,
  mes: '2027-03',
  volta_de: 'nada',
  volta: 99,
  volta_mes: '2027-09',
  antecipado: 10,
  volta_certa: true,
}

describe('desejo no formato do banco', () => {
  it('sem volta, o banco recebe tudo da volta vazio', () => {
    expect(colunasDoDesejo(sofa)).toEqual({
      nome: 'Sofá',
      valor_centavos: 120050,
      mes: '2027-03-01',
      volta_de: 'nada',
      volta_centavos: 0,
      volta_mes: null,
      antecipado_centavos: null,
      volta_certa: false,
    })
  })

  it('contrato adiantado leva a volta, o mês e o adiantado', () => {
    expect(colunasDoDesejo({ ...sofa, volta_de: 'contrato', volta: 50, antecipado: 40.1 })).toMatchObject({
      volta_centavos: 5000,
      volta_mes: '2027-09-01',
      antecipado_centavos: 4010,
      volta_certa: true,
    })
  })

  it('mudar só o mês não regrava mais nada', () => {
    expect(colunasDoDesejo({ mes: '2027-10' })).toEqual({ mes: '2027-10-01' })
    expect(colunasDoDesejo({})).toEqual({})
  })

  it('o campo de mês guarda o mês que o desejo já usa', () => {
    expect(mesesComOsDoDesejo(['2027-01', '2027-02'], '2031-05', null, '2027-02')).toEqual([
      '2027-01',
      '2027-02',
      '2031-05',
    ])
  })
})

describe('mudar um desejo', () => {
  beforeEach(() => reiniciarExemplo())
  const F = 'fam-silva'
  const ler = async (id: string) => (await apiExemplo.desejos!(F)).find(d => d.id === id)!

  it('no exemplo, muda o mês e o plano de 2029 usa o mês novo', async () => {
    const id = await apiExemplo.desejoCriar!(F, sofa)
    await apiExemplo.desejoMudar!(F, id, { mes: '2027-10' })
    expect(await ler(id)).toMatchObject({ nome: 'Sofá', valor: 1200.5, mes: '2027-10', situacao: 'pensando' })
    const noPlano = (await apiExemplo.futuroEntradas!(F)).entrada!.desejos.find(d => d.id === id)!
    expect(noPlano.mes.slice(0, 7)).toBe('2027-10')
  })

  it('edição inválida não grava pela metade', async () => {
    const id = await apiExemplo.desejoCriar!(F, sofa)
    const antes = await ler(id)
    await expect(apiExemplo.desejoMudar!(F, id, { ...sofa, nome: 'Outro', valor: 0 })).rejects.toThrow('maior que zero')
    expect(await ler(id)).toEqual(antes)
  })

  it('quem não é dono não muda o mês nem o valor', async () => {
    const id = await apiExemplo.desejoCriar!(F, sofa)
    exemploComo('bruno')
    await expect(apiExemplo.desejoMudar!(F, id, { mes: '2027-10' })).rejects.toThrow(/só .* muda/)
  })

  /** Banco de mentira, na memória: guarda como a tabela guardaria. */
  function bancoDeMentira() {
    let linha = { ...arrumarDesejo(sofa), id: 'd', dono_membro: 'm', dono_nome: null, meu: true } as DesejoTela
    linha.situacao = 'pensando'
    const api = protegerApi({
      ...apiExemplo,
      modo: 'real',
      desejos: async () => [{ ...linha }],
      desejoMudar: async (_f, _id, m) => {
        linha = { ...linha, ...arrumarDesejo(m) }
      },
    } as Api)
    return { api, ler: () => linha, porFora: (m: Partial<DesejoTela>) => (linha = { ...linha, ...m }) }
  }

  it('Desfazer devolve o nome, o valor e o mês de antes', async () => {
    const b = bancoDeMentira()
    const antes = b.ler()
    await b.api.desejoMudar!('f', 'd', { ...sofa, nome: ' Sofá novo ', valor: 3000, mes: '2027-10' })
    expect(b.ler()).toMatchObject({ nome: 'Sofá novo', valor: 3000, mes: '2027-10' })
    expect(await desfazer.executar()).toBe(true)
    expect(b.ler()).toEqual(antes)
  })

  it('Desfazer não passa por cima do que outra pessoa mudou depois', async () => {
    const b = bancoDeMentira()
    await b.api.desejoMudar!('f', 'd', { mes: '2027-10' })
    b.porFora({ mes: '2027-12' })
    expect(await desfazer.executar()).toBe(false)
    expect(b.ler().mes).toBe('2027-12')
  })
})
