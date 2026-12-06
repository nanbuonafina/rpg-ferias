# Cronograma de Estudo — Avaliação Final de AOC (14064 · UFRPE)

**Prova:** terça, 15/12/2026
**Período de preparo:** domingo 06/12 → segunda 14/12 (9 dias)
**Método:** resolver questões primeiro, consultar teoria só para destravar. Cada dia tem **meta**, **entrega** e **critério de "dia concluído"**.

---

## 1. O que as provas anteriores mostram

| Avaliação | Conteúdo | Tipo de questão predominante |
|---|---|---|
| AP2 (10/09) | Linguagem de máquina MIPS | Escrever assembly (fatorial, laços aninhados), MIPS → Python/Java, **decodificar hexa/binário → instrução e simular execução** |
| AP3 (24/09) | Processador | Caminho crítico do monociclo (latências), fração de uso de blocos, sinais de controle, RISC × CISC, monociclo × multiciclo × pipeline |
| AP Extra (08/10) | Revisão 1ª unidade | Caminho crítico (inclui JUMP), **speedup de pipeline com stalls**, **ponto flutuante de 8 bits**, simular assembly com memória |
| AP4 (05/11) | Hierarquia de memória | CPI efetivo e TMAM com L1/L2, montagem de memória com pastilhas SRAM, **tag/linha/palavra (direto, associativo, conjunto)**, comparar caches por miss rate |
| AP5 (12/11) | Memória virtual e E/S | Bits de página/offset, tradução de endereço, **NRU, segunda chance, relógio, LRU**, tabela multinível, polling × interrupção, arbitragem de barramento |
| 2VA (26/11) | 2ª unidade | Pastilhas SRAM, **tabela tag/índice/hit-miss**, substituição de páginas (2 próximas vítimas), arquiteturas paralelas (V/F), DMA em modo bloco, tamanho de bloco × miss rate |

**Padrões de complexidade:**
- ~70% das questões são **cálculo/execução passo a passo** (tabelas, endereços, ciclos). Pontuação vem de método + resultado, então **mostre o raciocínio**.
- ~30% são **conceituais curtas** (justifique, V/F com correção, compare tecnologias).
- O professor reutiliza enunciados do Patterson/Hennessy e do Stallings com números trocados. Saber os exercícios clássicos desses livros é a melhor aposta.
- Atenção ao uso solto de **b** × **B** (ex.: "4kb" significando 4 KB). Na prova, **escreva a sua interpretação** antes de calcular.

> Suposição: a final cobre as duas unidades. A AP1 não estava nos anexos. Por isso incluí representação numérica e desempenho (que aparecem na AP Extra). Se o professor informar outro recorte, ajuste os dias 1–5.

---

## 2. Rotina diária (~3h, adaptável)

| Bloco | Tempo | O que fazer |
|---|---|---|
| Aquecimento | 15 min | Refazer de cabeça 1 questão do dia anterior |
| Teoria-relâmpago | 30 min | Só o necessário para as questões do dia (slides/livro/resumo) |
| Questões de prova | 1h30 | Refazer as questões das provas **sem olhar a resolução antiga**, cronometrado |
| Questões inéditas | 30 min | Exercícios novos listados no dia |
| Correção + caderno de erros | 15 min | Conferir no gabarito (seção 5) e registrar cada erro |

**Caderno de erros** (entrega contínua): para cada erro, anote *questão → o que errei → regra correta → como vou reconhecer da próxima vez*.

---

## 3. Cronograma

### Dia 1 — Dom 06/12 · MIPS I: formatos e decodificação
**Meta:** decodificar e codificar qualquer instrução R/I/J e simular um trecho com desvio.
- Teoria: formatos R (op|rs|rt|rd|shamt|funct), I (op|rs|rt|imm), J (op|addr). Numeração dos registradores ($t0–$t7 = 8–15, $s0–$s7 = 16–23). Cálculo do alvo do `beq`/`bne`: `PC + 4 + imm×4`.
- Provas: **AP2 Q4 (a–d)**, **AP Extra Q4 (a, b)**.
- Inéditas:
  1. Decodifique `0x02328020`.
  2. Codifique em hexa: `lw $t2, 12($s3)` e `beq $t0, $t1, -3`.

