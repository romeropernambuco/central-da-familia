// O plano de 2029 usa o custo e os meses vazios que a família DIGITOU no cadastro do imóvel. O caderno do aluguel
// registra o que aconteceu de verdade, mas ninguém confrontava um com o outro. Aqui só a comparação, para a família
// aceitar ou não o número do caderno: nada daqui entra sozinho na conta de 2029.
// Dinheiro em REAIS, como no caderno (lib/aluguel.ts) e na tela do imóvel; o motor usa centavos e fica de fora.
import { comProblema, inicioDoCaderno, mesMais, mesesSemReceber, situacaoDoMes, type CadernoImovel } from './aluguel'
import { reais } from './formato'

/** Menos que 1 ano de caderno não mostra o ano inteiro (IPTU, seguro e reforma caem em meses certos). */
export const MESES_MINIMOS = 12

/** O cadastro do imóvel, em reais por mês; `vacancia` é a parte do ano vazia, em texto decimal ("0.08" = 8%). */
export interface CadastroDoImovel {
  aluguel: number
  custos_mes: number
  vacancia: string
}

export interface ItemComparado {
  /** o que está digitado no cadastro; null quando o que veio não é número */
  cadastrado: number | null
  /** o que o caderno mostra nos últimos 12 meses fechados */
  caderno: number
  /** diferença do caderno sobre o cadastro, em %, com 1 casa; null quando o cadastro é zero ou ilegível (não se divide) */
  diferencaPct: number | null
  /** o cadastro está zerado: não há percentual a mostrar, só o aviso */
  cadastroZerado: boolean
}

export type Comparacao =
  | { suficiente: false; mesesDeCaderno: number; faltam: number }
  | {
      suficiente: true
      mesesDeCaderno: number
      /** primeiro e último mês comparados (AAAA-MM): os 12 meses fechados antes do mês de hoje */
      de: string
      ate: string
      /** custo do imóvel por mês, em reais */
      custo: ItemComparado
      /** meses sem aluguel em 1 ano */
      mesesVazios: ItemComparado
      /** o que sobra por mês antes do imposto (aluguel do cadastro, descontados os meses vazios e o custo), em reais */
      sobraPorMes: ItemComparado
      /** quantos dos meses vazios são de um problema registrado ("não me pagou") */
      mesesDoProblema: number
      /** o problema continua hoje: o plano já tira esse aluguel até a volta, então subir os meses vazios pesa 2 vezes */
      problemaAberto: boolean
      /** os valores do caderno, no formato do cadastro, para a família aceitar ou não */
      sugestao: { custos_mes: number; vacancia: string }
    }

const centavo = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100
const mesesEntre = (de: string, ate: string) => {
  const [a1, m1] = de.split('-').map(Number)
  const [a2, m2] = ate.split('-').map(Number)
  return (a2 - a1) * 12 + (m2 - m1)
}

function comparar(cadastrado: number | null, caderno: number): ItemComparado {
  const base = cadastrado !== null && cadastrado > 0 ? cadastrado : null
  return {
    cadastrado,
    caderno,
    diferencaPct: base === null ? null : Math.round(((caderno - base) / base) * 1000) / 10,
    cadastroZerado: cadastrado === 0,
  }
}

/**
 * Confronta o caderno com o cadastro nos últimos 12 meses FECHADOS (o mês de hoje fica de fora: ainda pode chegar
 * aluguel e despesa). Com menos de 12 meses de caderno não devolve número nenhum, só quantos meses faltam.
 */
