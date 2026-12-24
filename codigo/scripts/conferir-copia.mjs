// Confere um arquivo baixado da Central sem mostrar nada de dentro dele.
// Serve para os arquivos que o app baixa: a "cópia de segurança" e o "Baixar dados" da tela Privacidade.
// Só conta: de quando é o arquivo, quantos itens há em cada parte e o que falta. Nunca escreve valor, nome ou
// descrição, e não envia nada para lugar nenhum: quem ajuda o dono confere a cópia sem ver os números da família.
// Uso, dentro da pasta codigo/:  node scripts/conferir-copia.mjs "C:\caminho\do\arquivo.json"
import { readFileSync, realpathSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

/** Cada parte em português de casa: nome na cópia de segurança, nome no "Baixar dados" e se é parte principal.
 *  A mesma parte tem nome diferente nos dois arquivos. */
const PARTES = [
  ['gastos anotados', 'lancamentos', 'lancamentos', true],
  ['limites (envelopes)', 'envelopes', 'envelopes', false],
  ['limites de cada mês', 'limites_mes', 'limites_mes', false],
  ['cartões', 'cartoes', 'cartoes', true],
  ['faturas de cartão', 'cartao_faturas', 'cartao_faturas', false],
  ['custos dos cartões', 'cartao_custos', 'cartao_custos', false],
  ['aplicações', 'aplicacoes', 'guardado_aplicacoes', true],
  ['movimentos das aplicações', 'guardado_movimentos', 'guardado_movimentos', false],
  ['saldos das contas', 'saldos_conta', 'saldos_conta', false],
  ['imóveis', 'imoveis', 'imoveis', true],
  ['contratos de aluguel', 'aluguel_imovel', 'aluguel_imovel', false],
  ['aluguéis recebidos', 'aluguel_recebimentos', 'aluguel_recebimentos', false],
  ['despesas de aluguel', 'aluguel_despesas', 'aluguel_despesas', false],
  ['recebimentos', 'receitas', 'recebimentos', true],
  ['desejos', 'desejos', 'desejos', true],
  ['pessoas da família', 'pessoas', 'membros', true],
  ['assessores da casa', 'assessores', null, true],
  ['dinheiro na rua', 'negocios', 'negocios', false],
  ['movimentos do dinheiro na rua', 'negocio_movimentos', 'negocio_movimentos', false],
  ['lembretes', 'lembretes', 'lembretes', false],
  ['diário do Escritório', 'diario_do_escritorio', 'diario_do_escritorio', false],
  ['feiras', 'feiras', 'feiras', false],
  ['etiquetas', 'etiquetas', 'etiquetas', false],
]
// rótulos do arquivo e partes que têm linha própria mais abaixo: não entram em "outras partes"
const CONHECIDAS = new Set([
  ...PARTES.flatMap(p => [p[1], p[2]]),
  'config',
  'parametros',
  'objetivo',
  'exportado_em',
  'formato',
])
const DIA = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])($|T)/
const objeto = v => !!v && typeof v === 'object' && !Array.isArray(v)
const mesBr = m => `${m.slice(5, 7)}/${m.slice(0, 4)}`
const diaBr = d => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`

/** O dia, em Recife, de uma data escrita no arquivo. Qualquer coisa que não seja uma data vira null:
 *  assim nenhum texto de dentro do arquivo é impresso por engano. */
function diaDeRecife(texto) {
  if (typeof texto !== 'string' || !DIA.test(texto)) return null
  if (texto.length === 10) return texto
  const quando = Date.parse(texto)
  if (!Number.isFinite(quando)) return null
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Recife' }).format(new Date(quando))
}
function recusa(frase) {
  return Object.assign(new Error(frase), { simples: true })
}

/** Lê o texto do arquivo e devolve só contagens. Erro com frase simples quando o arquivo não serve. */
export function resumirCopia(texto, hoje = new Date().toISOString()) {
  let arquivo
  try {
    arquivo = JSON.parse(texto)
  } catch {
    throw recusa('Este arquivo não é uma cópia inteira: não deu para ler até o fim. Baixe de novo.')
  }
  const copia = objeto(arquivo) && arquivo.formato === 'central-da-familia' && objeto(arquivo.dados)
  const baixado =
    objeto(arquivo) && !copia && typeof arquivo.exportado_em === 'string' && Array.isArray(arquivo.lancamentos)
  if (!copia && !baixado) throw recusa('Este arquivo não é uma cópia da Central da Família.')
  // "Baixar meus dados", de quem não é do casal, traz só a parte de uma pessoa
  const pessoa = baixado && (arquivo.eu !== undefined || arquivo.membro !== undefined)
  const dados = copia ? arquivo.dados : arquivo
  const feitaEm = diaDeRecife(copia ? arquivo.data : arquivo.exportado_em)
  const hojeEm = diaDeRecife(hoje)
  const dias = feitaEm && hojeEm ? Math.round((Date.parse(hojeEm) - Date.parse(feitaEm)) / 86400000) : null

  const partes = []
  const faltam = []
  for (const [rotulo, naCopia, noBaixado, principal] of PARTES) {
    const chave = copia ? naCopia : noBaixado
    const lista = chave ? dados[chave] : undefined
    if (!Array.isArray(lista)) {
      // a cópia de segurança só volta para o app com cada parte principal em forma de lista
      if (principal && chave && !pessoa) faltam.push(rotulo)
      continue
    }
    partes.push({ rotulo, itens: lista.length, naLixeira: lista.filter(x => objeto(x) && x.apagado_em).length })
  }
  const config = dados.config
  if (copia ? objeto(config) : Array.isArray(config) || objeto(config))
    partes.push({ rotulo: 'configurações', itens: Array.isArray(config) ? config.length : Object.keys(config).length })
  else if (!pessoa) faltam.push('configurações')
  const objetivo = copia ? dados.parametros : dados.objetivo
  if (objeto(objetivo)) partes.push({ rotulo: 'objetivo e parâmetros', tem: true })
  else if (copia) faltam.push('objetivo e parâmetros')

  const gastos = Array.isArray(dados.lancamentos) ? dados.lancamentos.filter(objeto) : []
  const meses = gastos
    .map(g => (typeof g.data === 'string' && DIA.test(g.data) ? g.data.slice(0, 7) : null))
    .filter(Boolean)
    .sort()
  return {
    tipo: copia
      ? 'cópia de segurança'
      : pessoa
        ? 'só os dados de uma pessoa (tela Privacidade)'
        : 'dados da família (tela Privacidade)',
    feitaEm,
    dias,
    partes,
    faltam,
    gastos: {
      valendo: gastos.filter(g => !g.apagado_em).length,
      naLixeira: gastos.filter(g => g.apagado_em).length,
      semData: gastos.length - meses.length,
      de: meses[0] ?? null,
      ate: meses[meses.length - 1] ?? null,
    },
    outras: Object.keys(dados).filter(k => !CONHECIDAS.has(k) && dados[k] !== null && dados[k] !== undefined).length,
    outraVersao: copia && arquivo.versaoFormato !== 1,
    soUmaPessoa: pessoa,
  }
}

/** O resumo em frases curtas. Nada aqui sai de dentro do arquivo além de datas conferidas e contagens. */
export function frasesDaCopia(r) {
  const quando =
    r.dias === null
      ? ''
      : r.dias < 0
        ? ' (data no futuro)'
        : r.dias === 0
          ? ' (hoje)'
          : r.dias === 1
            ? ' (ontem)'
            : ` (há ${r.dias} dias)`
  const linhas = [
    r.feitaEm
      ? `Arquivo: ${r.tipo}, de ${diaBr(r.feitaEm)}${quando}.`
      : `Arquivo: ${r.tipo}. A data do arquivo está ilegível.`,
    'O que tem dentro:',
  ]
  for (const p of r.partes) {
    if (p.tem) {
      linhas.push(`- ${p.rotulo}: tem`)
      continue
    }
    const g = r.gastos
    const detalhe =
      p.rotulo === 'gastos anotados'
        ? ` (${g.valendo} valendo, ${g.naLixeira} na lixeira` +
          (g.de ? `; de ${mesBr(g.de)} a ${mesBr(g.ate)}` : '') +
          (g.semData ? `; ${g.semData} com data ilegível` : '') +
          ')'
        : p.naLixeira
          ? ` (${p.itens - p.naLixeira} valendo, ${p.naLixeira} na lixeira)`
          : ''
    linhas.push(`- ${p.rotulo}: ${p.itens}${detalhe}`)
  }
  if (r.outras) linhas.push(`- outras partes: ${r.outras}`)
  if (r.soUmaPessoa) linhas.push('Este arquivo traz só os dados de uma pessoa. Não serve de cópia da família.')
  else linhas.push(r.faltam.length ? `FALTA no arquivo: ${r.faltam.join(', ')}.` : 'Não falta nenhuma parte principal.')
  if (r.outraVersao) linhas.push('Este arquivo é de outra versão da cópia. O app pode recusar.')
  if (r.dias !== null && r.dias > 7) linhas.push('Este arquivo tem mais de uma semana. Vale baixar um novo.')
  linhas.push('Fica de fora de qualquer cópia: as fotos de nota de compra e as fotos de rosto.')
  linhas.push('Nenhum valor, nome ou descrição foi mostrado.')
  return linhas
}

/** Verdadeiro só quando o roteiro foi chamado pela linha de comando (e não importado por um teste). */
function chamadoDireto() {
  try {
    const igual = c => (process.platform === 'win32' ? c.toLowerCase() : c)
    return (
      !!process.argv[1] &&
      igual(realpathSync.native(process.argv[1])) === igual(realpathSync.native(fileURLToPath(import.meta.url)))
    )
  } catch {
    return false
  }
}
if (chamadoDireto()) {
  const caminho = process.argv[2]
  if (!caminho) {
    console.error('Diga qual arquivo conferir:  node scripts/conferir-copia.mjs "caminho do arquivo.json"')
    process.exit(1)
  }
  try {
    console.log(frasesDaCopia(resumirCopia(readFileSync(caminho, 'utf8'))).join('\n'))
  } catch (e) {
    // só frase fixa ou frase nossa: a mensagem crua do sistema pode trazer caminho e vem em inglês
    console.error(
      e?.simples
        ? e.message
        : e?.code === 'ENOENT'
          ? 'Não achei o arquivo nesse caminho.'
          : 'Não consegui abrir esse arquivo. Confira se é um arquivo e não uma pasta.',
    )
    process.exit(1)
  }
}