**Entrega:** folha com a AP2 Q4 resolvida em tabela (endereço → campos binários → instrução → efeito nos registradores e na memória) + as 2 inéditas.
**Dia concluído quando:** você acertar a AP2 Q4 inteira em ≤ 25 min.

---

### Dia 2 — Seg 07/12 · MIPS II: tradução C/Python ↔ assembly
**Meta:** escrever laços, `if/else` e acessos a array sem consulta.
- Teoria: `slt` + `beq/bne` para comparações, `sll` para multiplicar índice por 4, `mult`/`mflo`, padrão de laço (teste no topo, `j` no final).
- Provas: **AP2 Q1** (fatorial iterativo), **AP2 Q2** (MIPS → código), **AP2 Q3** (laço aninhado `D[4*j] = i + j`).
- Inéditas (verifique rodando no simulador **MARS**):
  1. `if (a < b) c = a - b; else c = b - a;` (a, b, c em $s0, $s1, $s2)
  2. `soma = 0; for (i = 0; i < n; i++) soma += A[i];` (A em $s6, n em $s1, soma em $s0)
  3. `while (A[i] == k) i++;` (clássico do Patterson)

**Entrega:** 5 programas escritos à mão e testados no MARS.
**Dia concluído quando:** a AP2 Q3 sair com "número mínimo de instruções" (≤ 14 instruções) e rodar certo no MARS.

---

### Dia 3 — Ter 08/12 · Representação numérica + desempenho
**Meta:** converter ponto flutuante em formato customizado e calcular tempo de CPU e speedup.
- Teoria: complemento de 2; ponto flutuante: `(-1)^S × 1,M × 2^(E − bias)`, com `bias = 2^(k−1) − 1` (4 bits de expoente → bias 7; IEEE simples → 127); arredondamento × truncamento. Desempenho: `T = N × CPI × Tclk`, speedup, Lei de Amdahl.
- Provas: **AP Extra Q3 (a, b)**, **AP Extra Q2 (a, b)**.
- Inéditas:
  1. Converta 2,5 para o padrão 1|4|3 e `0b11000100` desse padrão para decimal.
  2. −0,75 em IEEE 754 precisão simples (hexa).
  3. −37 em complemento de 2 com 8 bits.
  4. Programa com 10⁹ instruções, CPI 2, clock 2 GHz: tempo de execução?
  5. Amdahl: 80% do programa fica 4× mais rápido. Speedup total?

**Entrega:** "cartão de fórmulas" v1 (1 página) com conversões e fórmulas de desempenho.
**Dia concluído quando:** todas as conversões fecharem sem consultar o cartão.

---

### Dia 4 — Qua 09/12 · Datapath monociclo e controle
**Meta:** achar o caminho crítico de qualquer instrução e preencher a tabela de sinais de controle.
- Teoria: caminho de cada classe de instrução no datapath (Fig. 1 da AP3):
  - R: I-Mem → Regs → Mux → ALU → Mux
  - LW: I-Mem → Regs → Mux → ALU → D-Mem → Mux
  - SW: I-Mem → Regs → Mux → ALU → D-Mem
  - BEQ: I-Mem → Regs → Mux → ALU → (porta AND) → Mux de PC
  - JUMP: I-Mem → Shift-2 → Mux

  Blocos em paralelo (Sign-Extend × leitura de Regs; somador PC+4) só contam se forem mais lentos. Sinais: RegDst, Jump, Branch, MemRead, MemtoReg, ALUOp, MemWrite, ALUSrc, RegWrite. RISC × CISC.
- Provas: **AP3 Q1 (a–f)**, **AP3 Q2**, **AP3 Q3 (a, b)**, **AP Extra Q1 (a–e)**.
- Inédita: monte a tabela de sinais para `add`, `lw`, `sw`, `beq`, `j` e marque quais blocos ficam ociosos em cada uma.

**Entrega:** tabela de sinais de controle completa + desenho do datapath com o caminho do LW destacado.
**Dia concluído quando:** você calcular o clock com conjuntos diferentes de instruções em < 5 min por item.

