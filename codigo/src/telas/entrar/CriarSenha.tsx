import './entrar.css'
import { useState } from 'react'
import { KeyRound } from 'lucide-react'
import { Botao } from '../../componentes/base'
import { Icone } from '../../componentes/Icone'
import { Marca } from '../../componentes/Marca'
import { CampoPrivado } from '../../componentes/privacidade'
import { useAcoes, useSessaoAtual } from '../../app/contexto'

/** Regra da senha: 8 ou mais, com letra e número. */
export function problemaDaSenha(senha: string, repetida: string): string | null {
  if (senha.length < 8) return 'A senha precisa ter pelo menos 8 caracteres.'
  if (!/[a-zA-Z]/.test(senha) || !/\d/.test(senha)) return 'Use letras e números na senha.'
  if (senha !== repetida) return 'As duas senhas não são iguais.'
  return null
}

/**
 * Quem entrou pelo link do e-mail cria a senha (primeiro acesso ou esqueci a senha).
 * `pronto` existe quando a tela abre por dentro do app (Trocar senha, em Família e ajustes).
 */
export function CriarSenha({ pronto }: { pronto?: () => void }) {
  const { api } = useSessaoAtual()
  const { trocarSessao, toast } = useAcoes()
  const [senha, setSenha] = useState('')
  const [repetida, setRepetida] = useState('')
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const dentro = !!pronto

  const formulario = (
    <form
      className="card"
      style={{ display: 'grid', gap: 16 }}
      onSubmit={async e => {
        e.preventDefault()
        const problema = problemaDaSenha(senha, repetida)
        if (problema) return setErro(problema)
        setErro('')
        setOcupado(true)
        try {
          await api.criarSenha(senha)
          toast('Senha salva. Da próxima vez, entre com o e-mail e esta senha.')
          if (pronto) pronto()
          else await trocarSessao()
        } catch (er) {
          setErro((er as Error).message)
        } finally {
          setOcupado(false)
        }
      }}
    >
      <h2>{dentro ? 'Trocar a senha' : 'Crie a sua senha'}</h2>
      <p className="sub">
        {dentro
          ? 'Digite a senha nova duas vezes.'
          : 'É só desta vez. Depois você entra com o seu e-mail e esta senha, sem esperar e-mail chegar.'}
      </p>
      <label className="campo">
        <span>Senha nova</span>
        <CampoPrivado
          className="inp"
          type="password"
          autoComplete="new-password"
          value={senha}
          onChange={e => setSenha(e.target.value)}
        />
        <small>Pelo menos 8 caracteres, com letras e números.</small>
      </label>
      <label className="campo">
        <span>Repita a senha</span>
        <CampoPrivado
          className="inp"
          type="password"
          autoComplete="new-password"
          value={repetida}
          onChange={e => setRepetida(e.target.value)}
        />
      </label>
      {erro && (
        <p className="sub" role="alert" style={{ color: 'var(--perigo, #b3261e)' }}>
          {erro}
        </p>
      )}
      <Botao variante="primario" className="full" disabled={ocupado} type="submit" carregando={ocupado}>
        <Icone desenho={KeyRound} />
        Salvar a senha
      </Botao>
      {dentro && (
        <Botao variante="secundario" className="full" type="button" onClick={pronto}>
          Cancelar
        </Botao>
      )}
    </form>
  )

  if (dentro) return formulario
  return (
    <div className="entrar f32-entrada">
      <div className="logo">
        <Marca size={48} />
        <b>Central da Família</b>
      </div>
      {formulario}
    </div>
  )
}

/** Família e ajustes: botão que abre a troca de senha ali mesmo. */
export function TrocarSenha() {
  const { familia } = useSessaoAtual()
  const [aberto, setAberto] = useState(false)
  // a equipe da casa entra só com o código do convite: não tem senha
  if (familia?.papel === 'equipe') return null
  if (aberto)
    return (
      <div style={{ marginTop: 12 }}>
        <CriarSenha pronto={() => setAberto(false)} />
      </div>
    )
  return (
    <button className="btn line" type="button" style={{ marginTop: 12 }} onClick={() => setAberto(true)}>
      <Icone desenho={KeyRound} />
      Trocar a senha
    </button>
  )
}
