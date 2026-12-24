import type { ReactNode } from 'react'
import type { useComPrevisao } from '../app/usePrevisaoDaCaixa'
import { mesCurto, plural } from '../lib/formato'
import { fonteDaPrevisao, type DaCaixa } from '../lib/previsaoDaCaixa'
import { textoPrivado } from '../lib/olho'
import { useOlhoApp } from '../app/contexto'
import { Din } from './base'
import { Icone } from './Icone'
import './FonteDaPrevisao.css'

const AVISOS: Partial<Record<ReturnType<typeof useComPrevisao>['estado'], string>> = {
  lendo: 'Buscando a previsão da Caixa…',
  'sem-permissao': 'Seu acesso da Caixa não vê a previsão. A conta usa os números da Central.',
  falhou: 'A Caixa não respondeu agora. A conta usa os números da Central.',
}

/** De onde vem a conta de 2029: a fonte e a data, o convite para entrar na Caixa ou por que ela não entrou. */
export function FonteDaPrevisao({
  previsao: { ent, aviso, estado },
  curta = false,
  cenarios = false,
}: {
  previsao: ReturnType<typeof useComPrevisao>
  /** só a fonte (Início); o Planejamento mostra também os dois guardados */ curta?: boolean
  /** na comparação de receitas: explica por que os três dão igual */ cenarios?: boolean
}) {
  if (!ent) return null
  if (ent.daCaixa)
    return (
      <Linha>
        <b>{fonteDaPrevisao(ent.daCaixa.geradoEm)}</b>
        {cenarios && <p>A previsão já traz as receitas: os três cenários dão o mesmo número.</p>}
        {ent.daCaixa.gasto === 'limites' && <FaltaOGasto>Por enquanto a conta usa a soma dos limites.</FaltaOGasto>}
        {ent.daCaixa.gasto === 'falta' && <FaltaOGasto />}
        {!curta && <Detalhes c={ent.daCaixa} />}
      </Linha>
    )
  if (estado === 'sem-login')
    return (
      <Linha>
        <a className="lnk" href="#/projecao">
          Entrar na Caixa para usar a previsão real
        </a>
      </Linha>
    )
  const texto = aviso ?? AVISOS[estado]
  return texto ? <Linha>{texto}</Linha> : null
}

/** Quem já está no Planejamento não troca de tela, e o app volta ao topo: depois disso, desce até o campo. */
const descerAoCampo = () =>
  void setTimeout(() => {
    const campo = document.querySelector<HTMLDetailsElement>('details[data-secao="objetivo"]')
    if (!campo) return
    campo.open = true
    campo.scrollIntoView()
  }, 50)

/** O que falta e o caminho para informar (abre "Os números da conta", no Objetivo de 2029). */
function FaltaOGasto({ children }: { children?: ReactNode }) {
  return (
    <>
      <p>
        <b>Falta informar o gasto de 2029.</b> {children}
      </p>
      <a className="lnk fonte-informar" href="#/planejamento?secao=objetivo" onClick={descerAoCampo}>
        Informar o gasto
      </a>
    </>
  )
}

/** O lugar de um bloco que só faz conta com o gasto de 2029: fica o título e o que falta. */
export function BlocoSemGasto({ titulo }: { titulo: string }) {
  return (
    <section className="card fonte-sem-gasto" data-bloco="sem-gasto-de-2029">
      <h3>{titulo}</h3>
      <FaltaOGasto />
    </section>
  )
}

function Linha({ children }: { children: ReactNode }) {
  return (
    <div className="fonte-previsao sub" role="status">
      <Icone nome="folha" size={16} />
      <div>{children}</div>
    </div>
  )
}

function Detalhes({ c }: { c: DaCaixa }) {
  const { oculto } = useOlhoApp()
  const diferenca = c.guardadoCaixa - c.guardadoCentral
  return (
    <>
      {Math.abs(diferenca) >= 100 && (
        <p>
          Guardado hoje na Central: <Din v={c.guardadoCentral / 100} />. A Caixa prevê fechar {mesCurto(c.mes + '-01')}{' '}
          com <Din v={c.guardadoCaixa / 100} />. Diferença de <Din v={Math.abs(diferenca) / 100} />
          {oculto ? '' : diferenca < 0 ? ' a menos' : ' a mais'}. A conta de 2029 usa o da Caixa.
        </p>
      )}
      <details>
        <summary>O que a previsão já traz</summary>
        <p>
          O guardado de cada mês até dez/2028 é o da aba Projeção. Ele já conta salários, contas, dívidas e rendimento:
          nada disso soma de novo. Por isso, Garantido, Com previstos e Com tudo dão o mesmo número.
        </p>
        {c.comprasFora > 0 && (
          <p>
            {textoPrivado(plural(c.comprasFora, 'compra', 'compras'), oculto)} da lista da Central fora desta conta. Se
            a Caixa ainda não conta com elas, vai sobrar menos do que aparece aqui.
          </p>
        )}
        <p>
          {
            {
              familia: 'O gasto de 2029 é o que a família informou no Objetivo.',
              caixa: 'O gasto de 2029 é a média do que a Caixa prevê sair por mês naquele ano, com dívidas e parcelas.',
              limites: 'A Caixa ainda não traz o gasto por mês em 2029. Por ora, ele é a soma dos limites do mês.',
              falta: 'A Caixa ainda não traz o gasto por mês em 2029.',
            }[c.gasto]
          }
        </p>
      </details>
    </>
  )
}