---

### Dia 5 — Qui 10/12 · Multiciclo e pipeline + Simulado 1 (1ª unidade)
**Meta:** comparar monociclo × multiciclo × pipeline (clock, latência, throughput, stalls).
- Teoria: monociclo (clock = soma dos estágios), multiciclo e pipeline (clock = maior estágio), latência de uma instrução no pipeline = 5 × clock; programa sem stalls: `(k + n − 1)` ciclos; cada stall soma 1 ciclo. Hazards estruturais, de dados (forwarding) e de controle.
- Provas: **AP3 Q4 (a–c)**, **AP Extra Q2 (c, d)**.
- Inédita: estágios IF 200, ID 100, EX 150, MEM 250, WB 100 ps. Clock no monociclo e no pipeline? Tempo para 1000 instruções sem stalls no pipeline? Speedup sobre o monociclo?
- **Simulado 1 (90 min, cronometrado):** AP2 Q4 + AP3 Q1 + AP Extra Q2 + AP Extra Q3, sem consulta.

**Entrega:** simulado corrigido, com nota estimada e os erros no caderno.
**Dia concluído quando:** nota estimada ≥ 7. Se ficar abaixo, use a 1ª hora do Dia 9 para refazer os itens errados.

---

### Dia 6 — Sex 11/12 · Hierarquia de memória e cache
**Meta:** decompor endereços (tag/índice/offset) nos 3 mapeamentos, simular hit/miss e calcular TMAM/CPI.
- Teoria:
  - Mapeamento direto: `offset = log2(bloco)`, `índice = log2(nº de linhas)`, `tag = resto`.
  - Associativo por conjunto: `conjuntos = linhas / vias`.
  - Totalmente associativo: só tag + offset.
  - `TMAM = Thit_L1 + MR_L1 × (Thit_L2 + MR_L2 × Tmem)`
  - `CPI_real = CPI_base + acessos/instr × MR × penalidade (em ciclos)`
  - Pastilhas: `chips por palavra = largura da palavra / largura do chip`; `bancos = capacidade / capacidade de um banco`.
  - SRAM × DRAM. Efeito do tamanho do bloco: localidade espacial × menos blocos e poluição da cache.
- Provas: **AP4 Q1, Q2, Q3, Q4**, **2VA Q1, Q2, Q6**.
- Inéditas:
  1. Cache de 32 KB, blocos de 64 B, endereço de 32 bits: bits de tag/índice/offset no mapeamento direto, 4-way e totalmente associativo.
  2. Hit de 1 ns, miss rate 5%, penalidade 100 ns. TMAM?

**Entrega:** cartão de fórmulas v2 (acrescente cache) + tabela da 2VA Q2 preenchida.
**Dia concluído quando:** a AP4 Q3 (3 endereços × 3 mapeamentos) sair em ≤ 20 min sem erro de conversão hexa.

---

### Dia 7 — Sáb 12/12 · Memória virtual e substituição de páginas
**Meta:** traduzir endereço virtual → físico e aplicar os 5 algoritmos de substituição.
- Teoria:
  - `offset = log2(tamanho da página)`, `VPN = bits virtuais − offset`, `nº de páginas = 2^VPN`, `molduras = 2^(bits físicos − offset)`.
  - Algoritmos:
    - **NRU:** classes (R, M) = 0:(0,0) 1:(0,1) 2:(1,0) 3:(1,1).
    - **FIFO:** ordem de carregamento.
    - **Segunda chance:** FIFO; se R = 1, zera R e manda para o fim da fila.
    - **Relógio:** igual à segunda chance, com ponteiro circular.
    - **LRU:** menor instante do último acesso.
  - Tabela multinível: economiza memória porque só aloca as partes usadas. Bits de cada nível = `log2(entradas por página)`. TLB.
- Provas: **AP5 Q1, Q2 (a–f), Q3 (a, b)**, **2VA Q3 (a–c)**.
- Inéditas:
  1. 32 bits virtuais, páginas de 4 KB, entradas de 4 B: tamanho da tabela de páginas de 1 nível?
  2. Endereço `0x3A7F` com páginas de 4 KB: página e offset?

