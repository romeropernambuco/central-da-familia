import { afterEach, expect, it } from 'vitest'
import { gerarCopia, validarCopia } from './backup'
import { apiExemplo, reiniciarExemplo } from '../api/exemplo'
import type { Api } from '../api/tipos'

afterEach(() => reiniciarExemplo())

// A cópia de segurança no caminho do banco real. Os outros testes da cópia usam os dados de exemplo, que têm
// leitura própria; por isso este caminho nunca tinha sido exercitado.
// O formato abaixo é o que produto.exportar_familia devolve (banco/migracoes/20261122081437): as configurações
// vêm como LISTA de linhas (chave, valor, quando e quem). Tudo aqui é inventado.
const F = 'familia-inventada'
const linhasDeConfig = [
  {
    familia_id: F,
    chave: 'casa_folha',
    valor: { pessoas: [{ id: 'a1', nome: 'Assessora Inventada' }], daePaga: {} },
    atualizado_em: '2026-12-01T10:00:00+00:00',
    atualizado_por: 'u1',
  },
  { familia_id: F, chave: 'rendas', valor: [], atualizado_em: '2026-12-02T10:00:00+00:00', atualizado_por: 'u2' },
]
const exportado = {
  exportado_em: '2026-12-24T12:00:00+00:00',
  formato: 'Central da Familia v1',
  familia: { id: F, nome: 'Família Inventada' },
  membros: [{ id: 'm1', familia_id: F, user_id: 'u1', papel: 'casal', nome: 'Pessoa Um', ativo: true }],
  envelopes: [{ id: 'e1', familia_id: F, nome: 'Mercado' }],
  limites_mes: [],
  cartoes: [{ id: 'c1', familia_id: F, nome: 'Cartão Inventado' }],
  lancamentos: [
    { id: 'l1', familia_id: F, envelope_id: 'e1', cartao_id: null, valor: 12.5, data: '2026-12-20', descricao: 'Pão' },
  ],
  negocios: [],
  negocio_movimentos: [],
  aluguel_imovel: [],
  aluguel_recebimentos: [],
  aluguel_despesas: [],
  // linhas como o banco manda: valor em centavos, e o que está na lixeira vem junto
  imoveis: [
    { id: 'i1', familia_id: F, apelido: 'Apartamento Inventado', valor_centavos: 100000, apagado_em: null },
    {
      id: 'i2',
      familia_id: F,
      apelido: 'Casa Apagada',
      valor_centavos: 200000,
      apagado_em: '2026-12-10T10:00:00+00:00',
    },
  ],
  desejos: [
    { id: 'd1', familia_id: F, nome: 'Desejo inventado', valor_centavos: 5000, apagado_em: null },
    { id: 'd2', familia_id: F, nome: 'Desejo apagado', valor_centavos: 7000, apagado_em: '2026-12-11T10:00:00+00:00' },
  ],
  recebimentos: [{ id: 'r1', familia_id: F, descricao: 'Salário inventado', valor_centavos: 10000, apagado_em: null }],
  objetivo: null,
  objetivo_historico: [],
  saldos_conta: [],
  etiquetas: [],
  lancamento_etiquetas: [],
  config: linhasDeConfig,
  eventos: [],
  codigos_equipe: [],
  uso_da_ia: [],
}
type ComPessoas = { membros: (familia: string) => Promise<unknown[]> }
function bancoReal(casaFolha: unknown = linhasDeConfig[0].valor, config: unknown = linhasDeConfig): Api {
  const api = {
    modo: 'real',
    exportarFamilia: async () => JSON.parse(JSON.stringify({ ...exportado, config })),
    cartoes: async () => [{ id: 'c1', nome: 'Cartão Inventado' }],
    guardadoHoje: async () => ({ aplicacoes: [{ id: 'ap1', nome: 'Aplicação Inventada' }] }),
    // como na API do banco real, estas três leem as pessoas da família pela própria API ("this")
    async imoveis(this: ComPessoas, familia: string) {
      await this.membros(familia)
      return [{ id: 'i1', apelido: 'Apartamento Inventado', valor: 1000 }]
    },
    async recebimentos(this: ComPessoas, familia: string) {
      await this.membros(familia)
      return [{ id: 'r1', descricao: 'Salário inventado', valor: 100 }]
    },
    async desejos(this: ComPessoas, familia: string) {
      await this.membros(familia)
      return [{ id: 'd1', nome: 'Desejo inventado', valor: 50 }]
    },
    membros: async () => [{ id: 'm1', nome: 'Pessoa Um' }],
    config: async (_f: string, chave: string, padrao: unknown) => (chave === 'casa_folha' ? casaFolha : padrao),
    objetivo: async () => ({ parametros: null, historico: [], focus: [] }),
  }
  return api as unknown as Api
}

