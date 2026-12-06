# Fase 1 — Discovery e análise

> Status: concluída, **aguardando suas respostas às ambiguidades (seção 5)** antes da Fase 2.
> Data da análise: 06/12/2026.

---

## 1. O que existe hoje

### Diretório de trabalho
`C:\rpg-ferias` está **vazio** (sem código nem git).

### Ambiente da máquina (verificado)
| Item | Situação | Impacto |
|---|---|---|
| Node.js / npm | **Não instalado** | Necessário só para *desenvolver/compilar* (Vite, TypeScript, testes). Não é necessário para *usar* o app depois de compilado. |
| Git | Não instalado | Opcional. Recomendo para versionar, mas não é obrigatório. |
| Python | Só o atalho da Microsoft Store (não é um Python real) | Não vou usar. |
| Navegador | **Microsoft Edge** (Chromium). Chrome e Firefox não encontrados. | Ótimo: o Edge suporta a *File System Access API* (ler uma pasta local). |
| Disco C: | ~123 GB livres | Sem problema. App compilado deve ter < 1 MB; Node + dependências de dev ~250–350 MB. |

### Arquivos de planejamento (`C:\nan\yo`)
São **3 arquivos**, pequenos (6,3 KB no total), **sem frontmatter YAML, sem checkboxes `- [ ]`, sem tags**.

| Arquivo | Tipo de conteúdo | Estrutura |
|---|---|---|
| `plano de férias.md` | Visão geral e motivação | Texto corrido (4 parágrafos), 2 wikilinks, um "ps." |
| `cronograma semanal.md` | **Rotina semanal fixa** (grade de horários) | Título `##`, regra em parágrafo, **tabela GFM** (dia × 3 blocos), linha de frequências, regras do P3 em lista, regra do Tailandês |
| `detalhamento das semanas.md` | **Metas de cada semana** | 6 títulos `###` "Semana N (DD–DD/MM)", cada um com lista de bullets `**Trilha:** descrição` |

---

## 2. Análise do conteúdo

### 2.1 `plano de férias.md` — a "história" da jornada
Não tem tarefas; tem **objetivos e motivação**, que viram descrição das campanhas:

- **Período:** férias da Rural (UFRPE) "começam agora no dia 15 de dezembro (acho que vai até março)".
- **Foco:** prática, projetos, mão na massa.
- **Objetivo de carreira:** IA/ML → projetos → iniciar pós-graduação → (talvez) mestrado após CC na UFRPE.
- **Objetivo pessoal:** reduzir uso de IA no dia a dia → atividades manuais: **eletrônica**, **desenho** (traços simples/legais, não profissional), **guitarra**, **cerâmica fria / crochê**.
- Links: `[[grade semanal]]` e `[[detalhamento das semanas]]`.
- "ps.1": a própria ideia deste app.

### 2.2 `cronograma semanal.md` — a rotina (template diário)
É a fonte das **Daily Quests**. Padrões identificados:

- **Regra geral:** dias úteis 18h–20h sem tela de estudo; blocos das 20h00 até no máximo 22h00.
- **Tabela:** linhas = dias (Seg…Dom), colunas = Bloco 1/2/3 + Total.
- **Formato de cada atividade numa célula:** `HH:MM Atividade DURAÇÃO (detalhe opcional)`
  - duração em minutos (`30`, `60`, `15`) ou horas (`2h30`, `1h30`);
  - às vezes faixa de horário: `10:15–12:45 IA 2h30 (pausa no meio)`;
  - **várias atividades na mesma célula** separadas por ` · `;
  - marcadores especiais: `MVE` (sexta), `**Noite livre**`, `_Buffer_ 30 (repõe o que faltou ou folga)`, `P3 rotativo 1h30 (lazer ativo)`, `revisão semanal 20`, `—` (vazio).
- **Linha de frequências** (`Inglês 7x · IA 7x · ESP32 3x · Tailandês 4x · site 1x · P3 1–2x`): confere exatamente com a tabela → **vou usar como teste automático do parser**.
- **Regras do P3** (prioridade 3, "sem virar obrigação"):
  - Livro: 20 min antes de dormir, qualquer dia, lazer. Entregável: 1 frase por capítulo no `log.md`.
  - Cerâmica fria / crochê / desenho: revezam no domingo à tarde. Entregável: foto da peça/sketch.
  - Pós-graduação: sprint de 2 domingos (semanas 4 e 5).
