// As frases do Pulso de 2029. Os números chegam prontos de lib/pulso2029; reais() esconde tudo com o olho fechado.
import { mesLongo, reais } from './formato'
import {
  custoDaCompra,
  custoDeGastar,
  menorCorte,
  mudouMesmo,
  type Caminho,
  type Causa,
  type Parte,
  type Pulso,
} from './pulso2029'
import type { FuturoEntrada } from './futuro'

const mod = (v: number) => reais(Math.abs(v))

export const NOMES: Record<Causa, string> = {
  guardado: 'Guardado',
  recebimentos: 'Recebimentos',
  imoveis: 'Imóveis',
  gasto: 'Gasto planejado',
  viagens: 'Viagens e 13º',
  desejos: 'Desejos',
  taxas: 'Juros, imposto e inflação',
  outros: 'Outros motivos',
}
const EXPLICA: Record<Exclude<Causa, 'guardado'>, string> = {
  recebimentos: 'Mudou o que está marcado como certo para receber.',
  imoveis: 'Mudou aluguel, contrato, custo ou venda de imóvel.',
  gasto: 'Mudou o limite do mês ou o gasto previsto para 2029.',
  viagens: 'Mudou o que está marcado para viagens, dívidas ou 13º da folha.',
  desejos: 'Mudou a lista de desejos ou o mês de algum deles.',
  taxas: 'Mudou o rendimento, o imposto ou a inflação usados na conta.',
  outros: 'A conta não consegue separar isto em uma causa só.',
}

export function explicar(p: Parte, antes: NonNullable<Pulso['antes']>): string {
  if (p.causa !== 'guardado') return EXPLICA[p.causa]
  const { esperado, fimDoMes } = antes.guardado
  const base = `O plano esperava ${reais(esperado)} neste mês. Pelo que está anotado, o mês fecha com ${reais(fimDoMes)}.`
  return p.efeito < 0
    ? `${base} Gasto acima do limite aparece aqui, e também salário que atrasou.`
    : `${base} Conta uma vez só.`
}

/** "faltam R$ X por mês para 2029 fechar com folga" ou "sobram R$ X por mês em 2029". */
export const posicao = (falta: number, passado = false) =>
  falta > 0
    ? `${passado ? 'faltavam' : 'faltam'} ${mod(falta)} por mês para 2029 fechar com folga`
    : falta < 0
      ? `${passado ? 'sobravam' : 'sobram'} ${mod(falta)} por mês em 2029`
      : `2029 ${passado ? 'fechava' : 'fecha'} na conta exata`

export type Tom = 'bom' | 'alerta' | 'neutro'
/** `falta`: o dado que ainda é provisório e impede a foto deste mês (lib/pulso2029, faltaParaFoto). */
export function recadoDoPulso(p: Pulso, falta: string | null = null): { tom: Tom; titulo: string; texto: string } {
  if (!p.antes)
    return {
      tom: 'neutro',
      titulo: falta ? `Falta informar ${falta}.` : 'Falta informar: começo a comparar no mês que vem.',
      texto: falta
        ? `Sem isso eu não digo se 2029 melhorou ou piorou. Por enquanto, a conta diz que ${posicao(p.falta)}.`
        : `Hoje ${posicao(p.falta)}.`,
    }
  const { mudou, dia } = p.antes
  const igual = !mudouMesmo(mudou)
  return {
    tom: igual ? 'neutro' : mudou > 0 ? 'bom' : 'alerta',
    titulo: igual ? '2029 ficou igual.' : `2029 ${mudou > 0 ? 'melhorou' : 'piorou'} ${mod(mudou)} por mês.`,
    texto:
      `Agora ${posicao(p.falta)}. ` +
      `Para comparar, conto os dois meses inteiros: em ${mesLongo(dia)}, ${posicao(p.antes.falta, true)}; ` +
      `neste mês, ${posicao(p.antes.agora)}.`,
  }
}

export function contaDasPartes(partes: Parte[], mudou: number): string {
  const soma = (l: Parte[]) => l.reduce((s, p) => s + p.efeito, 0)
  const ajudou = soma(partes.filter(p => p.efeito > 0))
  const tirou = soma(partes.filter(p => p.efeito < 0))
  const fim = mudouMesmo(mudou) ? `${mudou > 0 ? 'Melhorou' : 'Piorou'} ${mod(mudou)} por mês` : 'Ficou igual'
  return `Ajudou ${mod(ajudou)}. Tirou ${mod(tirou)}. ${fim}.`
}

export function nomeDoCaminho(c: Caminho): string {
  if (c.tipo === 'desistir') return `Deixar o desejo de ${reais(c.valor)} para depois de 2029`
  if (c.tipo === 'vender') return `Fechar a venda com contrato: ${c.nome}, por ${reais(c.valor)}`
  if (c.tipo === 'alugar') return `Fechar contrato até o fim de 2029: ${c.nome}, por ${reais(c.valor)} por mês`
  return `Gastar ${reais(c.valor)} a menos por mês`
}

export const PERGUNTAS = {
  menor: 'Qual é a menor mudança que resolve?',
  compra: 'E se vier uma compra parcelada?',
  gastar: 'E se gastarmos uma parte do guardado?',
}
export type Pergunta = keyof typeof PERGUNTAS
const PARCELAS = 10
const PARCELA = 1000
const PARTE = 10000

export function responder(q: Pergunta, e: FuturoEntrada, p: Pulso): string[] {
  if (q === 'menor') {
    // piorou: basta voltar ao que era; senão, a conta é a de fechar 2029
    const volta = !!p.antes && p.antes.mudou < 0 && mudouMesmo(p.antes.mudou)
    const alvo = volta ? p.falta + p.antes!.mudou : 0
    const corte = menorCorte(e, Math.max(0, alvo))
    if (corte === null) return ['Só gastar menos não resolve.', 'Vai ser preciso guardar mais ou aumentar o que entra.']
    if (corte === 0) return ['Nenhuma.', '2029 já fecha com o plano de hoje.']
    return [
      `Gastar ${reais(corte)} a menos por mês.`,
      volta && alvo > 0
        ? `Já basta para 2029 voltar ao que era em ${mesLongo(p.antes!.dia)}.`
        : 'Já basta para 2029 fechar com folga.',
    ]
  }
  const compra = q === 'compra'
  const tira = compra ? custoDaCompra(e, PARCELAS, PARCELA) : custoDeGastar(e, PARTE)
  if (tira === null) return [`Não há ${reais(PARTE)} guardados para essa conta.`]
  return [
    `2029 perde ${mod(tira)} por mês.`,
    compra
      ? `Conta de exemplo: ${PARCELAS} parcelas de ${reais(PARCELA)}, fora do limite do mês.`
      : `Conta de exemplo: gastar ${reais(PARTE)} do guardado hoje.`,
  ]
}
