// O conferidor de cópia lê um arquivo baixado da Central e só conta. Tudo aqui é inventado.
// @ts-expect-error Node usado somente no teste
import { execFileSync } from 'node:child_process'
// @ts-expect-error Node usado somente no teste
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
// @ts-expect-error Node usado somente no teste
import { tmpdir } from 'node:os'
// @ts-expect-error Node usado somente no teste
import { join } from 'node:path'
import { afterEach, expect, it } from 'vitest'
import { gerarCopia } from './app/backup'
import { apiExemplo, reiniciarExemplo } from './api/exemplo'
// @ts-expect-error: roteiro em JS puro, fora do app
import { resumirCopia, frasesDaCopia } from '../scripts/conferir-copia.mjs'

afterEach(() => reiniciarExemplo())

const HOJE = '2026-12-24T12:00:00.000Z'
const SEGREDOS = ['NOME-SECRETO', 'DESCRICAO-SECRETA', 'BANCO-SECRETO', '98765.43', '98765,43', '98.765']
const gasto = (id: string, data: string, apagado = false) => ({
  id,
  envelope_id: 'e1',
  valor: 98765.43,
  data,
  descricao: 'DESCRICAO-SECRETA',
  ...(apagado ? { apagado_em: '2026-12-20T10:00:00+00:00' } : {}),
})
const copiaDeSeguranca = {
  formato: 'central-da-familia',
  versaoFormato: 1,
  versaoApp: '0.1.0',
  data: '2026-12-21T09:00:00.000Z',
  dados: {
    lancamentos: [gasto('l1', '2026-11-30'), gasto('l2', '2026-12-05'), gasto('l3', '2026-12-06', true)],
    cartoes: [
      { id: 'c1', nome: 'NOME-SECRETO' },
      { id: 'c2', nome: 'NOME-SECRETO' },
    ],
    aplicacoes: [{ id: 'a1', nome: 'NOME-SECRETO', banco: 'BANCO-SECRETO', saldo: 98765.43 }],
    receitas: [],
    desejos: [{ id: 'd1', nome: 'NOME-SECRETO', valor: 98765.43 }],
    pessoas: [{ id: 'p1', nome: 'NOME-SECRETO' }],
    assessores: [],
    config: { casa_folha: { pessoas: [{ id: 'x', nome: 'NOME-SECRETO' }] }, rendas: [] },
    parametros: { parametros: null },
    'NOME-SECRETO': [1, 2, 3],
  },
}
const baixarDados = {
  exportado_em: '2026-12-24T08:00:00+00:00',
  formato: 'Central da Familia v1',
  familia: { id: 'f1', nome: 'NOME-SECRETO' },
  membros: [{ id: 'm1', nome: 'NOME-SECRETO' }],
  envelopes: [{ id: 'e1', nome: 'NOME-SECRETO' }],
  cartoes: [],
  lancamentos: [gasto('l1', '2026-12-10')],
  guardado_aplicacoes: [{ id: 'a1', nome: 'NOME-SECRETO' }],
  recebimentos: [{ id: 'r1', descricao: 'DESCRICAO-SECRETA', valor_centavos: 9876543 }],
  desejos: [],
  imoveis: [{ id: 'i1', apelido: 'NOME-SECRETO' }],
  config: [{ chave: 'rendas', valor: [] }],
  objetivo: null,
}
const partes = (r: { partes: { rotulo: string; itens?: number }[] }) =>
  Object.fromEntries(r.partes.map(p => [p.rotulo, p.itens]))
const frases = (arquivo: unknown, hoje = HOJE): string =>
  frasesDaCopia(resumirCopia(JSON.stringify(arquivo), hoje)).join('\n')

it('conta as partes da cópia de segurança e diz o que falta', () => {
  const r = resumirCopia(JSON.stringify(copiaDeSeguranca), HOJE)
  expect(r.tipo).toBe('cópia de segurança')
  expect(r.dias).toBe(3)
  expect(partes(r)).toMatchObject({
    'gastos anotados': 3,
    cartões: 2,
    aplicações: 1,
    recebimentos: 0,
    desejos: 1,
    'pessoas da família': 1,
    'assessores da casa': 0,
    configurações: 2,
  })
  expect(r.gastos).toEqual({ valendo: 2, naLixeira: 1, semData: 0, de: '2026-11', ate: '2026-12' })
  // parte vazia não é parte que falta; imóveis não veio no arquivo
  expect(r.faltam).toEqual(['imóveis'])
  const texto = frasesDaCopia(r).join('\n')
  expect(texto).toContain('gastos anotados: 3 (2 valendo, 1 na lixeira; de 11/2026 a 12/2026)')
  expect(texto).toContain('- objetivo e parâmetros: tem')
  expect(texto).toContain('FALTA no arquivo: imóveis.')
  expect(texto).toContain('de 21/12/2026 (há 3 dias)')
})

