# Fase 2 — Plano de implementação

> Baseado em [DISCOVERY.md](DISCOVERY.md). Decisões aprovadas: propostas A1–A14, com uma alteração em A1:
> **a grade diária vale a partir de 15/12/2026** (início das férias), e não só a partir de 04/01/2027.

---

## 1. Stack definitiva

| Camada | Escolha | Observação |
|---|---|---|
| Runtime de uso | Arquivo único `dist/index.html` aberto no **Edge** | Sem servidor. Plano B (risco R2): `iniciar.bat` com servidor HTTP mínimo em PowerShell. |
| Linguagem | TypeScript (strict) | |
| UI | React 19 | Estado com `useReducer` + Context. **Sem** Redux/Zustand/React Router. A navegação é um estado `screen`, porque são só 8 telas e não há URLs para compartilhar. |
| Build | Vite 8 + `@vitejs/plugin-react` + `vite-plugin-singlefile` | O singlefile embute JS/CSS no HTML para ele abrir por duplo clique. |
| Estilo | CSS puro com variáveis (`src/styles/`) | Temas = conjuntos de variáveis. |
| Ícones | Sprite SVG próprio em pixel art | Sem dependência. |
| Markdown | Parser próprio (`src/parser/`) | Sem remark nem gray-matter. |
| Persistência | IndexedDB com wrapper próprio (`src/db/`) | |
| Testes | Vitest + `fake-indexeddb` (só em dev) | `fake-indexeddb` simula o IndexedDB no Node para testar a persistência. |

**Dependências de runtime:** `react` e `react-dom`. Mais nenhuma.

Scripts npm:
- `npm run dev` — desenvolvimento, com recarga automática;
- `npm run build` — gera `dist/index.html`;
- `npm test` — roda os testes;
- `npm run typecheck` — checa os tipos.

---

## 2. Modelo de dados

Duas camadas separadas, como combinado:

```
PLANO (derivado dos .md, substituído a cada importação)     ESTADO (seu, nunca apagado por importação)
 ├─ SourceDoc[]      arquivos de origem + hash                ├─ Progress[]  por chave de entidade
 ├─ Region[]         Prólogo, Semana 1..6, Inexplorado*       ├─ AppEvent[]  histórico (log de eventos)
 ├─ WeeklyQuest[]    metas semanais por trilha                ├─ ExtraQuest[] atividades extras
 ├─ ScheduleSlot[]   blocos da grade semanal                  └─ Settings
 ├─ PlanNote[]       regras/observações (P3, Tailandês, ...)
 ├─ GenericQuest[]   checkboxes de docs não reconhecidos
 └─ Overview         texto do plano geral + datas sugeridas
* Regiões são calculadas a partir das semanas + datas de férias, não importadas.
```

### 2.1 Entidades do plano (`src/domain/types.ts`)

```ts
type ISODate = string;           // 'YYYY-MM-DD', no fuso local
type TrackKey = string;          // 'ia' | 'esp32' | 'tailandes' | 'ingles' | 'site' | 'p3' | 'pos' | 'livro' | 'revisao' | 'buffer' | 'carnaval' | ...

interface SourceRef { file: string; line: number }   // de onde veio (arquivo + linha, 1-based)

interface WeeklyQuest {
  key: string;            // chave estável: 'wq:s1:ia' (semana + trilha [+ '-2' se repetir])
  week: number;
  trackKey: TrackKey;
  trackLabel: string;     // texto original do rótulo, ex. 'P3 (domingo)'
  campaignId: string;
  category: CategoryId;
  priority: 1 | 2 | 3;
  title: string;          // primeira frase, sem markdown
  raw: string;            // bullet original COMPLETO, em markdown (nada se perde)
  description: string;    // texto limpo, sem os campos extraídos abaixo
  deliverable?: string;   // 'Entregável: ...'
  silver?: string;        // '[Prata: ...]'
  project?: { name: string; version?: number };
  suggestedSubtasks: string[];   // só sugestões; você aceita na prévia
  dependsOn: string[];           // chaves sugeridas (A: dependências implícitas)
  source: SourceRef;
  hash: string;           // hash do raw, para detectar edição no Obsidian
}

interface ScheduleSlot {
  key: string;            // 'slot:1:ia:0' (dia da semana 0=Dom..6=Sáb, trilha, ocorrência)
  weekday: number;
  block: number;          // coluna de origem (1..3)
  start?: string;         // 'HH:MM'
  end?: string;
  period?: string;        // 'Tarde'
  durationMin?: number;
  trackKey: TrackKey;
  label: string;          // 'Inglês'
  detail?: string;        // 'speaking journal'
  kind: 'session' | 'free' | 'buffer' | 'habit';
  mve: boolean;           // sessão mínima (sexta)
  optional: boolean;      // P3, buffer, livro: bônus, nunca "pendente" ou "atrasado"
  mentions: TrackKey[];   // outras trilhas citadas no detalhe ('deploy + página no site' → site)
  raw: string;
  source: SourceRef;
}

interface PlanNote { key: string; trackKey: TrackKey | 'geral'; title?: string; text: string; source: SourceRef }

interface Plan {
  version: 1;
  importedAt: string;
  docs: SourceDoc[];
  weeks: { number: number; title: string; start: ISODate; end: ISODate; note?: string; source: SourceRef }[];
  weeklyQuests: WeeklyQuest[];
  slots: ScheduleSlot[];
  notes: PlanNote[];
  genericQuests: GenericQuest[];
  overview?: { file: string; paragraphs: string[]; suggestedStart?: ISODate };
  declaredFrequencies: Record<string, string>;   // 'Inglês' → '7x' (usado só para validar)
  warnings: string[];
  orphans: (WeeklyQuest | GenericQuest)[];       // missões que sumiram dos .md mas têm progresso
}
```

