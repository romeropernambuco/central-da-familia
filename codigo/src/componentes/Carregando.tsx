import './apoio-f32.css'
import { EstadoVazioVisual } from './EstadoVazioVisual'
import { Erro } from './ilustracoes/figuras'
import { Component, type ReactNode } from 'react'
import { textoDaFalha } from '../falha'
import { Marca } from './Marca'
/** Sem animação: respeita movimento reduzido sem depender de JavaScript/CSS baixado. */
export function Carregando() {
  return (
    <div className="abertura carregando-rota f32-carga" role="status" aria-live="polite">
      <Marca size={48} />
      <b>Central da Família</b>
      <p>Abrindo a Central da Família...</p>
    </div>
  )
}

/** Pedaço do app que não baixou (saiu versão nova e o pedaço velho sumiu do servidor). */
export function ehPedacoQueSumiu(e: unknown): boolean {
  const m = String((e as Error)?.message || e || '')
  return /dynamically imported module|Importing a module script failed|module script|Loading chunk|Failed to fetch/i.test(
    m,
  )
}

/** 15/12 (teste no celular): depois de publicar, quem estava com o app aberto via a tela de erro.
 * Agora recarrega sozinho 1 vez (pega a versão nova); se falhar de novo em 1 minuto, mostra a tela com "Tentar de novo". */
export function recarregarUmaVez(
  agora = Date.now(),
  guarda: Pick<Storage, 'getItem' | 'setItem'> = sessionStorage,
): boolean {
  try {
    const ultima = Number(guarda.getItem('central:recarregou') || 0)
    if (agora - ultima < 60_000) return false
    guarda.setItem('central:recarregou', String(agora))
    location.reload()
    return true
  } catch {
    return false
  }
}

/** Também cobre falhas de download de uma rota lazy depois da abertura. */
export class ProtecaoCarga extends Component<{ children: ReactNode }, { erro: unknown }> {
  state = { erro: null as unknown }
  static getDerivedStateFromError(erro: unknown) {
    return { erro }
  }
  componentDidCatch(erro: unknown) {
    if (ehPedacoQueSumiu(erro)) recarregarUmaVez()
  }
  render() {
    if (!this.state.erro) return this.props.children
    const falha = textoDaFalha(this.state.erro)
    return (
      <div className="abertura" role="alert">
        <EstadoVazioVisual
          ilustracao={<Erro />}
          titulo={falha.titulo}
          frase={falha.texto}
          acao={{ texto: 'Tentar de novo', aoClicar: () => location.reload() }}
        />
      </div>
    )
  }
}
