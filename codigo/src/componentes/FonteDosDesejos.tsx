// De onde vem o número de 2029 da aba Desejos, e por que ele pode ser diferente do que está no Planejamento.
import type { useComPrevisao } from '../app/usePrevisaoDaCaixa'
import { FonteDaPrevisao } from './FonteDaPrevisao'

export function FonteDosDesejos({ previsao }: { previsao: ReturnType<typeof useComPrevisao> }) {
  const { ent, estado } = previsao
  if (!ent?.entrada) return null
  if (ent.daCaixa)
    return (
      <div className="desejo-fonte">
        <FonteDaPrevisao previsao={previsao} curta />
        <p className="sub">
          O quadro "Em 2029" soma os desejos à previsão da Caixa. O "cabe?", os meses e o gráfico usam os números da
          Central. O Planejamento ainda não soma os desejos. Se a Caixa já conta com um deles, ele pesa 2 vezes aqui.
        </p>
      </div>
    )
  return (
    <div className="desejo-fonte">
      {estado !== 'sem-login' && <FonteDaPrevisao previsao={previsao} curta />}
      {ent.confirmar?.some(t => t.startsWith('gasto por mês em 2029')) && (
        <p className="sub">Falta informar o gasto de 2029. Por enquanto a conta usa a soma dos limites.</p>
      )}
    </div>
  )
}
