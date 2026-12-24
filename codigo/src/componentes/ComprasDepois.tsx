import type { FuturoSaida } from '../lib/futuro'
import { Din } from './base'

/** Compras marcadas para 2029 ou depois: não aparecem no caixa até 12/2028, mas já saem do que vai render. */
export function ComprasDepois({ saida }: { saida: FuturoSaida }) {
  if (!saida.compras_depois) return null
  return (
    <p className="sub">
      Já descontamos <Din v={saida.compras_depois / 100} /> de compras marcadas para 2029 ou depois.
    </p>
  )
}
