# Diário de Aventuras · Férias

Aplicação local-first que transforma o planejamento de férias escrito em Markdown (Obsidian) num diário de missões com
estética de RPG. Roda inteiramente no navegador, sem servidor, sem internet e sem contas.

> Em desenvolvimento. Fase atual: **3 — Fundação** (importação, modelo de dados, persistência).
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

## Como importar o planejamento

1. Abra o app e clique em **Escolher pasta**. Selecione a pasta do Obsidian (ex.: `C:\nan\yo`).
2. Confira a **prévia**: semanas, missões, grade semanal, avisos e subtarefas sugeridas (desmarque as que não quiser).
3. Clique em **Confirmar importação**.

Os arquivos `.md` são **apenas lidos**. O progresso fica salvo no navegador (IndexedDB). Para atualizar depois de editar
no Obsidian, use **Reimportar planejamento**: o progresso é preservado, e missões removidas que tinham progresso viram
órfãs (nunca são apagadas).
