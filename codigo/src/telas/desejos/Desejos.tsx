import { textoPrivado } from '../../lib/olho'
import './desejos.css'
import { totaisDesejos } from '../../lib/resumo/desejos'
import { EstadoVazio } from '../../componentes/EstadoVazio'
import { Botao } from '../../componentes/base'
import { Icone } from '../../componentes/Icone'
import { CampoPrivado } from '../../componentes/privacidade'
// E8: aba Desejos, a calculadora pra todos. "Quero R$ 50.000 pra viajar": cabe? de onde volta (contrato antecipado,
// investimento, venda)? quanto tira de 2029? Os dados vão pra tabela desejos (f_06): o casal vê todos com o nome do dono,
// a filha vê só os dela (sem 2029: só "dá pra comprar com o seu"), e só o dono mexe.
// A tela NUNCA calcula 2029: só chama cabeDesejo() (e avaliarAntecipacao(), do mesmo motor) de lib/futuro com a entrada de lib/futuroReceitas.ts.
import { useEffect, useMemo, useState } from 'react'
import { Check, Pencil, Plus, Sparkles } from 'lucide-react'
import { useAcoes, useDadosDoDia, useOlhoApp, useSessaoAtual } from '../../app/contexto'
import { useLeituraRemota } from '../../app/useLeituraRemota'
import { useFuturo } from '../../app/useDados2'
import { useAdultos } from '../../app/useMembros'
import { CampoValor } from '../../componentes/base'
import { mesAno } from '../../componentes/Linha2028'
import { GraficoDesejo } from '../../componentes/Graficos'
import type { DesejoTela, NovoDesejo, SituacaoDesejo, VoltaDe } from '../../api/tipos'
import { hojeRecife, mesCurto, plural, textoParaValor, valorDigitadoValido, valorParaTexto } from '../../lib/formato'
import { mesMais } from '../../lib/plano'
import type { MudancaNaLista } from '../../lib/contaDosDesejos'
import { podeUsarOMes } from '../../lib/efeitoDoDesejo'
import { juntarEdicao, mesesComOsDoDesejo, soOQueMudou } from '../../lib/edicaoDoDesejo'
import { lerViagens } from '../../lib/viagem'
import { viagemRepetida } from '../../lib/viagemRepetida'
import { ConfirmarDesejo, type MudancaDoDesejo } from '../../componentes/ConfirmarDesejo'
import { Efeito2029 } from '../../componentes/Efeito2029'
import { AvisoDeViagem, DesejoDaLista } from '../../componentes/DesejoDaLista'
import { FonteDosDesejos } from '../../componentes/FonteDosDesejos'
import { NomeDaPessoa } from '../../componentes/NomeDaPessoa'
import { ViagensPlanejadas } from '../../componentes/ViagensPlanejadas'
import { FilaDesejos } from '../../componentes/FilaDesejos'
import { UsarOMes } from '../../componentes/UsarOMes'
import { QuemPagaDesejo, QuemPagaNaLista } from '../../componentes/QuemPagaDesejo'
import { useConfig } from '../../app/useConfig'
import {
  cabemNoLimite,
  doSalario,
  fraseDoSalario,
  lerQuemPaga,
  type DesejoDoMes,
  type QuemPaga,
} from '../../lib/desejosDoSalario'

import {
  avaliar,
  daTelaProMotor,
  desejoDoMotor,
  fraseDaFilha,
  linhasDoDesejo,
  SITUACAO,
} from '../../componentes/frasesDoDesejo'
import { useConta2029 } from './useConta2029'
import { MetaDoDesejo } from '../meu-orcamento/MeuOrcamento'
export {
  desejoDoMotor,
  fraseDaFilha,
  fraseGorduraDoDesejo,
  frasesDesejo,
  seloDesejo,
} from '../../componentes/frasesDoDesejo'

const VOLTA: { v: VoltaDe; nome: string; ajuda: string }[] = [
  { v: 'nada', nome: 'Não volta', ajuda: 'O dinheiro sai e pronto (viagem, presente, reforma).' },
  {
    v: 'contrato',
    nome: 'Contrato adiantado',
    ajuda: 'Pagar com um contrato que você recebe adiantado, com desconto.',
  },
  { v: 'investimento', nome: 'Investimento', ajuda: 'Sai agora e volta depois, com rendimento.' },
  { v: 'venda', nome: 'Venda', ajuda: 'Volta quando vender alguma coisa (o carro velho, por exemplo).' },
]