- **Regra do Tailandês:** cada sessão = Anki do alfabeto + 3 frases novas faladas e gravadas.

Rotina semanal resultante (o que o app mostraria em "Hoje"):

| Dia | Missões do dia |
|---|---|
| Seg | Inglês 30 (speaking journal) · IA 60 · Tailandês 15 |
| Ter | Inglês 30 (leitura de paper) · IA 60 |
| Qua | Inglês 25 (voz com IA) · IA 40 · ESP32 40 |
| Qui | Inglês 30 (README) · IA 60 · Tailandês 15 |
| Sex | Inglês MVE 10 · IA MVE 20 · noite livre |
| Sáb | Inglês 30 (show & tell) · IA 2h30 · ESP32 90 · Tailandês 20 · Buffer 30 |
| Dom | Inglês 30 (revisão) · Tailandês 20 · ESP32 45 · IA 45 (deploy + site) · P3 1h30 · Revisão semanal 20 |

### 2.3 `detalhamento das semanas.md` — as metas (missões semanais)
É a fonte do **Quest Log**, **World Map** e **Campaigns**.

- **6 semanas**, de **04/01 a 14/02** (segunda a domingo). O ano não está escrito; **04/01/2027 cai numa segunda-feira**, então inferi **2027**.
- Cada bullet = **uma missão semanal de uma trilha**: `**IA:**`, `**ESP32:**`, `**Tailandês:**`, `**Site:**`, `**P3:**`, `**P3 (domingo):**`, `**Inglês:**`, `**Carnaval:**`.
- Dentro do texto aparecem campos reconhecíveis:
  - `Entregável: …` → critério de conclusão (ex.: "vídeo de 15 s + commit");
  - `**[Prata: …]**` → **versão mínima aceitável** da missão (sistema de medalhas que você já usa!);
  - versões de projeto: `Radar v1`, `Preço Certo v0/v1`, `Ask my Papers v0/v1`.
- Semana 5 tem sufixo no título: `: semana com folga para o Carnaval (~06–09/02)`.

**Projetos (cadeias de missões) identificados:**

| Projeto | Semanas | Trilha |
|---|---|---|
| Paper Radar (v1 → evals) | 1–2 | IA |
| Preço Certo (v0 → v1) | 3–4 | IA |
| Ask my Papers (v0 → v1) | 5–6 | IA |
| Fundamentos ESP32 (LED/PWM → sensores → Wi-Fi/HTTP) | 1–3 | ESP32 |
| Lâmpada de promoção (protótipo → acabamento → README) | 4–6 | ESP32 |
| Site pessoal (v0 About → página Paper Radar → página do ESP32/projetos) | 1–2 (+ domingos) | Site |
| Tailandês (alfabeto → frases → tons → diálogo → leitura) | 1–6 | Tailandês |
| Sprint de pós-graduação (pesquisa → matriz de decisão) | 4–5 | P3 |

**Dependências implícitas** (não estão escritas como "depende de", mas o texto as implica — vou apresentá-las como *sugeridas*, para você confirmar):
- Evals do Radar (S2) ← Radar v1 (S1). Página do Paper Radar no site (S2) ← Radar v1.
- Preço Certo v1 (S4) ← v0 (S3). **Lâmpada de promoção (S4) ← endpoint `/status` do Preço Certo v1 (S4)** e Wi-Fi/HTTP do ESP32 (S3).
- Ask my Papers v0 (S5) ← papers salvos pelo Radar. v1 (S6) ← v0.
- Acabamento da lâmpada (S5) e README do ESP32 (S6) ← protótipo (S4).
- Sprint de pós parte 2 (S5) ← parte 1 (S4).

### 2.4 Relação entre os arquivos (o ponto mais importante)
O planejamento tem **dois eixos que se cruzam**:

```
             ROTINA (cronograma semanal)          METAS (detalhamento das semanas)
             "quando e quanto tempo"               "o que entregar nesta semana"
Seg 04/01 ─ IA 60 min ──────────────┐
Ter 05/01 ─ IA 60 min ──────────────┤
...                                  ├──► Missão semanal "IA · Semana 1: Radar v1 …"
Sáb 09/01 ─ IA 2h30 ────────────────┤
Dom 10/01 ─ IA 45 (deploy + site) ──┘
```

