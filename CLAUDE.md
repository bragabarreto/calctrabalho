# CLAUDE.md — CalcTrabalho

Sistema web para simulação de cálculos trabalhistas brasileiros.
**Uso:** Gabinete Judicial | **Stack:** Node.js + PostgreSQL + React

---

## Como rodar o projeto

```bash
# 1. Banco de dados (Docker)
docker-compose up -d

# 2. Backend (porta 3001)
cd backend
cp .env.example .env   # ou: copy .env.example .env (Windows CMD)
npm install
npm run migrate
npm run seed
npm run dev

# 3. Frontend (porta 5173)
cd frontend
npm install
npm run dev
```

Acesse: **http://localhost:5173**

---

## Arquitetura

```
calctrabalho/
├── backend/src/
│   ├── server.js                    # Entry point Express
│   ├── config/
│   │   ├── database.js              # Pool de conexão PostgreSQL
│   │   └── constants.js             # Alíquotas e limites legais
│   ├── routes/                      # calculos, simulacoes, comparacoes, pdf
│   ├── controllers/                 # Lógica de cada rota
│   ├── services/
│   │   ├── calculo/
│   │   │   ├── engine.js            # Motor central de cálculo
│   │   │   ├── reflexosCascata.js   # OJ 394 SDI-1 TST — reflexos em cascata (RSR → férias/13º/FGTS)
│   │   │   └── verbas/              # Um arquivo por verba trabalhista
│   │   └── pdf/                     # Geração de relatório PDF (Puppeteer)
│   ├── middlewares/                 # Validação Joi, errorHandler
│   └── utils/
│       ├── datas.js                 # Funções de data (date-fns wrappers)
│       ├── formatacao.js            # round2, formatBRL, formatPercentual
│       ├── baseRescisoria.js        # Base rescisória padronizada (OJ 181 SDI-1 TST)
│       ├── naturezaJuridica.js      # Guard salarial/indenizatória para reflexos
│       ├── auditLog.js              # Trilha de auditoria para alterações de índices
│       └── auditoria.js             # Registro de auditoria das simulações
├── backend/__tests__/               # Suite de testes Jest
├── backend/migrations/              # SQL de criação das tabelas (14+)
├── backend/seeds/                   # Dados históricos (SM, Selic, feriados)
└── frontend/src/
    ├── pages/
    │   ├── Calculadora/             # Formulário multi-step (5 etapas)
    │   ├── Historico/               # Lista e detalhe de simulações
    │   ├── Comparacao/              # Painel comparativo (até 4 cenários)
    │   └── Configuracoes/           # Tabelas legais vigentes
    ├── components/
    │   ├── MemoriaCalculo/          # Tabela auditável com fórmulas expansíveis
    │   └── ExportBar/               # Salvar simulação e exportar PDF
    ├── hooks/                       # useCalculo, useSimulacao, useComparacao
    └── store/calculoStore.js        # Estado global (Zustand)
```

---

## API REST

| Método | Endpoint | Descrição |
|--------|----------|-----------|
| POST | /api/calculos/simular | Calcular sem salvar |
| POST | /api/simulacoes | Salvar simulação |
| GET | /api/simulacoes | Listar com filtros |
| GET | /api/simulacoes/:id | Detalhe completo |
| DELETE | /api/simulacoes/:id | Excluir |
| POST | /api/comparacoes | Criar comparação |
| GET | /api/comparacoes/:id | Painel comparativo |
| POST | /api/pdf/gerar/:id | Gerar PDF |
| GET | /api/health | Status da API |

---

## Funcionalidades implementadas

- Calculadora 5 etapas: Contrato → Verbas → Adicionais → Jornada → Resultado
- Modalidades de rescisão: sem justa causa, justa causa, culpa recíproca, rescisão indireta, pedido de demissão
- 15+ verbas com reflexos automáticos (RSR, férias, 13º, FGTS)
- Aviso prévio proporcional (30 + 3 dias/ano, máx 90 — art. 487 CLT)
- Prescrição quinquenal automática (EC 45/2004)
- ADC 58 STF — 3 fases de correção (IPCA-E até jun/2009, SELIC, IPCA)
- Comparação de até 4 cenários (destaque automático maior/menor)
- Exportação PDF com memória de cálculo completa (Puppeteer)
- Integração Claude AI para importação de histórico salarial (PDF/XLSX/CSV)
- Seeds: salário mínimo 1994–2026, Selic 1994–2026, feriados nacionais 2000–2030

