// Componente de referência para o SPEC_HARMONIZE.md — não é usado pelo
// agendamento público. Mostra como a agenda autenticada pode listar e decidir
// os pedidos. No Harmonize, troque `banco.rpc` pelo `chamar(...)` de src/lib/api.ts.
import { useEffect, useState } from 'react'
import { banco } from '../lib/supabase'

type Solicitacao = {
  id: string
  nome: string
  telefone: string
  servico_id: number
  procedimento: string
  inicio: string
  fim: string
  observacao: string | null
  status: 'pendente' | 'confirmada' | 'recusada' | 'expirada'
  motivo_recusa: string | null
  criado_em: string
  decidido_em: string | null
}

export function SolicitacoesPendentes() {
  const [solicitacoes, setSolicitacoes] = useState<Solicitacao[] | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState<string | null>(null)

  async function recarregar() {
    const { data, error } = await banco.rpc('harmonize_listar_solicitacoes', { p_incluir_decididas: false })
    if (error) { setErro(error.message); return }
    setErro(null)
    setSolicitacoes((data || []) as Solicitacao[])
  }

  useEffect(() => { void recarregar() }, [])

  async function confirmar(id: string) {
    setOcupado(id)
    const { error } = await banco.rpc('harmonize_confirmar_solicitacao', { p_id: id })
    setOcupado(null)
    if (error) { setErro(error.message); return }
    await recarregar()
  }

  async function recusar(id: string) {
    const motivo = window.prompt('Motivo da recusa (opcional):') || ''
    setOcupado(id)
    const { error } = await banco.rpc('harmonize_recusar_solicitacao', { p_id: id, p_motivo: motivo || null })
    setOcupado(null)
    if (error) { setErro(error.message); return }
    await recarregar()
  }

  if (erro) return <p className="erro">{erro}</p>
  if (solicitacoes === null) return <p className="ajuda">Carregando solicitações…</p>
  if (solicitacoes.length === 0) return <p className="vazio">Nenhuma solicitação pendente.</p>

  return (
    <div style={{ display: 'grid', gap: '.6rem' }}>
      {solicitacoes.map((s) => (
        <div key={s.id} className="cartao">
          <strong>{s.nome}</strong> — {s.telefone}
          <div>{s.procedimento} · {new Date(s.inicio).toLocaleString('pt-BR', { timeZone: 'America/Bahia' })}</div>
          {s.observacao && <div className="ajuda">{s.observacao}</div>}
          <div style={{ display: 'flex', gap: '.5rem', marginTop: '.5rem' }}>
            <button type="button" className="primario" disabled={ocupado === s.id} onClick={() => confirmar(s.id)}>Confirmar</button>
            <button type="button" disabled={ocupado === s.id} onClick={() => recusar(s.id)}>Recusar</button>
          </div>
        </div>
      ))}
    </div>
  )
}