**Entrega:** "fichas" de cada algoritmo com um exemplo resolvido passo a passo (incluindo o estado da fila/relógio a cada passo).
**Dia concluído quando:** você acertar as **duas** próximas vítimas da 2VA Q3 nos três algoritmos.

---

### Dia 8 — Dom 13/12 · Entrada/Saída, barramento e paralelismo
**Meta:** comparar polling × interrupção × DMA com números e responder V/F de paralelismo com correção.
- Teoria:
  - **Polling:** nº de verificações = tempo / intervalo; custo = polls × ciclos por poll / clock.
  - **Interrupção:** 1 interrupção por evento.
  - **DMA:** cycle stealing × modo bloco. No modo bloco, o tempo de posse do barramento = troca de controle + tempo para o dispositivo produzir o bloco + devolução.
  - **Arbitragem:** centralizada (daisy chain, polling, requisições independentes) × distribuída.
  - **Paralelismo:** multithreading (fino, grosso, SMT), multicore, SMP × passagem de mensagens, GPU (vazão, não latência), Amdahl.
- Provas: **AP5 Q4, Q5**, **2VA Q4, Q5**.
- Inéditas (Patterson):
  1. Mouse consultado 30×/s, 400 ciclos por poll, clock de 500 MHz: % do processador gasto?
  2. Disco transfere blocos de 16 B a 4 MB/s, consultado por polling: % do processador? Compare com o mouse e justifique por que o disco deve usar DMA.

**Entrega:** cartão de fórmulas v3 (final) + lista de 10 afirmações V/F de paralelismo escritas por você, já corrigidas.
**Dia concluído quando:** você explicar em 3 linhas por que DMA em modo bloco é ruim para dispositivo lento.

---

### Dia 9 — Seg 14/12 · Simulado final + revisão de erros
**Meta:** treinar o ritmo da prova e fechar lacunas.
- **Simulado 2 (2h, cronometrado, sem consulta)**, montado com uma questão por tema:
  1. AP Extra Q4b (simulação de assembly)
  2. AP Extra Q1 (caminho crítico)
  3. AP3 Q4 (pipeline)
  4. AP4 Q3 (só o 666666)
  5. 2VA Q2 (cache)
  6. AP5 Q2 (c–f)
  7. 2VA Q5 (DMA)
  8. 2VA Q4 (paralelismo)
- Correção imediata pelo gabarito (seção 5).
- Tarde: refazer **só** os itens do caderno de erros que ainda estão abertos.
- Noite (leve, 30 min): reler o cartão de fórmulas. Dormir cedo.

**Entrega:** simulado 2 corrigido + caderno de erros com todos os itens marcados como "resolvido".

---

### Dia da prova — Ter 15/12
- Leve calculadora (se permitido), lápis e borracha.
- Leia a prova inteira primeiro. Comece pelas questões de cálculo que você domina.
- Em questões ambíguas (b × B, arredondamento no ponto flutuante, convenção de ALUOp), **escreva a suposição** antes de resolver.
- Mostre tabelas intermediárias: elas garantem nota parcial.

---

## 4. Painel de acompanhamento

| Dia | Data | Tema | Entrega | Feito |
|---|---|---|---|---|
| 1 | 06/12 | MIPS: decodificação | AP2 Q4 em tabela + 2 inéditas | [ ] |
| 2 | 07/12 | MIPS: tradução | 5 programas testados no MARS | [ ] |
| 3 | 08/12 | Ponto flutuante + desempenho | Cartão de fórmulas v1 | [ ] |
| 4 | 09/12 | Datapath monociclo | Tabela de sinais de controle + datapath | [ ] |
| 5 | 10/12 | Pipeline + **Simulado 1** | Simulado 1 corrigido | [ ] |
| 6 | 11/12 | Cache | Cartão v2 + 2VA Q2 | [ ] |
| 7 | 12/12 | Memória virtual | Fichas dos algoritmos | [ ] |
| 8 | 13/12 | E/S + paralelismo | Cartão v3 + V/F | [ ] |
| 9 | 14/12 | **Simulado 2** + revisão | Caderno de erros zerado | [ ] |