### 2.2 Estado do usuário

```ts
type QuestStatus = 'not_started' | 'in_progress' | 'done' | 'paused';   // 'late' é DERIVADO, nunca gravado
type Medal = 'gold' | 'silver';

interface Progress {
  key: string;                    // chave da entidade: 'wq:s1:ia', 'd:2027-01-04:slot:1:ia:0', 'x:...'
  status: QuestStatus;
  medal?: Medal;
  subtasks: { id: string; text: string; done: boolean; origin: 'suggested' | 'user' }[];
  notes: { at: string; text: string; kind: 'note' | 'blocker' }[];
  nextStep?: string;
  completedAt?: string;
  updatedAt: string;
}

interface AppEvent { id?: number; at: string; date: ISODate; type: EventType; key: string; data?: unknown }
interface ExtraQuest { key: string; date: ISODate; title: string; trackKey?: TrackKey; createdAt: string }
```

### 2.3 Missões diárias: geradas, não importadas
`dailyQuestsFor(date, plan, settings)`:
1. Se `date` está fora de [início das férias, fim], devolve vazio.
2. Pega os `ScheduleSlot` do dia da semana (`kind !== 'free'`) e acrescenta os hábitos diários.
3. Liga cada slot à `WeeklyQuest` da mesma trilha na semana que contém `date`. Do Prólogo (15/12–03/01) não há meta: o slot aparece como "prática livre da trilha".
4. Domingo: o slot `p3` liga à missão P3 da semana (crochê na S3, sprint de pós nas S4–S5).
5. Carnaval ligado nas configurações: de 06 a 09/02 todos os slots ficam opcionais ("dias de descanso").
6. Chave da instância: `d:<data>:<slotKey>`. O progresso é gravado nessa chave.

### 2.4 Chaves estáveis e reimportação
- As chaves dependem da **posição semântica** (semana + trilha, dia + trilha + ocorrência), não do texto.
- `merge(planoAntigo, planoNovo, progresso)` classifica cada missão como **nova / alterada (hash diferente) / igual / removida**.
- Missão removida que tem progresso vira **órfã**: continua visível em "Arquivo" e o progresso nunca é apagado.
- A prévia mostra esse diff antes de você confirmar.

---

## 3. Importação dos Markdown

```
Pasta (showDirectoryPicker, só leitura)  ─┐
Seleção de arquivos / arrastar e soltar  ─┴─► {path, text}[] ─► tokenize ─► reconhecedores ─► Plan (rascunho)
                                                                                                   │
                         prévia: semanas, metas, grade, avisos, diff, subtarefas sugeridas ◄────────┘
                                                                                                   │
                                                                   confirmar ─► grava Plan + aplica subtarefas aceitas
```

**Tokenizer** (`parser/blocks.ts`): linhas → blocos com número da linha.
- tipos de bloco: `heading` (nível, texto), `list` (itens com indentação), `table` (cabeçalho + linhas), `paragraph`;
- trata também CRLF, BOM e `|` escapado.

