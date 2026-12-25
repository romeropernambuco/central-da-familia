import { describe, expect, it } from 'vitest'
import { traduzErro } from './erros'
import { mensagemConvite } from '../telas/entrar/Entrar'

// As frases do banco (sem acento) não mudam; só o texto que a pessoa lê.
const CONFIRMAR = 'confirme o seu e-mail com o codigo de 6 numeros antes de entrar na familia'
const REENTRAR = 'entre com o codigo de 6 numeros enviado pro e-mail do convite'

describe('recusa do convite por e-mail ensina o link, não o código', () => {
  it.each([CONFIRMAR, REENTRAR])('%s', doBanco => {
    const texto = traduzErro({ message: doBanco, code: '42501' }).message
    expect(texto).not.toMatch(/c[óo]digo|n[úu]meros/i)
    expect(texto).toContain('"Primeiro acesso ou esqueci a senha"')
    expect(texto).toMatch(/link/)
    // a pessoa já está dentro do app quando lê: precisa sair antes de pedir o link
    expect(texto).toMatch(/\bsaia\b/i)
  })

  it.each([CONFIRMAR, REENTRAR])('a tela de entrada mostra o texto inteiro, sem trocar por outro: %s', doBanco => {
    const texto = traduzErro({ message: doBanco, code: '42501' }).message
    expect(mensagemConvite(texto)).toBe(texto)
  })
})