---

## 5. Gabarito de conferência

Use **só depois** de resolver. Onde a convenção do professor pode variar, isso está indicado.

### AP2 — Linguagem de máquina
- **Q1** (uma solução possível):
  ```asm
        addi $v0, $zero, 1      # resultado = 1
        add  $t0, $s0, $zero    # contador = n
  Loop: beq  $t0, $zero, Fim
        mult $v0, $t0
        mflo $v0                # 32 bits menos significativos
        addi $t0, $t0, -1
        j    Loop
  Fim:
  ```
- **Q2:** `f = A[f]`, depois `B[g] = A[f+1] + A[f]`, com o `f` original usado como deslocamento. O código não tem `sll`, então o índice já está em bytes.
- **Q3** (laço aninhado):
  ```asm
        add  $t0, $zero, $zero  # i = 0
  L1:   slt  $t2, $t0, $s0
        beq  $t2, $zero, Fim
        add  $t1, $zero, $zero  # j = 0
  L2:   slt  $t2, $t1, $s1
        beq  $t2, $zero, Prox
        add  $t3, $t0, $t1      # i + j
        sll  $t4, $t1, 4        # 4*j palavras = 16*j bytes
        add  $t4, $t4, $s2
        sw   $t3, 0($t4)
        addi $t1, $t1, 1
        j    L2
  Prox: addi $t0, $t0, 1
        j    L1
  Fim:
  ```
- **Q4:**

  | Endereço | Instrução | Efeito |
  |---|---|---|
  | 0x00400000 | `lw $t0, 0($s0)` | $t0 = M[1000] = 7 |
  | 0x00400004 | `lw $t1, 4($s0)` | $t1 = M[1004] = 8 |
  | 0x00400008 | `add $t2, $t0, $t1` | $t2 = 15 |
  | 0x0040000C | `beq $t2, $s1, 2` | 15 = 15 → **desvia** para 0x0040000C + 4 + 2×4 = 0x00400018 |
  | 0x00400010 | `addi $t2, $t2, 10` | **não executa** |
  | 0x00400014 | `sw $t2, 8($s0)` | **não executa** |
  | 0x00400018 | `add $t3, $t2, $t0` | $t3 = 22 |

  - (b) $t0 = 7, $t1 = 8, $t2 = 15, $t3 = 22.
  - (c) M[1008] = 20, inalterado.
  - (d) Não foi executada, porque o `beq` foi tomado.

### AP3 — Processador (I-Mem 200, Add 70, Mux 20, ALU 90, Regs 90, D-Mem 250, SE 15, SL2 10)
- **Q1:**
  - (a) 200 + 90 + 20 + 90 + 20 = **420 ps**.
  - (b) 200 + 90 + 20 + 90 + 250 + 20 = **670 ps**.
  - (c) **670 ps**. O LW domina.
  - (d) LW + SW = **35%**.
  - (e) ADDI + BEQ + LW + SW = **80%**. Nos outros ciclos o circuito continua calculando (é combinacional), mas a saída é ignorada.
  - (f) **D-Mem**: está no caminho crítico (LW) e é o maior bloco. Melhorar 10% economiza 25 ps → clock de 645 ps. Melhorar a I-Mem daria 650 ps.
- **Q3a** (convenção da prova: ALUOp 00 lógica, 01 aritmética, 10 comparação):

  | Instr | RegDst | Jump | Branch | MemRead | MemtoReg | ALUOp | MemWrite | ALUSrc | RegWrite |
  |---|---|---|---|---|---|---|---|---|---|
  | and | 1 | 0 | 0 | 0 | 0 | 00 | 0 | 0 | 1 |
  | bne | X | 0 | 1* | 0 | X | 10 | 0 | 0 | 0 |
  | sw | X | 0 | 0 | 0 | X | 01 | 1 | 1 | 0 |

  \*O datapath da Fig. 1 só implementa `beq`. Para `bne`, explique que é preciso inverter o sinal Zero na porta AND (ou criar um sinal próprio).