**Reconhecedores** (`parser/recognize/*.ts`): cada um olha os blocos e extrai o que entende. Um mesmo documento pode passar por vários.

| Reconhecedor | Detecta | Produz |
|---|---|---|
| `weeks` | heading com `Semana N` + datas `DD–DD/MM` ou `DD/MM–DD/MM`; sufixo após `):` | semanas + `WeeklyQuest` (bullets `**Trilha:** texto`) |
| `schedule` | tabela com coluna `Dia` e linhas Seg..Dom | `ScheduleSlot` (célula dividida por `·`; horário, faixa, duração `30`/`2h30`, detalhe entre parênteses, `MVE`, `Noite livre`, `Buffer`, `Tarde:`) |
| `frequencies` | `Frequências resultantes: Inglês 7x · …` | valida contra os slots e gera avisos se não bater |
| `notes` | bullets `**Rótulo:** texto` fora de semanas; parágrafos de regra | `PlanNote`; o "Livro … 20 min … qualquer dia" vira hábito diário opcional |
| `overview` | documento sem semanas nem tabela | parágrafos do plano geral; data "15 de dezembro" vira início sugerido |
| `generic` | checkboxes `- [ ]` / `- [x]` em qualquer doc | `GenericQuest` com o caminho de títulos (para docs futuros) |

**Ano das datas:** escolhe o ano em que a data cai a partir do início das férias (dez → 2026, jan/fev → 2027).

**Subtarefas sugeridas (A7):** só aparecem em frases que listam 3 ou mais itens curtos (até 8 palavras), separados por `,` e `e`, respeitando parênteses. Ex.: "Rotular 50 papers (relevante/não), medir precision@5 e comparar 2 prompts ou modelos" → 3 sugestões. Nada é aplicado sem sua confirmação.

**Classificação** (`domain/config.ts`): rótulo → `trackKey` → campanha, categoria e prioridade, conforme A10, A11 e A13. Uma P3 que fala em "pós" vai para a campanha Pós-graduação. Rótulo desconhecido vai para a campanha "Outros" e gera um aviso na prévia.

---

## 4. Persistência

Banco IndexedDB `rpg-ferias`, versão 1:

| Store | Chave | Conteúdo |
|---|---|---|
| `kv` | string | `settings`, `plan`, `dirHandle` (handle da pasta) |
| `progress` | `key` | `Progress` |
| `events` | autoincremento | `AppEvent` (índice por `date`) |
| `extras` | `key` | `ExtraQuest` |

- Escritas imediatas (são poucas e pequenas); o estado inteiro também fica em memória.
- **Backup:** exporta um `.json` com `{settings, plan, progress, events, extras}` e versão. **Restaurar** substitui tudo, com confirmação.
- **Exportar Markdown:** gera `progresso-rpg-AAAA-MM-DD.md` para download (status, medalhas, notas, próximos passos). Nunca escreve na pasta do Obsidian.

---

## 5. Regras de XP (configuráveis em Settings)

Princípio: **o XP é calculado a partir do estado atual**, e não de um contador.
- Desmarcar algo só corrige o valor; não é punição.
- **Atraso nunca tira XP.**
- Mudar as regras recalcula tudo na hora.

| Ação | XP padrão |
|---|---|
| Sessão diária concluída | `5 + 1 a cada 6 min` (IA 60 → 15; Tailandês 15 → 7) |
| Sessão MVE | metade do valor da sessão |
| Subtarefa concluída | 5 |
| Missão semanal **Ouro** | 100 × multiplicador de prioridade |
| Missão semanal **Prata** | 60% do Ouro |
| Prioridade (multiplicador) | P1 = 1,5 · P2 = 1,2 · P3 = 1,0 |
| Atividade extra | 10 |
| Campanha concluída | 200 + conquista |
| Semana explorada (todas as metas não opcionais concluídas) | 50 + conquista |

**Nível:** para subir do nível *n* para *n*+1 são necessários `100 × n` XP. O total acumulado para chegar ao nível *n* é `50·n·(n−1)`.

**Conquistas** (derivadas do estado): primeira missão, primeira semana explorada, 7 dias seguidos com pelo menos 1 sessão (sequência **sem penalidade**: quebrar só zera o contador da sequência atual, não tira nada), 10 sessões de Tailandês, cada campanha concluída, primeira medalha Ouro.