Ou seja: **as missões diárias não estão escritas dia a dia**. Elas são geradas combinando a grade (dia da semana + horário + duração) com a meta da trilha naquela semana. Nada precisa ser inventado: "hoje, 20:35, IA 60 min → avançar em *Radar v1: ranqueamento por embeddings…*".

---

## 3. Funcionalidades necessárias (derivadas dos documentos)

Priorizadas pelo que seus arquivos realmente contêm:

| # | Funcionalidade | Fonte nos arquivos | Prioridade |
|---|---|---|---|
| 1 | Importar pasta/arquivos `.md`, prévia e confirmação | todos | MVP |
| 2 | **Daily Quests**: blocos do dia com horário/duração, ligados à meta semanal da trilha | cronograma + detalhamento | MVP |
| 3 | Marcar/desmarcar sessão, notas, dificuldades, próximo passo, atividade extra | requisito 4.3 | MVP |
| 4 | **Missões semanais** com critério "Entregável" e medalha **Prata/Ouro** | detalhamento | MVP |
| 5 | **World Map**: 6 regiões (semanas) + progresso e status | detalhamento | MVP |
| 6 | Dashboard: nível, XP, hoje, pendentes, atrasadas, próximos eventos | derivado | MVP |
| 7 | Campaigns (trilhas) com cadeias de projeto em ordem cronológica | todos | MVP+ |
| 8 | XP, níveis, conquistas (não punitivo) | requisito 4.6 | MVP+ |
| 9 | Progress (por semana, trilha, categoria, histórico) | derivado | v2 |
| 10 | Backup JSON, restauração, exportar progresso em `.md` novo | requisito 4.8 | MVP+ |
| 11 | "Revisão semanal" de domingo como ritual no app (fechar a semana) | cronograma (Dom 19:30) | v2 |
| 12 | Buffer de sábado sugerindo pendências da semana | cronograma (Sáb 17:10) | v2 |

Fora de escopo por agora (não aparece nos documentos ou é desnecessário): cronômetro/pomodoro, notificações, mapa com movimentação, sincronização entre dispositivos.

---

## 4. Arquitetura proposta

### 4.1 Visão geral

```
 C:\nan\yo\*.md  ──(somente leitura)──►  PARSER  ──►  PRÉVIA  ──►  MERGE
 (fonte original, Obsidian)              (TS puro)     (você confirma)  │
                                                                         ▼
                                    IndexedDB (no navegador): estado do app
                                    · entidades importadas (com origem/linha)
                                    · progresso, notas, histórico de eventos
                                    · configurações, XP (calculado)
                                                                         │
                                                       UI React (Edge) ◄─┘
                                                                         │
                                       Exportar: backup .json / progresso .md (arquivo NOVO)
```

### 4.2 Decisões e justificativas

| Decisão | Escolha | Por quê |
|---|---|---|
| Tipo de app | **SPA local, sem servidor**, compilada em **um único `index.html`** (todo JS/CSS embutido) aberta no Edge | Zero processo rodando além da aba do navegador. Nada de Electron, Docker ou backend. Abre com duplo clique / favorito. |
| Linguagem/UI | React + TypeScript + Vite | Sua sugestão; ecossistema e tipagem ajudam a manutenção. React ~45 KB gzip é irrelevante para RAM neste tamanho de app. (Preact seria a troca se quisermos ainda menos — avalio na Fase 2.) |
| Estilo | **CSS puro com variáveis CSS** (sem Tailwind) | A UI pixel art é muito customizada (bordas em degrau, molduras de menu); Tailwind traria configuração sem ganho. Temas = troca de variáveis. |
| Ícones | **Sprite SVG próprio em pixel art** (~20 ícones) em vez de Lucide | Combina com a identidade "diário de aventuras" e não adiciona dependência. Lucide só se faltar algo. |
| Fonte | 1 fonte pixel (licença OFL, embutida localmente) só para títulos + fonte do sistema para textos | Legibilidade + clima de jogo, sem internet. |
| Parser Markdown | **Parser próprio, baseado em linhas** (~300 linhas TS) — **sem remark e sem gray-matter** | Seus arquivos usam só títulos, listas, tabelas, negrito/itálico e wikilinks; não há frontmatter. Um parser dedicado reconhece padrões específicos (semana, trilha, Prata, Entregável, horários) que o remark não entenderia de qualquer forma. |
| Persistência | IndexedDB com wrapper próprio pequeno | Nativo do navegador, sem banco pesado. |
| Acesso à pasta | **File System Access API** (`showDirectoryPicker`, só leitura) no Edge, com o "handle" da pasta salvo → reimportar = 1 clique (o Edge pede confirmação de permissão por sessão). **Fallback:** selecionar arquivos / arrastar e soltar `.md`. | Sem backend. Não precisa de `.zip` (evita mais uma biblioteca). |
| Testes | Vitest (parser e regras de XP/progresso) | Leve, integrado ao Vite. |
| Node.js | Instalar **Node LTS** só para desenvolver/compilar | Ver risco R1. |