- **Q4:**
  - (a) Monociclo: 1250 ps → **800 MHz**. Multiciclo e pipeline: 350 ps → **≈ 2,86 GHz**.
  - (b) Monociclo: **1250 ps**. Multiciclo sem pipeline: SW usa 4 estágios → **1400 ps**. Pipeline: 5 × 350 = **1750 ps**.
  - (c) Dividir o **ID** (350 ps, o gargalo) → novo clock = **300 ps** (passa a ser o MEM).

### AP Extra
- **Q1:**
  - (a) JUMP: I-Mem + Shift-2 + Mux = **230 ps**. Se o professor considerar dois muxes no caminho, fica 250 ps.
  - (b) **420 ps**.
  - (c) **670 ps**.
  - (d) **670 ps**.
  - (e) D-Mem = 200 → LW = **620 ps**.
- **Q2:**
  - (a) Sem pipeline: 4 × 0,4 ns = **1,6 ns**. Pipeline: CPI ≈ 1 → **0,5 ns**.
  - (b) **3,2×**.
  - (c) (5 + 99) × 0,5 = **52 ns**.
  - (d) 114 × 0,5 = **57 ns**. Speedup = 160 / 57 ≈ **2,81×**.
- **Q3** (bias 7):
  - (a) −6,75 = −1,1011 × 2². Com truncamento: `1 1001 101` = 0xCD (−6,5). Com arredondamento para o par: `1 1001 110` = 0xCE (−7). −6,75 **não é representável** com 3 bits de mantissa; diga qual regra usou.
  - (b) `0 1010 011` → 1,011 × 2³ = **11**.
- **Q4:**
  - (a) $s0 = 10 − 20 − 40 + 20 = **−30** (0xFFFFFFE2).
  - (b) $t0 = 0x104, $t1 = 0x100, M[0x104] ← 0x100, $t0 = 0x100 → $s0 = **0x200**.

### AP4 — Memória
- **Q1:**
  - TMAM = 5 + 0,1 × (12 + 0,2 × 50) = **7,2 ns**.
  - Clock = 5 ns, então a penalidade por acesso é 0,1 × (2,4 + 0,2 × 10) = 0,44 ciclo.
  - CPI contando busca de instrução + 40% de dados (1,4 acesso/instr): 1,2 + 1,4 × 0,44 ≈ **1,82**.
  - Se contar só os acessos a dados: 1,2 + 0,4 × 0,44 ≈ 1,38. Deixe a convenção explícita.
- **Q2:** chips de 128 × 8 bits.
  - (a) **8** chips por palavra de 64 bits.
  - (b) Cada banco tem 1 KB → **4** bancos.
  - (c) **32** chips.
- **2VA Q1:** com os mesmos chips (banco = 1 KB), 16 Mb = 2 MB → **2048 linhas**. Se fosse 16 MB → 16384. Declare a interpretação.
- **Q3** (endereço de 24 bits):

  | Endereço | Direto: tag / linha / palavra | Associativo: tag / palavra | 2 vias: tag / conjunto / palavra |
  |---|---|---|---|
  | 111111 | 11 / 0444 / 1 | 044444 / 1 | 022 / 0444 / 1 |
  | 666666 | 66 / 1999 / 2 | 199999 / 2 | 0CC / 1999 / 2 |
  | BBBBBB | BB / 2EEE / 3 | 2EEEEE / 3 | 177 / 0EEE / 3 |

- **Q4:**
  - Misses: C1 = 12, C2 = 10, C3 = 11 → menor miss rate é o **C2**.
  - Tempo total: C1 = 12×25 + 12×2 = 324; C2 = 10×25 + 12×3 = **286**; C3 = 11×25 + 12×5 = 335 ciclos.
  - Melhor projeto: **C2**.

### AP5 — Memória virtual e E/S
- **Q1:**
  - (a) 2³⁴ B = **16 GB**.
  - (b) **21** bits.
  - (c) 2²¹ = **2M** páginas.
  - (d) **13** bits.
  - (e) 2²⁸ B = **256 MB**.
  - (f) 2¹⁵ = **32K** molduras.