**Status derivados:**
- **Atrasada** = não concluída, prazo (fim da semana) passado e não opcional. É só um aviso visual, sem efeito em XP.
- **Em andamento** = automático quando há sessão ou subtarefa concluída, a não ser que você marque outro status.

**Progresso:**
- missão = 1 se concluída; senão, subtarefas feitas ÷ total × 0,9;
- semana / campanha / geral = média das missões não opcionais;
- **ritmo** = progresso real × fração do período planejado que já passou. Rótulos amigáveis: "no ritmo", "um pouco atrás", "adiantado".

---

## 6. Páginas e componentes

```
src/
  main.tsx, App.tsx            # shell: menu lateral + tela atual
  state/                       # AppContext, reducer, ações, hooks de persistência
  domain/                      # types, config (trilhas/campanhas), calendar, daily, progress, xp, achievements
  parser/                      # blocks, inline, recognize/*, index (parseDocuments)
  import/                      # fileAccess (FS Access + fallback), merge, ImportWizard
  db/                          # idb (wrapper), repo (operações), backup
  ui/                          # design system: Panel, PixelButton, Bar, Badge, Icon, Medal, Tabs, Modal, Empty
  screens/                     # Dashboard, Daily, QuestLog, Campaigns, WorldMap, Character, Progress, Settings
  styles/                      # tokens.css, base.css, themes
tests/fixtures/                # cópia dos seus 3 .md para os testes
```

| Tela | Componentes principais |
|---|---|
| Dashboard | Ficha do personagem (nome, nível, XP), barra de XP, progresso geral + ritmo, contadores (concluídas/pendentes/atrasadas), resumo de hoje, próximos eventos |
| Daily Quests | Lista do dia por horário, check de sessão, card da meta semanal ligada (subtarefas, nota, dificuldade, próximo passo), "+ atividade extra", barra do dia, navegação ← dia → |
| Quest Log | Filtros (semana, campanha, status, categoria), cards de missão com origem (arquivo:linha), medalha, subtarefas |
| Campaigns | Grade de campanhas → detalhe em linha do tempo cronológica (projetos e versões) |
| World Map | Regiões em trilha (Prólogo → S1..S6 → Inexplorado), estado: bloqueada/atual/explorada; painel da semana selecionada |
| Character | Nível, atributos (XP por trilha como atributos: Intelecto = IA, Engenhosidade = ESP32, Línguas = Tailandês + Inglês, Ofício = P3…), conquistas |
| Progress | Barras SVG por campanha, semana e categoria; histórico de conclusão (colunas por dia) |
| Settings | Personagem, datas, Carnaval, regras de XP, tema, pasta de origem / reimportar, categorias, backup / restaurar / exportar .md |

---

## 7. Riscos técnicos e mitigação

| Risco | Mitigação |
|---|---|
| R2 `file://` no Edge (IndexedDB, `showDirectoryPicker`) | **Resolvido na Fase 3.** Teste no Edge headless abrindo `dist/index.html` via `file://`: contexto seguro, `showDirectoryPicker` disponível e IndexedDB gravando. O plano B (`iniciar.bat`) não é necessário. |
| Dados apagados ao limpar o navegador | Backup JSON com 1 clique + lembrete na revisão de domingo. |
| Mudança na estrutura dos `.md` | Reconhecedores tolerantes + prévia com diff + órfãs nunca apagadas + avisos de rótulos desconhecidos. |
| Mudança de fuso ou horário de verão nas datas | Datas sempre como `YYYY-MM-DD` local; aritmética por dia civil, nunca por milissegundos. |
| Escopo crescer | Ordem de entrega abaixo; cada fase fecha com testes e um commit validável. |

---

## 8. Ordem de entrega (commits/PRs)

1. **Fase 3 — Fundação:** projeto, tipos e configuração, parser + testes com os arquivos reais, IndexedDB + testes, motor de missões diárias + testes, importação com prévia (UI mínima).
2. **Fase 4 — Interface:** design system pixel art, layout, Dashboard, Daily Quests, Quest Log, World Map, Campaigns, Character.
3. **Fase 5 — Integração:** status, progresso, XP/níveis, histórico, backup e exportação `.md`.
4. **Fase 6 — Validação:** reimportação/duplicidade, persistência, consumo de recursos, usabilidade.
5. **Fase 7 — Entrega:** README e guia de uso.