it('a cópia do banco real passa na conferência e pode ser baixada', async () => {
  const copia = await gerarCopia(bancoReal(), F)
  expect(() => validarCopia(JSON.stringify(copia))).not.toThrow()
})

it('as configurações ficam por chave e as linhas do banco seguem inteiras na cópia', async () => {
  const { dados } = await gerarCopia(bancoReal(), F)
  expect(dados.config).toEqual({ casa_folha: linhasDeConfig[0].valor, rendas: [] })
  // o que é trocado pela forma da tela segue também como o banco mandou: quem mudou e quando não se perdem
  const doBanco = dados.do_banco as Record<string, unknown>
  expect(doBanco.config).toEqual(linhasDeConfig)
  expect(doBanco.cartoes).toEqual(exportado.cartoes)
  expect(dados.cartoes).toEqual([{ id: 'c1', nome: 'Cartão Inventado' }])
  // imóvel e desejo que estão na lixeira não aparecem na forma da tela: só não se perdem porque seguem aqui
  expect(doBanco.imoveis).toEqual(exportado.imoveis)
  expect(doBanco.desejos).toEqual(exportado.desejos)
  expect(dados.imoveis).toEqual([{ id: 'i1', apelido: 'Apartamento Inventado', valor: 1000 }])
  expect(dados.desejos).toEqual([{ id: 'd1', nome: 'Desejo inventado', valor: 50 }])
  // o resto do que o banco exporta continua na cópia
  expect(dados.recebimentos).toEqual(exportado.recebimentos)
  expect(dados.lancamentos).toEqual(exportado.lancamentos)
  expect(dados.negocios).toEqual([])
  expect(dados.envelopes).toEqual(exportado.envelopes)
})

it('configuração fora do esperado cancela a cópia com aviso, em vez de sumir calada', async () => {
  const linha = linhasDeConfig[0]
  await expect(gerarCopia(bancoReal(undefined, [{ ...linha, chave: null }]), F)).rejects.toThrow(/sem nome válido/)
  await expect(gerarCopia(bancoReal(undefined, [{ ...linha, chave: '__proto__' }]), F)).rejects.toThrow(
    /sem nome válido/,
  )
  await expect(gerarCopia(bancoReal(undefined, [linha, linha]), F)).rejects.toThrow(/duas vezes/)
  await expect(gerarCopia(bancoReal(undefined, [null]), F)).rejects.toThrow(/sem nome válido/)
})

it('a cópia dos dados de exemplo continua igual, sem a parte do banco', async () => {
  const { dados } = await gerarCopia(apiExemplo, 'fam-silva')
  expect(dados.do_banco).toBeUndefined()
  expect(dados).toEqual(await apiExemplo.backupLer!('fam-silva'))
})

it('casa sem lista de assessores não derruba a cópia', async () => {
  const copia = await gerarCopia(bancoReal({ daePaga: {} }), F)
  expect(copia.dados.assessores).toEqual([])
  expect(() => validarCopia(JSON.stringify(copia))).not.toThrow()
})