/** Os meses que dá pra escolher: deste mês até 36 meses pra frente. */
const mesesDaqui = (hoje = hojeRecife()) => Array.from({ length: 37 }, (_, i) => mesMais(hoje.slice(0, 7), i))
const porFazer = (d: Pick<DesejoTela, 'situacao'>) => d.situacao === 'pensando' || d.situacao === 'combinado'
const NINGUEM = {}
const SEM_VIAGENS: unknown[] = []
/** O desejo da tela no formato da regra do salário (centavos). */
const noMes = (d: NovoDesejo & { situacao?: SituacaoDesejo }, id: string, dono: string): DesejoDoMes => ({
  id,
  dono,
  centavos: Math.round(d.valor * 100),
  mes: d.mes,
  volta_de: d.volta_de,
  situacao: d.situacao,
})

const VAZIO = {
  quem: 'familia' as QuemPaga,
  nome: '',
  valor: '',
  mes: '',
  volta_de: 'nada' as VoltaDe,
  volta: '',
  volta_mes: '',
  antecipado: '',
  volta_certa: true,
}
/** O desejo que já existe, do jeito que o formulário mostra. Mês que passou vira o mês de hoje. */
const noFormulario = (d: DesejoTela, quem: QuemPaga, hoje: string): typeof VAZIO => ({
  quem,
  nome: d.nome,
  valor: valorParaTexto(d.valor),
  mes: d.mes < hoje ? hoje : d.mes,
  volta_de: d.volta_de,
  volta: d.volta ? valorParaTexto(d.volta) : '',
  volta_mes: d.volta_mes || '',
  antecipado: d.antecipado ? valorParaTexto(d.antecipado) : '',
  volta_certa: d.volta_de === 'nada' || d.volta_certa,
})