it('lê também o arquivo do Baixar dados, que usa outros nomes para as mesmas partes', () => {
  const r = resumirCopia(JSON.stringify(baixarDados), HOJE)
  expect(r.tipo).toBe('dados da família (tela Privacidade)')
  expect(partes(r)).toMatchObject({
    aplicações: 1,
    recebimentos: 1,
    'pessoas da família': 1,
    imóveis: 1,
    configurações: 1,
  })
  expect(r.faltam).toEqual([])
  // só a família conta como "outra parte": rótulo do arquivo e parte vazia (objetivo nulo) ficam de fora
  expect(r.outras).toBe(1)
  expect(frasesDaCopia(r).join('\n')).toContain('Não falta nenhuma parte principal.')
})

it('nunca mostra valor, nome nem descrição que estava no arquivo', () => {
  for (const arquivo of [copiaDeSeguranca, baixarDados]) {
    const texto = frases(arquivo)
    for (const segredo of SEGREDOS) expect(texto, segredo).not.toContain(segredo)
    expect(texto).toContain('Nenhum valor, nome ou descrição foi mostrado.')
    expect(texto).toContain('fotos de nota de compra')
  }
})

it('data estragada não faz texto do arquivo sair na resposta', () => {
  const semData = [
    { ...copiaDeSeguranca, data: '9876,54 NOME-SECRETO' },
    { ...copiaDeSeguranca, data: 98765.43 },
    { ...copiaDeSeguranca, data: undefined },
    { ...baixarDados, exportado_em: 'NOME-SECRETO 98765,43' },
  ]
  for (const arquivo of semData) {
    const texto = frases(arquivo)
    for (const segredo of [...SEGREDOS, 'NOME', '9876', 'unde']) expect(texto, segredo).not.toContain(segredo)
    expect(texto).toContain('A data do arquivo está ilegível.')
  }
  // gasto com um número qualquer no lugar da data: conta como ilegível e não entra no período
  const comGastoEstranho = {
    ...copiaDeSeguranca,
    dados: { ...copiaDeSeguranca.dados, lancamentos: [gasto('l1', '9876-5432'), gasto('l2', '2026-12-01')] },
  }
  const texto = frases(comGastoEstranho)
  expect(texto).toContain('gastos anotados: 2 (2 valendo, 0 na lixeira; de 12/2026 a 12/2026; 1 com data ilegível)')
  for (const pedaco of ['9876', '5432']) expect(texto, pedaco).not.toContain(pedaco)
})

it('mostra a lixeira de toda parte, para os dois arquivos do mesmo dia baterem', () => {
  const desejo = (id: string, apagado = false) => ({
    id,
    nome: 'NOME-SECRETO',
    ...(apagado ? { apagado_em: '2026-12-01T00:00:00+00:00' } : {}),
  })
  const arquivo = {
    ...baixarDados,
    desejos: [desejo('d1'), desejo('d2'), desejo('d3'), desejo('d4', true), desejo('d5', true)],
  }
  expect(frases(arquivo)).toContain('- desejos: 5 (3 valendo, 2 na lixeira)')
})

it('reconhece o arquivo só de uma pessoa e não cobra dele as partes da família', () => {
  const doBanco = {
    exportado_em: '2026-12-24T08:00:00+00:00',
    formato: 'Central da Familia v1 (so o meu)',
    eu: { nome: 'NOME-SECRETO' },
    envelopes: [{ id: 'e1', nome: 'NOME-SECRETO' }],
    limites_mes: [],
    lancamentos: [gasto('l1', '2026-12-10')],
    desejos: [],
  }
  // no modo de exemplo a pessoa vem com outro nome
  const doExemplo = {
    familia: 'NOME-SECRETO',
    exportado_em: HOJE,
    membro: { nome: 'NOME-SECRETO' },
    envelopes: [],
    lancamentos: [],
  }
  for (const arquivo of [doBanco, doExemplo]) {
    const r = resumirCopia(JSON.stringify(arquivo), HOJE)
    expect(r.tipo).toBe('só os dados de uma pessoa (tela Privacidade)')
    expect(r.faltam).toEqual([])
    const texto = frasesDaCopia(r).join('\n')
    expect(texto).toContain('Não serve de cópia da família.')
    expect(texto).not.toContain('FALTA')
    for (const segredo of SEGREDOS) expect(texto, segredo).not.toContain(segredo)
  }
})