### 4.3 Separação fonte × estado (regras de integração)
- **Chave estável por posição semântica**, não pelo texto: ex. `detalhamento das semanas.md › Semana 1 › IA`. Se você editar o texto no Obsidian, o progresso continua ligado à mesma missão.
- **Hash do conteúdo** guardado junto: na reimportação, se o texto mudou, a prévia mostra "texto atualizado" (sem perder progresso); se a missão sumiu, ela fica "órfã" e você decide (manter/arquivar/religar).
- Cada entidade guarda **arquivo de origem + linha + texto original completo** (nada é descartado nem resumido).
- **Nunca escreve em `C:\nan\yo`.** Exportação gera arquivo novo para download.
- Daily quests geradas: `data → semana (pelo intervalo) → linha do dia → blocos`, cada bloco ligado à missão semanal da trilha. Instância com chave `daily:2027-01-04:ia`.
- **XP calculado a partir do histórico de eventos** (concluí, desmarquei…), não um contador solto → mudar as regras de XP recalcula tudo, e nunca há perda por atraso.

### 4.4 Telas
Dashboard · Daily Quests · Quest Log · Campaigns · World Map · Character · Progress · Settings (+ assistente de importação). Primeira entrega: Importação, Daily Quests, Dashboard, Quest Log, World Map.

---

## 5. Ambiguidades — preciso das suas decisões

Estas podem mudar o significado do planejamento, por isso não decidi sozinho. Ao lado de cada uma, a **proposta padrão** que eu sigo se você concordar.

**A1. Período das férias.** O plano diz férias de **15/12 até ~março**, mas as semanas detalhadas vão de **04/01 a 14/02/2027**. Ficam sem plano 15/12–03/01 (≈3 semanas) e 15/02–março.
→ *Proposta:* férias configuráveis (15/12/2026 → data a definir). Antes de 04/01 o mapa mostra uma região "Prólogo" e o dashboard uma contagem regressiva; depois de 14/02, "Terras inexploradas" (você pode adicionar semanas no `.md` depois e reimportar). A grade diária **só vale a partir de 04/01** — ou você quer que ela já valha em dezembro?

**A2. Ano.** Assumo **2027** para as semanas (04/01/2027 é segunda-feira). Correto?

**A3. Link quebrado.** `plano de férias.md` aponta para `[[grade semanal]]`, mas o arquivo se chama `cronograma semanal.md`. Assumo que são o mesmo documento.

**A4. A grade é igual em todas as 6 semanas?** → *Proposta:* sim, a mesma rotina se repete; muda só a meta de cada trilha.

**A5. "Prata".** Entendo como a versão mínima aceitável, e a descrição completa como "Ouro". → *Proposta:* ao concluir uma missão semanal você escolhe **Ouro** (100% do XP) ou **Prata** (60%). Missões sem "[Prata]" só têm Ouro. Faz sentido?

**A6. "MVE".** Aparece na sexta e no Carnaval ("modo MVE"). Entendo como "mínimo viável" (sessão curta só para manter o hábito). Correto? Qual é a sigla por extenso, para o app exibir?

**A7. Subtarefas.** As metas são frases, sem checklists. Quebrá-las automaticamente pode alterar o sentido.
→ *Proposta:* o texto completo fica como descrição; o "Entregável" vira critério de conclusão; e, **na prévia de importação**, o app *sugere* subtarefas só a partir de enumerações explícitas (ex.: "LED, botão, monitor serial e PWM" → 4 itens), que você aceita, edita ou recusa. Alternativa: nenhuma subtarefa automática, você cria no app quando quiser.