---

## Regras de domínio importantes

- **Insalubridade** calcula sobre salário mínimo histórico (Súmula 228 TST/STF)
- **Divisor de jornada** padrão: 220h mensais (verificar CCT — Súmula 431 TST para bancários)
- **Prescrição:** marco de 5 anos (EC 45/2004, Súmula 308 TST)
- **Reflexos de horas extras** incidem em RSR, férias + 1/3, 13º e FGTS
- **Avos de 13º:** contagem por **mês civil** do ano da rescisão — cada mês com 15 dias ou mais vale 1/12 (Lei 4.090/62, art. 1º §§ 1º e 2º). Não se conta a partir do aniversário do contrato
- **Avos de férias proporcionais:** meses do período aquisitivo (a partir do aniversário do contrato); fração final ≥ 15 dias vale mês inteiro (art. 146 § único CLT)
- **Aviso indenizado projeta** o tempo de serviço para 13º, férias e FGTS (Súmula 305 e OJ 82 SDI-1 TST)
- **Meses de FGTS:** mês civil integral = 1; mês parcial = dias/30; aviso indenizado = dias/30. Nunca truncar para meses inteiros
- **Datas:** sempre converter com `toDate()` de `utils/datas.js` (ancora ao meio-dia local). `new Date('YYYY-MM-DD')` e `Joi.date().iso()` sem `.raw()` criam a data em meia-noite UTC, o que retrocede um dia em fuso negativo
- **Multa art. 467 CLT:** 50% sobre verbas incontroversas não pagas na rescisão
- **Multa art. 477 CLT:** 1 salário por atraso nas verbas rescisórias

---

## Tecnologias

**Backend:** Express 4, PostgreSQL (pg), Claude AI (anthropic), Puppeteer, Joi, Winston, Jest
**Frontend:** React 18, Vite, Tailwind CSS, Zustand, TanStack Query, React Hook Form
**Infra:** Docker Compose (PostgreSQL + PgAdmin) em dev; produção no Render (Docker, `render.yaml`) com PostgreSQL no Neon

---

## Parâmetros legais vigentes

- Salário mínimo 2025: R$ 1.518,00
- Salário mínimo 2026: R$ 1.622,00 (projeção)
- INSS teto 2025: R$ 908,86
- FGTS: 8% sobre remuneração
- Multa rescisória FGTS: 40% (sem justa causa / rescisão indireta), 20% (culpa recíproca)

---

## Skills e Comandos Customizados (Claude Code)

Este repositório possui skills nativas para o Claude Code, localizadas em `.claude/skills/`.

- **`/calctrabalho-correcoes`**: Skill especializada na revisão, correção e verificação de cálculos trabalhistas e seus parâmetros no aplicativo. Inclui manuais detalhados sobre parcelas, reflexos e regras de negócio baseadas na legislação e jurisprudência do TST.

---

## Testes Automatizados

```bash
cd backend && npm test
```

Suite Jest em `backend/__tests__/` com os seguintes módulos testados:

| Arquivo de teste | Módulo testado | O que valida |
|---|---|---|
| `datas.test.js` | `src/utils/datas.js` | Datas imunes a fuso horário, avos de 13o por mês civil (Lei 4.090/62), avos de férias (art. 146 § único CLT), meses remunerados do FGTS |
| `baseRescisoria.test.js` | `src/utils/baseRescisoria.js` | Base rescisória (OJ 181), remuneração mensal (art. 457 §1o CLT), inclusão/exclusão de gorjetas |
| `naturezaJuridica.test.js` | `src/utils/naturezaJuridica.js` | Guard salarial/indenizatória, validação de coerência parcela vs. reflexos |
| `periculosidade.test.js` | `src/services/calculo/verbas/periculosidade.js` | Cálculo proporcional de 30%, reflexos com OJ 82 SDI-1 (13o usa lapsoComAviso) |
| `multasArt467e477.test.js` | `src/services/calculo/verbas/multasArt467e477.js` | Base com gorjetas (art. 457), prazo de 10 dias, exclusão de verbas |
| `inss.test.js` | `src/services/calculo/verbas/inss.js` | Tabela progressiva 2025 (4 faixas), teto R$ 908,86, INSS patronal 20%, IR RRA |
| `reflexosCascata.test.js` | `src/services/calculo/reflexosCascata.js` | OJ 394 SDI-1 TST — cascata RSR em férias, 13o, FGTS e multa FGTS |
| `fichaParametros.test.js` | `src/services/pdf/fichaParametros.js` | Ficha de parâmetros do PDF: seções condicionais, prescrição, escape de HTML, fallback de simulações antigas (`dadosDasColunas`) |

