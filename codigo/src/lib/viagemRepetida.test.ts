import { expect, it } from 'vitest'
import type { ViagemPlanejada } from './viagem'
import { viagemRepetida } from './viagemRepetida'

// Viagens inventadas.
const viagem = (extra: Partial<ViagemPlanejada> = {}): ViagemPlanejada => ({
  id: 'v1',
  nome: 'Férias em Gramado',
  mes: '2027-07',
  compra: '2027-01',
  pacote: 6000,
  parcelas: 10,
  custos_la: 2000,
  desconto_vista: null,
  situacao: 'planejando',
  ...extra,
})

it('avisa quando o lugar é o mesmo e os meses são próximos', () => {
  expect(viagemRepetida({ nome: 'gramado com as crianças', mes: '2027-08', valor: 500 }, [viagem()])?.id).toBe('v1')
})

it('o mesmo lugar em outro ano é outra viagem', () => {
  expect(viagemRepetida({ nome: 'Gramado', mes: '2028-07', valor: 8000 }, [viagem()])).toBeNull()
})

it('sem o lugar no nome, compara o mês e o preço', () => {
  expect(viagemRepetida({ nome: 'Viagem de férias', mes: '2027-07', valor: 8500 }, [viagem()])?.id).toBe('v1')
  expect(viagemRepetida({ nome: 'Viagem de férias', mes: '2027-07', valor: 20000 }, [viagem()])).toBeNull()
  expect(viagemRepetida({ nome: 'Viagem de férias', mes: '2027-11', valor: 8000 }, [viagem()])).toBeNull()
})

it('o que não é viagem não vira aviso, nem com o mesmo mês e preço', () => {
  expect(viagemRepetida({ nome: 'Sofá', mes: '2027-07', valor: 8000 }, [viagem()])).toBeNull()
})

it('palavra comum não basta, e viagem feita já saiu do plano', () => {
  const natal = viagem({ nome: 'Viagem da família', mes: '2027-12' })
  expect(viagemRepetida({ nome: 'Presente da família', mes: '2027-12', valor: 8000 }, [natal])).toBeNull()
  expect(viagemRepetida({ nome: 'Gramado', mes: '2027-07', valor: 8000 }, [viagem({ situacao: 'feita' })])).toBeNull()
})
