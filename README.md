# Diário de Aventuras · Férias

Aplicação local-first que transforma o planejamento de férias escrito em Markdown (Obsidian) num diário de missões com
estética de RPG. Roda inteiramente no navegador, sem servidor, sem internet e sem contas.

> Em desenvolvimento. Concluídas: **3 — Fundação** e **4 — Interface** (design system pixel art, Dashboard, Daily
> Quests, Quest Log, Campaigns, World Map, Character, Settings básicas), mais o **Prólogo** e a **preparação para a
> prova de AOC** (roteiro por dia com gabarito lacrado). Próxima: **5 — Integração** (notas,
> dificuldades, próximo passo, extras, histórico, backup e exportação).
> Documentos: [DISCOVERY.md](DISCOVERY.md) (análise) · [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) (plano técnico).

## Requisitos

- Node.js LTS (só para desenvolver e compilar).
- Microsoft Edge ou Chrome (para escolher a pasta do Obsidian; outros navegadores usam seleção de arquivos).

## Comandos

```powershell
npm install
```

```powershell
npm run dev
```

```powershell
npm test
```

```powershell
npm run build
```

- `npm run dev` abre em `http://localhost:5173` com recarga automática.
- `npm run build` gera **um único arquivo** `dist/index.html`. Basta abrir com duplo clique no Edge: não precisa de
  servidor.

## Telas

| Tela | Para quê |
|---|---|
| Dashboard | Nível e XP, progresso das férias com ritmo, contadores, resumo de hoje, metas da semana, próximos eventos |
| Daily Quests | Roteiro do dia (ex.: Dia 1 da prova), sessões do dia (grade × metas da semana), metas ligadas, avisos e regras do dia |
| Quest Log | Todas as missões com filtros; detalhes, subtarefas, texto original e conclusão com medalha Ouro/Prata |
| Campaigns | Objetivos maiores (incluindo as provas) com progresso, próxima etapa, histórico, linha do tempo e material de apoio |
| World Map | Regiões em ordem de data (Preparação AOC → Prólogo 1…3 → Semana 1…6), estado de exploração e detalhes |
| Character | Nível, atributos por trilha, sequências e conquistas |
| Settings | Nome, tema (Noite/Pergaminho), animações, datas das férias, Carnaval, reimportação |

## Como importar o planejamento

1. Abra o app e clique em **Escolher pasta**. Selecione a pasta do Obsidian (ex.: `C:\nan\yo`).
2. Confira a **prévia**: semanas, missões, grade semanal, avisos e subtarefas sugeridas (desmarque as que não quiser).
3. Clique em **Confirmar importação**.

Os arquivos `.md` são **apenas lidos**. O progresso fica salvo no navegador (IndexedDB). Para atualizar depois de editar
no Obsidian, use **Reimportar planejamento**: o progresso é preservado, e missões removidas que tinham progresso viram
órfãs (nunca são apagadas).

### O que o importador reconhece

| No Markdown | Vira |
|---|---|
| `### Semana N (DD–DD/MM)` com bullets `**Trilha:** meta` | Semana com uma missão por trilha (Entregável e `[Prata: …]` extraídos) |
| `### Prólogo N (DD–DD/MM)` | Semana do Prólogo, antes da Semana 1 (chaves `wq:p1:…`) |
| Bullet `**Festas:**`, `**Feriado:**`, `**Obs:**`, `**Carnaval:**` | Observação da semana, não missão |
| Tabela com linhas Seg…Dom | Grade semanal (missões diárias a partir do início das férias) |
| `### Dia N — Ddd DD/MM · Tema` (2 ou mais) | Roteiro por dia: cada dia é uma missão datada com Meta, Entrega, "Dia concluído quando", Teoria/Provas e subtarefas (provas em negrito e inéditas) |
| `### Dia da prova — Ddd DD/MM` | Evento de prova: o dia vira descanso (sessões da grade = bônus) e os bullets viram avisos do dia |
| Seção com "Gabarito" no título | Trechos de conferência ligados aos dias pelas provas citadas (AP2, AP Extra, 2VA…), fechados até você abrir |
| Texto corrido com links `[[…]]` | Plano geral (o documento que mais aponta para os outros) |
| `- [ ] tarefa` em qualquer documento | Tarefa avulsa |
