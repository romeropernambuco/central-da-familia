import { useRef, useState } from 'react'
import { useAcoes } from '../app/contexto'
import { useConfig } from '../app/useConfig'
import type { Escolhas } from '../lib/frasesDoEscapa'

const NENHUMA: Escolhas = {}

/** As respostas do casal ficam guardadas: o que já foi decidido não volta a perguntar. */
export function useEscolhas(mes: string) {
  const { toast } = useAcoes()
  const [guardadas, salvar, falha, lido] = useConfig<Escolhas>('gastos_escolhas', NENHUMA)
  const [gravando, setGravando] = useState(false)
  async function gravar(novas: Escolhas) {
    setGravando(true)
    const ok = await salvar(novas)
    setGravando(false)
    return ok
  }
  const atual = useRef({ guardadas, gravar })
  atual.current = { guardadas, gravar }
  async function escolher(pergunta: string, resposta: string) {
    if (gravando || !lido) return
    // o que subiu vale só para o mês comparado: a resposta do mês passado sai daqui
    const novas = Object.fromEntries(
      Object.entries(guardadas).filter(([k]) => !k.startsWith('subiu:') || k.startsWith(`subiu:${mes}:`)),
    )
    if (novas[pergunta] === resposta) delete novas[pergunta]
    else novas[pergunta] = resposta
    if ((await gravar(novas)) && resposta === 'duas')
      toast('Certo. As duas ficam, e não pergunto de novo.', async () => {
        // tira só esta resposta: o que foi escolhido depois do aviso continua valendo
        const agora = { ...atual.current.guardadas }
        delete agora[pergunta]
        // o erro sobe até a barra de Desfazer, que avisa e guarda a nova tentativa
        if (!(await atual.current.gravar(agora))) throw new Error('A resposta não foi desfeita.')
      })
  }
  return { escolhas: guardadas, escolher, falha, lido, parado: gravando || !lido }
}