**A8. Carnaval.** O título da Semana 5 fala em folga ~06–09/02, mas 08 e 09/02 (seg e ter) caem na Semana 6. E depende de ser feriado no seu trabalho.
→ *Proposta:* um ajuste nas Configurações ("Carnaval é folga no trabalho: sim/não"); se sim, 06–09/02 aparecem como "dias de descanso", com 1 dia sugerido para avançar, sem gerar atraso.

**A9. Guitarra (e desenho).** Guitarra aparece no plano como objetivo, mas **não está na grade nem nas semanas**; desenho só entra no rodízio do P3.
→ *Proposta:* mostrar guitarra como objetivo da campanha manual "sem missões planejadas ainda" (não invento sessões). Ou prefere deixar fora por enquanto?

**A10. Como agrupar as campanhas.**
→ *Proposta (por trilha, fiel aos arquivos):* **IA/ML** (Paper Radar, Preço Certo, Ask my Papers) · **Eletrônica/ESP32** (fundamentos, Lâmpada de promoção) · **Tailandês** · **Inglês** · **Site/Portfólio** · **Pós-graduação & mestrado** · **Ofícios manuais/P3** (crochê, cerâmica, desenho, guitarra, livro). Alternativa: as 3 macro-campanhas do seu exemplo (Aprimoramento técnico / Projetos / Desenvolvimento pessoal), com as trilhas dentro.

**A11. Categorias.** → *Proposta de mapeamento:* Inglês, Tailandês → **Estudos**; IA, Site → **Desenvolvimento**; ESP32 → **Projetos pessoais**; P3 (crochê, cerâmica, desenho, livro) → **Lazer**; Pós-graduação, Revisão semanal, Buffer → **Organização**. Ok?

**A12. Inglês.** Só tem meta semanal na Semana 6; nas outras, as sessões diárias têm temas (speaking journal, leitura de paper, voz com IA, README, show & tell, revisão). → *Proposta:* Inglês vale XP pelas sessões diárias; a apresentação da S6 é a missão "chefe" da campanha.

**A13. Prioridades.** Os arquivos só definem **P3** explicitamente. → *Proposta:* IA = P1, ESP32/Inglês/Tailandês/Site = P2, P3 = P3 (lazer, com XP bônus e nunca "atrasado"). Confirma, ou a ordem é outra?

**A14. Itens soltos.** "Radar v1" sugere que já existe um v0 (assumo que está fora do escopo das férias). O `log.md` do livro não está na pasta e o livro não é nomeado → o hábito "Livro 20 min" vira missão diária opcional, sem título de livro.

---

## 6. Riscos técnicos identificados

| # | Risco | Mitigação |
|---|---|---|
| R1 | **Node.js não está instalado** — preciso dele para criar o projeto (Vite/TS/testes). | Instalar Node LTS (~100 MB). Depois de compilado, o app roda sem Node. Alternativa sem Node existe (JS puro sem build), mas perde TypeScript e testes — não recomendo. |
| R2 | Abrir `index.html` via `file://`: confirmar que o Edge mantém IndexedDB e permite `showDirectoryPicker` nesse contexto. | Validar logo no início da Fase 3. Plano B: script `iniciar.bat` com servidor HTTP mínimo em PowerShell (nativo do Windows, sem instalar nada). |
| R3 | Dados no IndexedDB podem ser apagados se você limpar os dados de navegação do Edge. | Backup JSON com 1 clique + lembrete na revisão semanal de domingo. |
| R4 | Você muda a estrutura dos `.md` no Obsidian (ex.: renomeia "Semana 1"). | Parser tolerante (variações de título, acentos, datas) + prévia com diff antes de aplicar + missões órfãs nunca são apagadas. |
| R5 | Células da tabela com formatos variados (`·`, faixas `10:15–12:45`, `2h30`, `~5h`). | Testes com as linhas reais da sua grade; a linha de frequências serve de verificação automática. |

---

## 7. Próximo passo

Responder às ambiguidades **A1–A14** (pode ser só "concordo com as propostas" e as exceções) e autorizar a **instalação do Node.js LTS**. Com isso, sigo para a **Fase 2** e produzo o `IMPLEMENTATION_PLAN.md` (stack definitiva, modelo de dados, regras de XP, páginas/componentes).
