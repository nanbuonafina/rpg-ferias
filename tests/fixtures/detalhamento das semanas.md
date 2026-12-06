### Semana 1 (04–10/01)

- **IA:** Radar v1, ranqueamento por embeddings contra um "perfil de interesses" + botão 👍/👎 no digest para coletar feedback. **[Prata: só o ranking]**
- **ESP32:** ambiente pronto, LED, botão, monitor serial e PWM (LED que "respira"). Entregável: vídeo de 15 s + commit.
- **Tailandês:** primeiras 10 consoantes + 5 vogais; saudações.
- **Site:** v0 no ar (Astro ou Next.js na Vercel/GitHub Pages) com página _About_, em inglês.

### Semana 2 (11–17/01)

- **IA:** _evals_ do Radar. Rotular 50 papers (relevante/não), medir precision@5 e comparar 2 prompts ou modelos. Entregável: tabela de resultados no README. **[Prata: 25 papers, 1 comparação]**
- **ESP32:** sensor analógico (LDR ou potenciômetro) + sensor digital (DHT22 ou similar) lidos no serial.
- **Tailandês:** +10 consoantes; 10 frases de sobrevivência.
- **Site:** página do Paper Radar.

### Semana 3 (18–24/01)

- **IA:** Preço Certo v0. Lista de produtos, coleta de preço (prefira APIs/feeds; se usar scraping, respeite os termos do site), histórico em SQLite e extração estruturada com LLM para páginas de layout variável. **[Prata: 3 produtos, coleta manual agendada]**
- **ESP32:** Wi-Fi + requisição HTTP a uma API pública (hora ou clima), resposta no serial.
- **Tailandês:** números + noção dos 5 tons (ouvir e repetir).
- **P3:** começar a primeira peça de crochê ou cerâmica.

### Semana 4 (25–31/01)

- **IA:** Preço Certo v1. Regras de alerta (menor preço em 90 dias, queda acima de X%), aviso no Telegram e um endpoint `/status` em JSON.
- **ESP32:** "Lâmpada de promoção". O ESP32 consulta o `/status` e acende o LED RGB (ou mostra no OLED) quando algo entra em promoção. Entregável: protótipo + vídeo. **[Prata: LED acende com dado fixo de teste]**
- **Tailandês:** frases de restaurante e de compras; ler palavras curtas.
- **P3 (domingo):** sprint de pós, parte 1. Levantar de 6 a 8 opções de especialização voltadas ao mercado (IA aplicada, engenharia de ML, dados) com critérios: custo, formato, carga horária, reputação, ementa prática, compatibilidade com CC + trabalho.

### Semana 5 (01–07/02): semana com folga para o Carnaval (~06–09/02)

- **IA:** Ask my Papers v0, RAG sobre os papers salvos pelo Radar (chunking, embeddings, respostas citando fontes). Entregável: CLI ou notebook respondendo com referências.
- **ESP32:** acabamento da lâmpada (organização, caixinha, diagrama do circuito).
- **Tailandês:** mini diálogo de apresentação pessoal gravado.
- **P3:** sprint de pós, parte 2. Matriz de decisão com notas + plano em 2 trilhas: especialização agora e mestrado depois de CC (o que fazer desde já para o mestrado, como iniciação científica, publicações e contato com orientadores).
- **Carnaval:** se for feriado no seu trabalho, são dias extras. Use 1 para avançar e o resto para descansar. Se for festejar, modo MVE.

### Semana 6 (08–14/02)

- **IA:** Ask my Papers v1. _Evals_ do RAG (taxa de acerto do retriever e fidelidade com LLM-as-judge em 20 perguntas) + interface simples (Streamlit ou Gradio) publicada. **[Prata: evals sem interface]**
- **ESP32:** README em inglês com fotos, esquema e código.
- **Tailandês:** revisão de todas as consoantes vistas; ler 1 texto curto.
- **Inglês:** apresentação gravada de 5 min de um projeto, como se fosse uma entrevista.