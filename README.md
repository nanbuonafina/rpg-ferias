# Diário de Aventuras · Férias

Aplicação local-first que transforma o planejamento de férias escrito em Markdown (Obsidian) num diário de missões com
estética de RPG. Roda inteiramente no navegador, sem servidor, sem internet e sem contas.

> Em desenvolvimento. Concluídas: **3 — Fundação** e **4 — Interface** (design system pixel art, Dashboard, Daily
> Quests, Quest Log, Campaigns, World Map, Character, Settings básicas). Próxima: **5 — Integração** (notas,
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
| Daily Quests | Sessões do dia (grade × metas da semana), check de cada sessão, metas ligadas, regras do plano do dia |
| Quest Log | Todas as missões com filtros; detalhes, subtarefas, texto original e conclusão com medalha Ouro/Prata |
| Campaigns | Objetivos maiores com progresso, próxima etapa, histórico e linha do tempo |
| World Map | Semanas como regiões (Prólogo → Semana 1…6), estado de exploração e detalhes da região |
| Character | Nível, atributos por trilha, sequências e conquistas |
| Settings | Nome, tema (Noite/Pergaminho), animações, datas das férias, Carnaval, reimportação |

## Como importar o planejamento

1. Abra o app e clique em **Escolher pasta**. Selecione a pasta do Obsidian (ex.: `C:\nan\yo`).
2. Confira a **prévia**: semanas, missões, grade semanal, avisos e subtarefas sugeridas (desmarque as que não quiser).
3. Clique em **Confirmar importação**.

Os arquivos `.md` são **apenas lidos**. O progresso fica salvo no navegador (IndexedDB). Para atualizar depois de editar
no Obsidian, use **Reimportar planejamento**: o progresso é preservado, e missões removidas que tinham progresso viram
órfãs (nunca são apagadas).