---

## Módulos Utilitários Importantes

- **`backend/src/utils/baseRescisoria.js`** — Cálculo padronizado da base rescisória (OJ 181 SDI-1 TST) e remuneração mensal completa (art. 457 §1o CLT). Usado como base para multas arts. 467/477 e demais verbas que exigem remuneração total.
- **`backend/src/services/calculo/reflexosCascata.js`** — Implementação da OJ 394 SDI-1 TST: RSR majorado por horas extras habituais repercute em férias, 13o, aviso prévio e FGTS. Aplicável a fatos geradores a partir de 20/03/2023.
- **`backend/src/utils/naturezaJuridica.js`** — Guard para natureza jurídica de parcelas (salarial vs. indenizatória). Impede que parcelas indenizatórias gerem reflexos indevidos.
- **`backend/src/utils/auditLog.js`** — Trilha de auditoria para alterações em índices de correção e tabelas legais. Registra quem alterou, quando e quais valores foram modificados.

---

# Karpathy Guidelines (diretrizes de comportamento)

<!-- Fonte: https://github.com/multica-ai/andrej-karpathy-skills (CLAUDE.md, MIT) -->

Behavioral guidelines to reduce common LLM coding mistakes. Merge with project-specific instructions as needed.

**Tradeoff:** These guidelines bias toward caution over speed. For trivial tasks, use judgment.

## 1. Think Before Coding

**Don't assume. Don't hide confusion. Surface tradeoffs.**

Before implementing:
- State your assumptions explicitly. If uncertain, ask.
- If multiple interpretations exist, present them - don't pick silently.
- If a simpler approach exists, say so. Push back when warranted.
- If something is unclear, stop. Name what's confusing. Ask.

## 2. Simplicity First

**Minimum code that solves the problem. Nothing speculative.**

- No features beyond what was asked.
- No abstractions for single-use code.
- No "flexibility" or "configurability" that wasn't requested.
- No error handling for impossible scenarios.
- If you write 200 lines and it could be 50, rewrite it.

Ask yourself: "Would a senior engineer say this is overcomplicated?" If yes, simplify.

## 3. Surgical Changes

**Touch only what you must. Clean up only your own mess.**

When editing existing code:
- Don't "improve" adjacent code, comments, or formatting.
- Don't refactor things that aren't broken.
- Match existing style, even if you'd do it differently.
- If you notice unrelated dead code, mention it - don't delete it.

When your changes create orphans:
- Remove imports/variables/functions that YOUR changes made unused.
- Don't remove pre-existing dead code unless asked.

The test: Every changed line should trace directly to the user's request.

## 4. Goal-Driven Execution

**Define success criteria. Loop until verified.**

Transform tasks into verifiable goals:
- "Add validation" → "Write tests for invalid inputs, then make them pass"
- "Fix the bug" → "Write a test that reproduces it, then make it pass"
- "Refactor X" → "Ensure tests pass before and after"

For multi-step tasks, state a brief plan:
```
1. [Step] → verify: [check]
2. [Step] → verify: [check]
3. [Step] → verify: [check]
```

Strong success criteria let you loop independently. Weak criteria ("make it work") require constant clarification.

---

**These guidelines are working if:** fewer unnecessary changes in diffs, fewer rewrites due to overcomplication, and clarifying questions come before implementation rather than after mistakes.
