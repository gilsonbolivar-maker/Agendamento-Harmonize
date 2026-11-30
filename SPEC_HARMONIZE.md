# Solicitações na agenda do Harmonize

Mudança mínima no app autenticado (`~/harmonize-final`, **não alterado neste projeto**) para a Jimena e a assistente verem e decidirem os pedidos do link público.

Há um componente de referência em [`src/especificacao/SolicitacoesPendentes.tsx`](src/especificacao/SolicitacoesPendentes.tsx). Ele não entra no fluxo público. No Harmonize, use o `chamar(...)` de `src/lib/api.ts` no lugar de `banco.rpc`.

## O que entra na Agenda

Seção **Solicitações pendentes** visível para `dentista` e `assistente`:

1. Lista com nome, telefone, procedimento, data/hora em `America/Bahia` e observação (como texto).
2. **Confirmar** chama `harmonize_confirmar_solicitacao({ p_id })`, desabilita os botões da linha, recarrega a lista e a agenda (`carregarAgenda`), porque uma marcação com status `marcado` foi criada.
3. **Recusar** pede motivo opcional (até 500 caracteres) e chama `harmonize_recusar_solicitacao({ p_id, p_motivo })`.
4. Se o horário conflitar, mostre a mensagem da RPC e mantenha o pedido pendente. Se outra pessoa já decidiu, atualize a lista. Pedidos com horário passado podem ser recusados.
5. A RPC de confirmação associa o paciente pelo telefone normalizado. Se houver mais de um cadastro com o mesmo número, a equipe precisa revisar antes de confirmar.
6. Opcional: um aviso no menu com a quantidade de pendentes.

## Chamadas

```ts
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

const pendentes = await chamar<Solicitacao[]>('harmonize_listar_solicitacoes', { p_incluir_decididas: false })
await chamar('harmonize_confirmar_solicitacao', { p_id: id })
await chamar('harmonize_recusar_solicitacao', { p_id: id, p_motivo: motivo || null })
```

As três funções checam `harmonize_papel()` no servidor. No front, a seção só precisa aparecer para a equipe.

Fora de escopo: editar `~/harmonize-final` agora, remarcação pelo link público e aviso por e-mail.
