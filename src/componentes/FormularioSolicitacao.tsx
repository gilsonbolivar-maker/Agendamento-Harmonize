import { useState } from 'react'
import { telefoneMascara, telefoneValido } from '../lib/util'
import { dataCurta, diaSemana, hojeISO, somaDias } from '../lib/datas'
import { enviarSolicitacao } from '../lib/api'
import type { Procedimento } from '../lib/tipos'

const NOMES_DIA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']

type Props = {
  procedimento: Procedimento
  dataIso: string
  hora: string
  onEnviado: (nome: string) => void
  onVoltar: () => void
}

export function FormularioSolicitacao({ procedimento, dataIso, hora, onEnviado, onVoltar }: Props) {
  const [nome, setNome] = useState('')
  const [telefone, setTelefone] = useState('')
  const [observacao, setObservacao] = useState('')
  const [consentimento, setConsentimento] = useState(false)
  const [honeypot, setHoneypot] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  const hoje = hojeISO()
  const amanha = somaDias(hoje, 1)
  const rotuloData = dataIso === hoje ? 'hoje' : dataIso === amanha ? 'amanhã' : `${NOMES_DIA[diaSemana(dataIso)]}, ${dataCurta(dataIso)}`

  function validar(): string | null {
    if (nome.trim().length < 3) return 'Informe seu nome completo.'
    if (!telefoneValido(telefone)) return 'Informe um telefone válido com DDD.'
    if (!consentimento) return 'É necessário aceitar o uso dos dados para agendar.'
    return null
  }

  async function enviar(e: React.FormEvent) {
    e.preventDefault()
    const problema = validar()
    if (problema) { setErro(problema); return }
    setErro(null)
    setEnviando(true)
    try {
      await enviarSolicitacao({
        nome: nome.trim(),
        telefone,
        data: dataIso,
        hora,
        servicoId: procedimento.id,
        observacao: observacao.trim(),
        consentimento,
        honeypot,
      })
      onEnviado(nome.trim())
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível enviar sua solicitação.')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <section className="cartao">
      <button type="button" className="voltar" onClick={onVoltar}>‹ Voltar</button>
      <h2>Seus dados</h2>
      <p className="ajuda" style={{ margin: '.3rem 0 .9rem' }}>{procedimento.nome} · {rotuloData} às {hora}</p>
      <form className="formulario" onSubmit={enviar}>
        <label className="campo">
          <span>Nome completo</span>
          <input value={nome} onChange={e => setNome(e.target.value)} autoComplete="name" maxLength={120} required />
        </label>
        <label className="campo">
          <span>WhatsApp</span>
          <input
            value={telefoneMascara(telefone)}
            onChange={e => setTelefone(e.target.value)}
            inputMode="tel"
            autoComplete="tel"
            placeholder="(77) 99999-9999"
            required
          />
        </label>
        <label className="campo">
          <span>Observação (opcional)</span>
          <textarea value={observacao} onChange={e => setObservacao(e.target.value)} maxLength={500} />
        </label>

        <div className="sr-only">
          <label htmlFor="nao_preencher">Não preencher este campo</label>
          <input
            id="nao_preencher"
            name="nao_preencher"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={honeypot}
            onChange={e => setHoneypot(e.target.value)}
          />
        </div>

        <label className="campo" style={{ flexDirection: 'row', display: 'flex', alignItems: 'flex-start', gap: '.6rem', fontWeight: 400 }}>
          <input type="checkbox" checked={consentimento} onChange={e => setConsentimento(e.target.checked)} style={{ marginTop: '.2rem' }} />
          <span style={{ fontSize: '.88rem' }}>
            Autorizo o uso destes dados apenas para agendar e entrar em contato sobre este pedido.
            Este pedido não garante o horário até a clínica confirmar.
          </span>
        </label>

        {erro && <p className="erro">{erro}</p>}

        <div className="acoes-envio">
          <button type="submit" className="primario" disabled={enviando}>
            {enviando ? 'Enviando…' : 'Pedir horário'}
          </button>
        </div>
      </form>
    </section>
  )
}