- **Q2:**
  - (a) 0x25A0 → página **2**, offset 0x5A0 → moldura 2 → físico 0x25A0.
  - (b) 0x8B20 → página **8**, que não está na tabela → **page fault**: o SO escolhe uma vítima, grava a página se M = 1, carrega a página 8 e reexecuta a instrução.
  - (c) NRU: classe 0 = páginas **3 ou 7** (escolha aleatória dentro da classe).
  - (d) Segunda chance: fila 7(10), 0, 4, 2, 5, 1, 6, 3. A página 7 tem R = 0 → sai a **7**.
  - (e) Relógio a partir da moldura 7 (página 0, R = 1) → 4 (R = 1) → 2 (R = 1) → 5 (R = 0) → sai a **5**.
  - (f) LRU: menor último acesso → sai a **7** (55).
- **Q3b:** offset 14 bits, VPN = 24 bits. Cada página guarda 16 K / 4 = 4096 entradas = 12 bits → **12 bits no nível superior + 12 bits no segundo nível**.
- **Q4:** corretas **c, g, h, i** (360.000 polls × 60 interrupções → redução ≈ 99,98%).

### 2VA
- **Q2:** endereço de 8 bits = tag 4 | linha 3 | palavra 1.

  | Endereço | Tag | Linha | Palavra | Resultado |
  |---|---|---|---|---|
  | 0000 0101 | 0 | 2 | 1 | M |
  | 1101 0101 | 13 | 2 | 1 | M |
  | 1001 0110 | 9 | 3 | 0 | M |
  | 1101 0100 | 13 | 2 | 0 | **H** |
  | 0011 0101 | 3 | 2 | 1 | M |

- **Q3:**
  - (a) Segunda chance: fila por carga 6, 2, 7, 0, 3, 1, 4, 5 → saem **0** e depois **4**.
  - (b) Relógio a partir da moldura 2: 2 → 3 → **4**, depois 5 → 6 → 7 → **0**.
  - (c) LRU: **6** (180) e depois **7** (205).
- **Q4:**
  - (a) V.
  - (b) F: podem aproveitar paralelismo em nível de tarefa.
  - (c) F: a GPU esconde a latência com muitas threads e usa DRAM de **alta largura de banda**; ela não reduz a latência.
  - (d) F: na passagem de mensagens a sincronização vem do send/receive, não de locks.
  - (e) V.
  - (f) V.
- **Q5:**
  - (a) 1 byte a cada 1/54.000 s ≈ 18,5 µs → 32 B ≈ 592,6 µs + 2 × 0,25 µs ≈ **593 µs** com o barramento preso.
  - (b) Não é o mais indicado: o dispositivo é lento e o modo bloco bloqueia o barramento por muito tempo, deixando a CPU parada. Prefira **cycle stealing** (roubo de ciclo) ou interrupção.

### Inéditas
- **Dia 1:**
  - `0x02328020` = `add $s0, $s1, $s2`
  - `lw $t2, 12($s3)` = `0x8E6A000C`
  - `beq $t0, $t1, -3` = `0x1109FFFD`
- **Dia 3:**
  - 2,5 = `0 1000 010` (0x42)
  - `0b11000100` = −3
  - −0,75 = `0xBF400000`
  - −37 = `11011011` (0xDB)
  - Tempo de execução = 1 s
  - Amdahl = 1 / (0,2 + 0,8/4) = 2,5×
- **Dia 5:** monociclo 800 ps; pipeline 250 ps; (5 + 999) × 250 ps = 251 ns; speedup = 800 / 251 ≈ 3,19×.
- **Dia 6:**
  - Direto: offset 6, índice 9, tag 17.
  - 4-way: índice 7, tag 19.
  - Totalmente associativo: tag 26.
  - TMAM = 1 + 0,05 × 100 = 6 ns.
- **Dia 7:** tabela de 2²⁰ × 4 B = 4 MB; 0x3A7F → página 3, offset 0xA7F.
- **Dia 8:**
  - Mouse: 30 × 400 = 12.000 ciclos/s ≈ 0,0024% do processador.
  - Disco: 250.000 polls/s × 400 = 10⁸ ciclos/s = 20% do processador → deve usar DMA.