it('na cópia de segurança, cobra o mesmo que o app cobra para aceitar o arquivo', () => {
  const dados: Record<string, unknown> = { ...copiaDeSeguranca.dados, cartoes: {} }
  delete dados.parametros
  delete dados.assessores
  const r = resumirCopia(JSON.stringify({ ...copiaDeSeguranca, versaoFormato: 2, dados }), HOJE)
  expect(r.faltam).toEqual(['cartões', 'imóveis', 'assessores da casa', 'objetivo e parâmetros'])
  expect(frasesDaCopia(r).join('\n')).toContain('Este arquivo é de outra versão da cópia. O app pode recusar.')
})

it('a cópia que o app gera com os dados de exemplo passa sem nada faltando', async () => {
  const copia = await gerarCopia(apiExemplo, 'fam-silva')
  const r = resumirCopia(JSON.stringify(copia), copia.data)
  expect(r.tipo).toBe('cópia de segurança')
  expect(r.faltam).toEqual([])
  expect(r.dias).toBe(0)
  expect(r.outraVersao).toBe(false)
})

it('conta os dias pelo relógio de Recife, e data no futuro não vira "hoje"', () => {
  // feita às 20h30 de Recife do dia 24 e conferida às 22h do mesmo dia (no relógio mundial já é dia 25)
  const feita = { ...copiaDeSeguranca, data: '2026-12-24T23:30:00.000Z' }
  const r = resumirCopia(JSON.stringify(feita), '2026-12-25T01:00:00.000Z')
  expect(r.feitaEm).toBe('2026-12-24')
  expect(frasesDaCopia(r)[0]).toBe('Arquivo: cópia de segurança, de 24/12/2026 (hoje).')
  const futura = { ...copiaDeSeguranca, data: '2027-01-10T12:00:00.000Z' }
  expect(frases(futura)).toContain('de 10/01/2027 (data no futuro)')
})

it('avisa quando o arquivo já tem mais de uma semana', () => {
  expect(frases({ ...copiaDeSeguranca, data: '2026-12-10T09:00:00.000Z' })).toContain('mais de uma semana')
  expect(frases(copiaDeSeguranca)).not.toContain('mais de uma semana')
})

it('recusa com frase simples o arquivo cortado e o arquivo que não é da Central', () => {
  const inteiro = JSON.stringify(copiaDeSeguranca)
  expect(() => resumirCopia(inteiro.slice(0, inteiro.length / 2), HOJE)).toThrow(/não é uma cópia inteira/)
  for (const texto of [
    'null',
    '5',
    '"texto"',
    '[]',
    '{}',
    '{"qualquer":"coisa"}',
    '{"formato":"central-da-familia","dados":[]}',
    '{"exportado_em":"2026-12-24","lancamentos":{}}',
  ])
    expect(() => resumirCopia(texto, HOJE), texto).toThrow(/não é uma cópia da Central/)
})

it('parte em formato estranho vira "falta", nunca erro de programa', () => {
  const dados = { ...copiaDeSeguranca.dados, lancamentos: 'x', desejos: [null, 7, { id: 'd1' }] }
  const r = resumirCopia(JSON.stringify({ ...copiaDeSeguranca, dados }), HOJE)
  expect(r.faltam).toEqual(['gastos anotados', 'imóveis'])
  expect(partes(r).desejos).toBe(3)
  expect(r.gastos).toEqual({ valendo: 0, naLixeira: 0, semData: 0, de: null, ate: null })
})

it('roda pela linha de comando, com espaço no caminho, e responde em frase simples quando não dá', () => {
  const pasta: string = mkdtempSync(join(tmpdir(), 'conferir copia '))
  const rodar = (alvo: string): string => {
    try {
      return execFileSync('node', ['scripts/conferir-copia.mjs', alvo], { encoding: 'utf8', stdio: 'pipe' })
    } catch (e) {
      return 'ERRO: ' + String((e as { stderr?: unknown }).stderr)
    }
  }
  try {
    const arquivo = join(pasta, 'copia inventada.json')
    writeFileSync(arquivo, JSON.stringify(copiaDeSeguranca))
    expect(rodar(arquivo)).toContain('Arquivo: cópia de segurança, de 21/12/2026')
    expect(rodar(pasta)).toBe('ERRO: Não consegui abrir esse arquivo. Confira se é um arquivo e não uma pasta.\n')
    expect(rodar(join(pasta, 'nao-existe.json'))).toBe('ERRO: Não achei o arquivo nesse caminho.\n')
  } finally {
    rmSync(pasta, { recursive: true, force: true })
  }
}, 60000)