export function Desejos() {
  const { api, familia } = useSessaoAtual()
  const { tentar, toast } = useAcoes()
  const { resumo, versao } = useDadosDoDia()
  const { oculto } = useOlhoApp()
  const { ent, saida: saidaF, estado: estFuturo, motivo: motivoFuturo } = useFuturo()
  const casal = familia?.papel === 'casal'
  const adultos = useAdultos()
  const [n, setN] = useState(0)
  const [f, setF] = useState(VAZIO)
  /** o desejo aberto para editar e o que estava escrito no formulário antes disso (volta no fim) */
  const [edicao, setEdicao] = useState<{ d: DesejoTela; rascunho: typeof VAZIO } | null>(null)
  const editando = edicao?.d ?? null
  /** a mudança que espera o "ok", com 2029 antes e depois à vista */
  const [pedido, setPedido] = useState<{ id: string; mudanca: MudancaDoDesejo } | null>(null)
  // veio do botão "Desejo" do Anotar (#/desejos?novo): leva direto para o "Quero…" e põe o cursor no nome
  useEffect(() => {
    if (!/[?&]novo\b/.test(location.hash)) return
    const t = setTimeout(() => {
      document.getElementById('dCalc')?.scrollIntoView({ block: 'start', behavior: 'smooth' })
      document.querySelector<HTMLInputElement>('.desejo-form input')?.focus()
    }, 50)
    return () => clearTimeout(t)
  }, [])
  const [gravando, setGravando] = useState(false)
  const [guardadas, salvarQuem, falhaQuem, lidoQuem] = useConfig<unknown>('desejos_quem_paga', NINGUEM)
  const quemPaga = useMemo(() => (casal ? lerQuemPaga(guardadas) : {}), [casal, guardadas])
  const [viagensGuardadas] = useConfig<unknown>('viagens', SEM_VIAGENS)
  const viagens = useMemo(() => (casal ? lerViagens(viagensGuardadas) : []), [casal, viagensGuardadas])
  const meses = useMemo(() => mesesDaqui(), [])
  const {
    dado: lista,
    erro: falha,
    carregando,
    repetir,
  } = useLeituraRemota(
    `${familia?.id}:${familia?.papel}`,
    familia && api.desejos ? () => api.desejos!(familia.id) : null,
    [api, versao, n],
  )

  // calculado antes dos retornos: os ganchos (useMemo, useEffect) abaixo precisam rodar sempre na mesma ordem
  const eu = familia?.membroId || ''
  const { limites, previsao, conta } = useConta2029({
    ent,
    lista,
    quemPaga,
    resumo,
    familia,
    antiga: estFuturo === 'erro',
  })
  const mes = f.mes || meses[1]
  const voltaMes = f.volta_mes || mesMais(mes, 12)
  // pago com o salário: não há dinheiro de volta para o plano da família
  // quem edita não escolhe isso aqui: vale o que está marcado na lista agora
  const noSalario = casal && (editando ? doSalario(editando, quemPaga) : f.quem === 'salario')
  const voltaDe = noSalario ? 'nada' : f.volta_de
  const novo: NovoDesejo = {
    nome: f.nome.trim(),
    valor: textoParaValor(f.valor),
    mes,
    volta_de: voltaDe,
    volta: textoParaValor(f.volta),
    volta_mes: voltaDe === 'nada' ? null : voltaMes,
    antecipado: voltaDe === 'contrato' ? textoParaValor(f.antecipado) : null,
    volta_certa: voltaDe === 'contrato' || f.volta_certa,
  }
  // pra quem pega um contrato adiantado, o que entra agora é o "antecipado"; o que receberia depois é a "volta"
  const falta = !novo.nome
    ? 'Diga o que é.'
    : !(novo.valor > 0) || !valorDigitadoValido(f.valor)
      ? 'Digite quanto custa.'
      : novo.volta_de !== 'nada' && !(novo.volta > 0)
        ? novo.volta_de === 'contrato'
          ? 'Digite quanto receberia no contrato.'
          : 'Digite quanto volta.'
        : novo.volta_de === 'contrato' && !(novo.antecipado! > 0)
          ? 'Digite quanto recebe adiantado.'
          : novo.volta_de !== 'nada' && novo.volta_mes! < novo.mes
            ? 'O mês em que volta tem que ser depois do mês do desejo.'
            : ''
  // M2 (revisão E4 a E10): o "cabe?" é pesado (até ~27 rodadas do motor). O formulário só recalcula 300 ms depois da
  // última tecla, e a lista guarda o resultado de cada desejo até a lista ou os dados de 2029 mudarem.
  const idNoPlano = editando?.id ?? 'novo'
  const chaveNovo = casal && !falta && novo.valor > 0 ? JSON.stringify([novo, idNoPlano, noSalario]) : ''
  const [chaveFeita, setChaveFeita] = useState('')
  useEffect(() => {
    const t = setTimeout(() => setChaveFeita(chaveNovo), 300)
    return () => clearTimeout(t)
  }, [chaveNovo])
  const noPlano = useMemo(() => {
    if (!chaveFeita) return null
    const [d, id] = JSON.parse(chaveFeita) as [NovoDesejo, string]
    return desejoDoMotor(d, id, eu)
  }, [chaveFeita, eu])
  // com o olho fechado não faz a frase: ela ficaria guardada com "•••" depois de abrir
  const resultado = useMemo(
    () => (noPlano && ent?.entrada && !oculto ? avaliar(ent.entrada, noPlano, true) : null),
    [noPlano, ent, oculto],
  )
  const linhasC = useMemo(() => (noPlano && ent?.entrada ? linhasDoDesejo(ent.entrada, noPlano) : null), [noPlano, ent])
  // 2029 antes e depois, com a lista inteira: quem edita compara com o plano de hoje; quem cria, com o plano sem o desejo
  const efeito = useMemo(() => {
    if (!noPlano || !conta) return null
    const quem = { ...quemPaga, [noPlano.id]: noSalario ? ('salario' as const) : ('familia' as const) }
    return conta.comparar(conta.lista, [...conta.lista.filter(d => d.id !== noPlano.id), noPlano], quem)
  }, [noPlano, conta, quemPaga, noSalario])
  const resultadoPronto = !!chaveNovo && chaveFeita === chaveNovo
  // tempo limite: se em 5 s a conta não saiu, a tela diz (nunca fica parada em "Fazendo a conta…")
  const [demorou, setDemorou] = useState(false)
  useEffect(() => {
    setDemorou(false)
    if (!chaveNovo) return
    const t = setTimeout(() => setDemorou(true), 5000)
    return () => clearTimeout(t)
  }, [chaveNovo])
  // sem dados pra conta (banco sem a função, ou o motor não conseguiu): a mensagem no lugar do "Fazendo a conta…"
  const semNumeros =
    estFuturo === 'erro'
      ? `Não foi possível buscar os números de 2029: ${motivoFuturo}`
      : ent && !ent.entrada
        ? ent.motivo || 'Faltam números para conta: confira o Objetivo de 2029 no Planejamento.'
        : !ent && estFuturo !== 'buscando'
          ? 'A conta de 2029 não está disponível agora.'
          : previsao.faltaGasto
            ? 'Falta informar o gasto de 2029 no Planejamento.'
            : falha && !lista
              ? 'Não foi possível buscar os desejos. A conta de 2029 precisa da lista.'
              : ''
  const semConta =
    semNumeros ||
    (resultadoPronto && !oculto && !resultado && ent?.entrada
      ? 'Não foi possível fazer a conta com esses números. Confira o valor e os meses.'
      : '')
  const daLista = useMemo(() => {
    const m = new Map<string, ReturnType<typeof avaliar>>()
    if (casal && !oculto && ent?.entrada)
      for (const d of lista || []) if (porFazer(d)) m.set(d.id, avaliar(ent.entrada, daTelaProMotor(d), true))
    return m
  }, [casal, ent, lista, oculto])
  // o desejo aberto para editar mudou ou saiu da lista em outro lugar (outro aparelho, ou o Desfazer)
  const aberto = editando && lista ? lista.find(d => d.id === editando.id) : null
  useEffect(() => {
    if (!edicao || aberto === null || gravando) return
    if (!aberto || !porFazer(aberto)) {
      setF(edicao.rascunho)
      setEdicao(null)
      toast(`${edicao.d.nome} mudou em outro lugar e não está mais aberto para editar.`)
    } else if (JSON.stringify(aberto) !== JSON.stringify(edicao.d)) {
      setF(juntarEdicao(f, noFormulario(edicao.d, f.quem, meses[0]), noFormulario(aberto, f.quem, meses[0])))
      setEdicao({ ...edicao, d: aberto })
    }
  }, [aberto, edicao, f, gravando, meses, toast])

  if (!familia || familia.papel === 'equipe') return null
  if (!api.desejos)
    return (
      <div className="card">
        <>
          <EstadoVazio
            ilustracao="SemDesejos"
            titulo="Espaço para os próximos sonhos"
            frase="Os desejos ainda estão sendo ligados no banco da família."
          />
        </>
      </div>
    )

  const meuEnv = resumo?.envelopes.find(e => e.id === familia.envelopeId)
  // a resposta do desejo pago com o salário
  const naLista = (lista || []).map(d => noMes(d, d.id, d.dono_membro))
  /** se esta mudança valer, o desejo cabe no limite do salário e fica fora da conta de 2029? */
  const ficaNoLimite = (d: DesejoTela, m: MudancaDoDesejo) =>
    !('quem' in m) &&
    cabemNoLimite(
      naLista.map(x => (x.id === d.id ? { ...x, situacao: 'pensando', ...('mes' in m ? { mes: m.mes } : {}) } : x)),
      quemPaga,
      limites,
    ).has(d.id)
  const cabem = cabemNoLimite(naLista, quemPaga, limites)
  const contas = new Map([...daLista].filter(([id]) => !cabem.has(id)))
  const naFila = (lista || []).filter(d => porFazer(d) && !doSalario(d, quemPaga))
  const comOSeu = (d: NovoDesejo) =>
    meuEnv
      ? fraseDaFilha(d.valor, meuEnv.livre, meuEnv.limite_base ?? meuEnv.limite_mes, d.mes > hojeRecife().slice(0, 7))
      : ''
  const respostaDoSalario = (d: DesejoDoMes, cabe: boolean) =>
    fraseDoSalario({
      valor: d.centavos / 100,
      limite: (limites[d.dono] ?? 0) / 100,
      cabe,
      ...(meuEnv && d.dono === eu && d.mes === hojeRecife().slice(0, 7) ? { sobra: meuEnv.livre } : {}),
    })
  /** o que muda para a família quando este desejo troca de quem paga */
  const notaDaTroca = (d: DesejoTela, m: MudancaDoDesejo) => {
    if (!('quem' in m)) return ''
    if (m.quem === 'familia') return 'Entra na fila do casal e na conta de 2029.'
    const cabe = cabemNoLimite(naLista, { ...quemPaga, [d.id]: m.quem }, limites).has(d.id)
    return `Sai da fila do casal. ${respostaDoSalario(noMes(d, d.id, d.dono_membro), cabe)}`
  }
  const novoNoMes = noMes(novo, idNoPlano, eu)
  const novoCabe = cabemNoLimite(
    [...naLista.filter(x => x.id !== idNoPlano), novoNoMes],
    { ...quemPaga, [idNoPlano]: 'salario' },
    limites,
  ).has(idNoPlano)

  // o resultado: casal, do motor (cabeDesejo); filha, só o mês dela. QA E11 (E1): nunca fica parado em "Fazendo a conta…"
  const respostaSalario = noSalario && (
    <p className={'todo ' + (novoCabe ? 'ok' : 'warn') + ' desejo-res'} role="status">
      <span>{textoPrivado(respostaDoSalario(novoNoMes, novoCabe))}</span>
    </p>
  )
  const linhasDoEfeito = efeito ? (
    <Efeito2029
      efeito={efeito}
      aviso={conta?.aviso}
      {...(editando ? { antes: 'Como está hoje', depois: 'Com a mudança' } : { antes: 'Sem ele', depois: 'Com ele' })}
    />
  ) : (
    <p className="sub" role="status">
      {semNumeros || (conta ? 'Sem conta de 2029 para mostrar agora.' : 'Fazendo a conta de 2029…')}
    </p>
  )
  // cabe no limite, mas pode tirar outro desejo do salário de dentro dele: aí 2029 muda, e a tela mostra
  const mudaOutro = !!efeito && resultadoPronto && efeito.antes !== efeito.depois
  const doPlano = oculto ? (
    <p className="todo desejo-res" role="status">
      Resultado escondido. Abra o olho para conferir se cabe.
    </p>
  ) : falta || !(novo.valor > 0) ? null : casal ? (
    resultado && resultadoPronto ? (
      <div className="desejo-resp">
        {/* C3: a resposta em 1 palavra antes de qualquer conta (o leitor de tela lê a frase inteira logo abaixo) */}
        <p className={'desejo-selo ' + (resultado.ok ? 'ok' : 'warn')} aria-hidden="true">
          {resultado.selo}
        </p>
        <div className={'todo ' + (resultado.ok ? 'ok' : 'warn') + ' desejo-res'} role="status">
          <span>
            <b>{textoPrivado(resultado.titulo)}</b> {textoPrivado(resultado.linhas.join(' '))}
          </span>
        </div>
        {linhasDoEfeito}
        {linhasC && <GraficoDesejo {...linhasC} />}
        {previsao.ent?.daCaixa && (
          <p className="sub">"Em 2029" usa a previsão da Caixa. O "cabe?" e o gráfico usam os números da Central.</p>
        )}
      </div>
    ) : semConta ? (
      <p className="todo warn desejo-res" role="status">
        <span>{semConta}</span>
      </p>
    ) : (
      <p className="sub desejo-res">
        {demorou
          ? 'A conta está demorando. Espere um pouco ou mude um número para tentar de novo.'
          : 'Fazendo a conta…'}
      </p>
    )
  ) : meuEnv ? (
    <p className={'todo ' + (/^Dá para/.test(comOSeu(novo)) ? 'ok' : 'warn') + ' desejo-res'} role="status">
      <span>{textoPrivado(comOSeu(novo))}</span>
    </p>
  ) : null
  // o que passa do limite continua em 2029: a frase do salário vem antes, e a conta completa segue à vista
  const resposta =
    respostaSalario && doPlano && !oculto ? (
      <>
        {respostaSalario}
        {!novoCabe ? doPlano : mudaOutro && linhasDoEfeito}
      </>
    ) : (
      doPlano
    )

  // dono, 24/12/2026: nenhum "ok" grava antes de mostrar o efeito em 2029. Sem os números do plano, a tela diz e deixa.
  const foraDaConta = noSalario && novoCabe
  const semVerEfeito = casal && !falta && (oculto || (!semConta && !(resultado && resultadoPronto && conta)))
  const repetida = casal && !oculto && novo.nome && !foraDaConta ? viagemRepetida(novo, viagens) : null

  function editar(d: DesejoTela) {
    setPedido(null)
    setEdicao({ d, rascunho: edicao?.rascunho ?? f })
    setF(noFormulario(d, doSalario(d, quemPaga) ? 'salario' : 'familia', meses[0]))
    document.getElementById('dCalc')?.scrollIntoView?.({ block: 'start', behavior: 'smooth' })
    document.querySelector<HTMLInputElement>('.desejo-form input')?.focus({ preventScroll: true })
  }
  function fecharEdicao() {
    setF(edicao?.rascunho ?? VAZIO)
    setEdicao(null)
  }
  async function guardarEdicao() {
    if (!familia || !editando || falta || gravando || semVerEfeito) return
    const mudou = soOQueMudou(editando, novo)
    if (!Object.keys(mudou).length) return fecharEdicao()
    setGravando(true)
    const ok = await tentar(() => api.desejoMudar!(familia.id, editando.id, mudou))
    setGravando(false)
    if (!ok) return
    fecharEdicao()
    setN(x => x + 1)
    toast(`${novo.nome} mudou.`)
  }

  async function guardar() {
    if (!familia || falta || gravando || semVerEfeito) return
    setGravando(true)
    let id = ''
    const ok = await tentar(async () => {
      id = await api.desejoCriar!(familia.id, novo)
    })
    // o desejo já está guardado: se a escolha não gravar, ele fica como da família e a tela diz
    const marcou = !ok || !noSalario || (!!id && (await salvarQuem({ ...quemPaga, [id]: 'salario' })))
    setGravando(false)
    if (ok) {
      setF(VAZIO)
      setN(x => x + 1)
      if (!marcou) toast(`${novo.nome} foi guardado como da família. Marque "Do meu salário" na lista.`)
      else
        toast(
          `${novo.nome} guardado nos desejos.${casal && adultos !== 1 ? ' A outra pessoa do casal vê, com o seu nome.' : ''}`,
        )
    }
  }
  async function mudar(d: DesejoTela, m: MudancaNaLista) {
    if (!familia || gravando) return
    setGravando(true)
    const ok = await tentar(() => api.desejoMudar!(familia.id, d.id, m))
    setGravando(false)
    if (!ok) return
    setPedido(null)
    // saiu da lista: fecha a edição. Se só mudou o mês ou a situação, o que a pessoa escreveu continua no formulário
    if (editando?.id === d.id && ('apagar' in m || ('situacao' in m && !porFazer(m)))) fecharEdicao()
    setN(x => x + 1)
    toast(
      'apagar' in m
        ? `${d.nome} saiu da lista.`
        : 'mes' in m
          ? `${d.nome} agora está em ${mesAno(m.mes)} no plano.`
          : `${d.nome}: ${SITUACAO.find(s => s.v === m.situacao)?.nome.toLowerCase()}.`,
    )
  }
  /** O casal vê 2029 antes de confirmar. A pessoa da família não vê 2029: para ela, só o Feito pergunta antes. */
  const pedir = (d: DesejoTela, mudanca: MudancaDoDesejo) =>
    casal || 'quem' in mudanca || ('situacao' in mudanca && mudanca.situacao === 'feito')
      ? setPedido({ id: d.id, mudanca })
      : mudar(d, mudanca)
  function aindaNao(d: DesejoTela, m: MudancaDoDesejo) {
    setPedido(null)
    if ('situacao' in m && m.situacao === 'feito' && casal && porFazer(d) && !cabem.has(d.id))
      toast(`${d.nome} continua na conta de 2029 até o dinheiro sair do saldo.`)
  }
  const trocarQuem = async (d: DesejoTela, quem: QuemPaga) => {
    if (gravando) return
    // fecha antes de gravar: a escolha já vale na tela enquanto grava, e o antes e o depois ficariam iguais
    setPedido(null)
    setGravando(true)
    const ok = await salvarQuem({ ...quemPaga, [d.id]: quem })
    setGravando(false)
    if (!ok) return
    toast(quem === 'salario' ? `${d.nome} saiu da fila do casal.` : `${d.nome} entrou na fila do casal.`)
  }
  const campo = (k: keyof typeof VAZIO) => (v: string) => setF({ ...f, [k]: v })

  return (
    <div className="tela-larga f30-desejos">
      <div className="col">
        <section className="card" aria-labelledby="dCalc">
          <div className="card-h">
            <h2 id="dCalc">
              <Icone desenho={editando ? Pencil : Sparkles} aria-hidden="true" />
              {editando ? textoPrivado(`Editar ${editando.nome}`) : 'Quero…'}
            </h2>
          </div>
          <p className="sub" style={{ marginBottom: 10 }}>
            {casal
              ? saidaF?.modo === 'renda'
                ? 'Escreva o que quer e quando. O app diz se cabe no dinheiro guardado e quanto tira da renda.'
                : 'Escreva o que quer e quando. O app diz se cabe e quanto tira de 2029.'
              : 'Escreva o que quer e quanto custa. O app diz se dá para comprar com o seu.'}
          </p>
          {casal && (
            <details className="salario-porque">
              <summary>O que é caixa e piso?</summary>
              <p className="sub">
                Caixa é o dinheiro disponível. Piso é o mínimo de segurança que vocês cadastraram. A conta é uma
                estimativa com os números do Planejamento.
              </p>
            </details>
          )}
          <div className="desejo-form">
            <label className="campo">
              <span>O que é</span>
              <CampoPrivado
                className="inp"
                maxLength={80}
                placeholder={casal ? 'Ex.: viagem de férias' : 'Ex.: bicicleta'}
                value={f.nome}
                onChange={e => setF({ ...f, nome: e.target.value })}
              />
            </label>
            <div className="campo">
              <span>Quanto custa</span>
              <CampoValor valor={f.valor} mudar={campo('valor')} rotulo="Quanto custa" />
            </div>
            <label className="campo">
              <span>Quando</span>
              <select className="inp" value={mes} onChange={e => setF({ ...f, mes: e.target.value })}>
                {mesesComOsDoDesejo(meses, f.mes).map(m => (
                  <option key={m} value={m}>
                    {mesCurto(m + '-01')}
                  </option>
                ))}
              </select>
            </label>
            {/* QA E11 (E9): a resposta vem logo depois de "Quando", antes da pergunta da volta (a 130% fica acima da dobra) */}
            {resposta}
            {repetida && <AvisoDeViagem nome={repetida.nome} />}
            {casal && !editando && (
              <div className="campo">
                <span>Quem paga?</span>
                <QuemPagaDesejo valor={f.quem} mudar={quem => setF({ ...f, quem })} rotulo="Quem paga?" />
                <small>
                  {noSalario
                    ? 'Sai do limite de quem pediu e fica fora da fila do casal.'
                    : 'Entra na fila do casal e na conta de 2029.'}
                </small>
              </div>
            )}
            {casal && !noSalario && (
              <>
                <div className="campo">
                  <span id="dVolta">O dinheiro volta?</span>
                  <div className="pills" role="group" aria-labelledby="dVolta">
                    {VOLTA.map(v => (
                      <button
                        key={v.v}
                        type="button"
                        className="pill"
                        aria-pressed={f.volta_de === v.v}
                        onClick={() => setF({ ...f, volta_de: v.v })}
                      >
                        {v.nome}
                      </button>
                    ))}
                  </div>
                  <small>{VOLTA.find(v => v.v === f.volta_de)!.ajuda}</small>
                </div>
                {f.volta_de === 'contrato' && (
                  <div className="campo">
                    <span>Quanto recebe adiantado</span>
                    <CampoValor valor={f.antecipado} mudar={campo('antecipado')} rotulo="Quanto recebe adiantado" />
                  </div>
                )}
                {f.volta_de !== 'nada' && (
                  <>
                    <div className="campo">
                      <span>{f.volta_de === 'contrato' ? 'Quanto receberia no contrato' : 'Quanto volta'}</span>
                      <CampoValor
                        valor={f.volta}
                        mudar={campo('volta')}
                        rotulo={f.volta_de === 'contrato' ? 'Quanto receberia no contrato' : 'Quanto volta'}
                      />
                    </div>
                    <label className="campo">
                      <span>{f.volta_de === 'contrato' ? 'Quando receberia' : 'Quando volta'}</span>
                      <select
                        className="inp"
                        value={voltaMes}
                        onChange={e => setF({ ...f, volta_mes: e.target.value })}
                      >
                        {mesesComOsDoDesejo(meses, voltaMes)
                          .filter(m => m >= mes || m === voltaMes)
                          .map(m => (
                            <option key={m} value={m}>
                              {mesCurto(m + '-01')}
                            </option>
                          ))}
                      </select>
                    </label>
                    {f.volta_de !== 'contrato' && (
                      <div className="campo">
                        <span id="dCerto">É certo?</span>
                        <div className="pills" role="group" aria-labelledby="dCerto">
                          <button
                            type="button"
                            className="pill"
                            aria-pressed={f.volta_certa}
                            onClick={() => setF({ ...f, volta_certa: true })}
                          >
                            Certo (tem contrato ou data)
                          </button>
                          <button
                            type="button"
                            className="pill"
                            aria-pressed={!f.volta_certa}
                            onClick={() => setF({ ...f, volta_certa: false })}
                          >
                            Incerto
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </>
            )}
          </div>

          {falta && (f.nome || f.valor) ? (
            <p className="sub" style={{ marginTop: 8 }}>
              {textoPrivado(falta)}
            </p>
          ) : null}
          {semVerEfeito && oculto && (
            <p className="sub" role="status" style={{ marginTop: 8 }}>
              Abra o olho para ver o efeito em 2029 antes de guardar.
            </p>
          )}
          <span className="row-btns" style={{ marginTop: 12 }}>
            <Botao
              variante="primario"
              type="button"
              disabled={!!falta || gravando || semVerEfeito || (noSalario && !lidoQuem)}
              onClick={editando ? guardarEdicao : guardar}
            >
              <Icone desenho={editando ? Check : Plus} />
              {editando ? 'Guardar mudança' : 'Guardar na lista'}
            </Botao>
            {editando && (
              <Botao variante="fantasma" type="button" disabled={gravando} onClick={fecharEdicao}>
                Não mudar
              </Botao>
            )}
          </span>
        </section>
        {/* No computador as viagens sobem para a coluna do formulário; no celular continuam depois da lista */}
        <div className="sobe-no-computador">
          <ViagensPlanejadas />
        </div>
      </div>
      <div className="col">
        <section className="card" aria-labelledby="dLista" data-secao="desejo">
          <div className="card-h">
            <h2 id="dLista">
              <Icone nome="desejos" />
              {casal ? 'Desejos da família' : 'Seus desejos'}
            </h2>
          </div>
          {!falha && !carregando && lista && (
            <p>
              {textoPrivado(
                `${totaisDesejos(lista).pensando} pensando · ${plural(totaisDesejos(lista).combinados, 'combinado', 'combinados')}`,
              )}
            </p>
          )}
          {carregando && <p role="status">Buscando desejos…</p>}
          {falha && (
            <p role="alert">
              Não foi possível buscar desejos. {lista && 'Dados desatualizados.'}{' '}
              <button type="button" onClick={repetir}>
                <Icone nome="desfazer" />
                Tentar novamente
              </button>
            </p>
          )}
          {casal && falhaQuem && <p role="alert">Não foi possível buscar quem paga cada desejo. {falhaQuem}</p>}
          {casal && lista && ent?.entrada && saidaF?.modo !== 'renda' && (lidoQuem || falhaQuem) && (
            <FilaDesejos
              lista={lista.filter(d => !doSalario(d, quemPaga))}
              acimaDoLimite={lista.filter(d => doSalario(d, quemPaga) && !cabem.has(d.id)).length}
              entrada={ent.entrada}
              noMotor={daTelaProMotor}
              conta={conta}
              usarMes={(d, m) => mudar(d, { mes: m })}
            />
          )}
          {lista === null ? null : !lista.length ? (
            !falha &&
            !carregando && (
              <>
                <EstadoVazio
                  ilustracao="SemDesejos"
                  titulo="Espaço para os próximos sonhos"
                  frase="Crie seu primeiro desejo no formulário."
                />
              </>
            )
          ) : (
            <ul className="list">
              {lista.map(d => {
                const r = contas.get(d.id) ?? null
                const mudanca = pedido?.id === d.id ? pedido.mudanca : null
                // com 2 ou mais, quem oferece o mês é a fila, que conta os desejos da frente
                const mesQueCabe = naFila.length < 2 && r?.caberiaEm && podeUsarOMes(d, r.caberiaEm) ? r.caberiaEm : ''
                return (
                  <DesejoDaLista
                    key={d.id}
                    d={d}
                    dono={casal && <NomeDaPessoa pessoa={{ tipo: 'membro', id: d.dono_membro, nome: d.dono_nome }} />}
                    meta={!casal && d.meu && <MetaDoDesejo desejo={d} />}
                    oculto={oculto}
                    resposta={r}
                    repetida={r && !oculto ? viagemRepetida(d, viagens) : null}
                    fraseDaPessoa={!casal && meuEnv && d.situacao === 'pensando' ? comOSeu(d) : ''}
                    pedir={m => pedir(d, m)}
                    editar={() => editar(d)}
                    quemPaga={
                      casal && (
                        <QuemPagaNaLista
                          desejo={d}
                          salario={doSalario(d, quemPaga)}
                          cabe={cabem.has(d.id)}
                          frase={respostaDoSalario(noMes(d, d.id, d.dono_membro), cabem.has(d.id))}
                          oculto={oculto}
                          lido={lidoQuem}
                          mudar={quem => pedir(d, { quem })}
                        />
                      )
                    }
                    usarOMes={
                      d.meu &&
                      mesQueCabe &&
                      conta &&
                      !oculto && <UsarOMes d={d} mes={mesQueCabe} conta={conta} usar={(x, m) => mudar(x, { mes: m })} />
                    }
                    confirmar={
                      mudanca && (
                        <ConfirmarDesejo
                          key={JSON.stringify(mudanca)}
                          desejo={d}
                          mudanca={mudanca}
                          conta={carregando || estFuturo === 'buscando' ? null : conta}
                          semConta={semNumeros}
                          noLimite={ficaNoLimite(d, mudanca)}
                          ve2029={casal}
                          oculto={oculto}
                          gravando={gravando}
                          nota={notaDaTroca(d, mudanca)}
                          confirmar={() => ('quem' in mudanca ? trocarQuem(d, mudanca.quem) : mudar(d, mudanca))}
                          aindaNao={() => aindaNao(d, mudanca)}
                        />
                      )
                    }
                  />
                )
              })}
            </ul>
          )}
          {casal && (
            <p className="sub" style={{ marginTop: 8 }}>
              Pensando e combinado entram na conta de 2029. Feito já saiu do dinheiro guardado e desisti não sai: os 2
              ficam fora da conta. O desejo do salário que cabe no limite do mês também fica fora, porque o limite já é
              descontado.
            </p>
          )}
          {casal && lista && <FonteDosDesejos previsao={previsao} />}
        </section>
      </div>
    </div>
  )
}