export function cadernoContraCadastro(c: CadernoImovel, cadastro: CadastroDoImovel, hoje: string): Comparacao {
  const mesHoje = hoje.slice(0, 7)
  const mesesDeCaderno = Math.max(0, mesesEntre(inicioDoCaderno(c, mesHoje), mesHoje))
  if (mesesDeCaderno < MESES_MINIMOS)
    return { suficiente: false, mesesDeCaderno, faltam: MESES_MINIMOS - mesesDeCaderno }
  const de = mesMais(mesHoje, -MESES_MINIMOS)
  const ate = mesMais(mesHoje, -1)
  const meses = Array.from({ length: MESES_MINIMOS }, (_, i) => mesMais(de, i))

  const gasto = c.despesas
    .filter(d => d.data.slice(0, 7) >= de && d.data.slice(0, 7) <= ate)
    .reduce((soma, d) => soma + d.valor, 0)
  const custoReal = centavo(gasto / MESES_MINIMOS)
  // mês fechado sem aluguel anotado não rendeu: tanto o do problema registrado quanto o atraso que nunca foi pago
  const vazios = meses.filter(m => situacaoDoMes(c, m, hoje).tipo !== 'recebido').length

  const vacancia = Number(cadastro.vacancia)
  // a parte vazia é fração de 0 a 1 ("0.08"); "8" digitado no lugar viraria 96 meses vazios: tratar como não informado
  const vacanciaLida =
    cadastro.vacancia.trim() !== '' && Number.isFinite(vacancia) && vacancia >= 0 && vacancia <= 1 ? vacancia : null
  const sobra = (parteVazia: number, custo: number) => centavo(cadastro.aluguel * (1 - parteVazia) - custo)
  return {
    suficiente: true,
    mesesDeCaderno,
    de,
    ate,
    custo: comparar(cadastro.custos_mes, custoReal),
    mesesVazios: comparar(vacanciaLida === null ? null : centavo(vacanciaLida * MESES_MINIMOS), vazios),
    sobraPorMes: comparar(
      vacanciaLida === null ? null : sobra(vacanciaLida, cadastro.custos_mes),
      sobra(vazios / MESES_MINIMOS, custoReal),
    ),
    mesesDoProblema: mesesSemReceber(c, de, ate),
    problemaAberto: comProblema(c, mesHoje),
    sugestao: { custos_mes: custoReal, vacancia: String(Number((vazios / MESES_MINIMOS).toFixed(4))) },
  }
}

// uma casa basta para a família: "0,96 meses" só confunde
const umaCasa = (n: number) => Math.round(n * 10) / 10
const meses = (n: number) => `${String(umaCasa(n)).replace('.', ',')} ${umaCasa(n) === 1 ? 'mês' : 'meses'}`
const aMaisOuAMenos = (pct: number) => `${String(Math.abs(pct)).replace('.', ',')}% ${pct > 0 ? 'a mais' : 'a menos'}`

function fraseDoCusto(i: ItemComparado): string | null {
  if (i.cadastrado === null || i.caderno === i.cadastrado) return null
  if (i.cadastroZerado) return `o cadastro não tem custo informado; o caderno mostra ${reais(i.caderno)} por mês`
  const pct = i.diferencaPct === null || i.diferencaPct === 0 ? '' : ` (${aMaisOuAMenos(i.diferencaPct)})`
  return `o cadastro diz ${reais(i.cadastrado)} de custo por mês; o caderno mostra ${reais(i.caderno)}${pct}`
}

function fraseDosMesesVazios(i: ItemComparado): string | null {
  if (i.cadastrado === null || i.caderno === i.cadastrado) return null
  const noCaderno = i.caderno === 0 ? 'nenhum mês' : meses(i.caderno)
  if (i.cadastroZerado) return `o cadastro não conta com mês vazio; o caderno mostra ${noCaderno} sem aluguel`
  return `o cadastro conta com ${meses(i.cadastrado)} sem aluguel por ano; o caderno mostra ${noCaderno}`
}

/** A frase para a família, imóvel por imóvel. Só sugere; quem decide ajustar o cadastro é ela. */
export function fraseDoCaderno(x: Comparacao, nomeDoImovel: string): string {
  if (!x.suficiente)
    return `${nomeDoImovel}: ${x.faltam === 1 ? 'falta 1 mês' : `faltam ${x.faltam} meses`} de caderno para comparar.`
  const diferencas = [fraseDoCusto(x.custo), fraseDosMesesVazios(x.mesesVazios)].filter((f): f is string => !!f)
  if (diferencas.length === 0) return `${nomeDoImovel}: o caderno bate com o cadastro.`
  // com o problema ainda aberto o plano já não conta esse aluguel até a volta: avisar antes de a família subir os vazios
  const aviso =
    x.problemaAberto && x.mesesDoProblema > 0
      ? ` Atenção: ${meses(x.mesesDoProblema)} sem aluguel ${x.mesesDoProblema === 1 ? 'é' : 'são'} do problema em aberto, que o plano já desconta.`
      : ''
  return `${nomeDoImovel}: ${diferencas.join('; ')}. Vale ajustar o cadastro.${aviso}`
}
