-- Migration 018: persiste os parâmetros completos do cálculo e os metadados do
-- resultado (apuração temporal, tabelas de encargos, proporção salarial) para que
-- o PDF reproduza a ficha de parâmetros sem re-executar o cálculo.

ALTER TABLE simulacoes
  ADD COLUMN IF NOT EXISTS parametros     JSONB,
  ADD COLUMN IF NOT EXISTS resultado_meta JSONB;

COMMENT ON COLUMN simulacoes.parametros     IS 'Dados do formulário (store.dados) tal como validados no momento do salvamento';
COMMENT ON COLUMN simulacoes.resultado_meta IS 'Subconjunto do resultado: { temporal, tabelasEncargos, percentualSalarial }';
