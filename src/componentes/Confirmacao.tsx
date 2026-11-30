import { CLINICA } from '../lib/config'
import { dataCurta, diaSemana, hojeISO, somaDias } from '../lib/datas'
import { linkWhatsApp } from '../lib/util'
import type { Procedimento } from '../lib/tipos'

const NOMES_DIA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']

type Props = {
  procedimento: Procedimento
  dataIso: string
  hora: string
  nome: string
  onNovaSolicitacao: () => void
}

export function Confirmacao({ procedimento, dataIso, hora, nome, onNovaSolicitacao }: Props) {
  const hoje = hojeISO()
  const amanha = somaDias(hoje, 1)
  const rotuloData = dataIso === hoje ? 'hoje' : dataIso === amanha ? 'amanhã' : `${NOMES_DIA[diaSemana(dataIso)]}, ${dataCurta(dataIso)}`
  const mensagem = `Olá! Meu nome é ${nome}. Acabei de pedir um horário de ${procedimento.nome} para ${rotuloData} às ${hora}. Gostaria de confirmar, por favor.`

  return (
    <section className="cartao">
      <h2>Pedido enviado ✓</h2>
      <div className="resumo-envio">
        <p><strong>{procedimento.nome}</strong></p>
        <p>{rotuloData} às {hora}</p>
      </div>
      <p className="aviso" style={{ marginTop: '.9rem' }}>
        Sua solicitação foi recebida como <strong>pendente</strong>. A clínica vai confirmar o horário
        por WhatsApp. Ainda não há atendimento garantido até essa confirmação.
      </p>
      <div className="rodape-acoes" style={{ marginTop: '1.1rem' }}>
        <a className="botao secundario" href={linkWhatsApp(CLINICA.whatsapp, mensagem)} target="_blank" rel="noreferrer">
          Falar no WhatsApp
        </a>
        <button className="ligacao" onClick={onNovaSolicitacao}>Fazer outro pedido</button>
      </div>
    </section>
  )
}
