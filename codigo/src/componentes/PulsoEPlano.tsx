// O bloco do Início entre o Resumo da família e os Últimos lançamentos. Só o casal vê e só o casal lê.
import { useSessaoAtual } from '../app/contexto'
import { PlanoDoMes } from './PlanoDoMes'
import { Pulso2029 } from './Pulso2029'
import './pulso-e-plano.css'

export function PulsoEPlano() {
  const { familia } = useSessaoAtual()
  if (familia?.papel !== 'casal') return null
  return (
    <div className="pulso-e-plano">
      <Pulso2029 />
      <PlanoDoMes />
    </div>
  )
}
