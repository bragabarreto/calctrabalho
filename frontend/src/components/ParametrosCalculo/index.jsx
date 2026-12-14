import React, { useState } from 'react';

/**
 * ParametrosCalculo — ficha completa dos parâmetros que alimentaram o cálculo.
 *
 * Props:
 *   dados           {Object}  — dados do formulário (store.dados)
 *   temporal        {Object}  — resultado.temporal (lapsos, avos, marco prescricional)
 *   verbas          {Array}   — verbas do resultado (para traduzir códigos em nomes)
 *   modalidade      {string}  — modalidade exibida (sobrepõe dados.modalidade)
 *   tabelasEncargos {Object}  — resultado.tabelasEncargos (INSS/IR vigentes)
 *   titulo          {string}  — título do cartão
 *   compacto        {boolean} — sem moldura de card (para embutir em outro card)
 */

const fmtBRL = (v) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(v) || 0);
const fmtPct = (v, casas = 0) => `${((Number(v) || 0) * 100).toFixed(casas)}%`;
const fmtNum = (v, casas = 2) =>
  Number(v || 0).toLocaleString('pt-BR', { maximumFractionDigits: casas });

function fmtData(d) {
  if (!d) return '—';
  const s = String(d).slice(0, 10);
  const parts = s.split('-');
  if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
  if (parts.length === 2) return `${parts[1]}/${parts[0]}`;
  return s;
}
const fmtMes = (d) => (d ? fmtData(d) : 'em aberto');

const MODALIDADE_LABELS = {
  sem_justa_causa: 'Dispensa sem Justa Causa',
  pedido_demissao: 'Pedido de Demissão',
  culpa_reciproca: 'Culpa Recíproca',
  rescisao_indireta: 'Rescisão Indireta (art. 483 CLT)',
  justa_causa: 'Dispensa por Justa Causa',
};

const PADRAO_LABELS = { diario: 'Diário', semanal: 'Semanal', misto: 'Misto (Súm. 291 TST)', '12x36': '12×36' };

const temValor = (v) => v !== undefined && v !== null && v !== '' && Number(v) !== 0;

// ─── Primitivos de layout ────────────────────────────────────────────────────

const SPAN_CLS = { 2: 'col-span-2', 4: 'col-span-2 sm:col-span-4' };

function Item({ label, children, destaque, span }) {
  return (
    <div className={SPAN_CLS[span] || ''}>
      <p className="campo-label">{label}</p>
      <p className={`font-mono text-sm ${destaque ? 'font-semibold' : ''}`}>{children}</p>
    </div>
  );
}

function Grade({ children }) {
  return <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">{children}</div>;
}

function Secao({ id, titulo, resumo, aberta, onToggle, children }) {
  return (
    <div className="border border-gray-200 rounded-lg bg-white">
      <button
        type="button"
        onClick={() => onToggle(id)}
        className="w-full flex items-center justify-between px-4 py-2.5 text-left hover:bg-gray-50 transition-colors rounded-lg"
      >
        <div className="flex items-baseline gap-2 min-w-0">
          <span className="text-sm font-semibold text-primaria">{titulo}</span>
          {!aberta && resumo && (
            <span className="text-xs text-gray-400 truncate">{resumo}</span>
          )}
        </div>
        <span className="text-gray-400 text-xs shrink-0 ml-2">{aberta ? '▲' : '▼'}</span>
      </button>
      {aberta && <div className="px-4 pb-4 pt-2 border-t border-gray-100 space-y-3">{children}</div>}
    </div>
  );
}

function Tabela({ colunas, linhas }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs border border-gray-200 rounded">
        <thead>
          <tr className="bg-gray-50">
            {colunas.map((c, i) => (
              <th
                key={i}
                className={`px-2 py-1.5 font-medium text-gray-600 ${c.alinhar === 'right' ? 'text-right' : 'text-left'}`}
              >
                {c.titulo}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {linhas.map((l, i) => (
            <tr key={i} className="border-t border-gray-100">
              {l.map((cel, j) => (
                <td
                  key={j}
                  className={`px-2 py-1 ${colunas[j]?.alinhar === 'right' ? 'text-right font-mono' : ''}`}
                >
                  {cel}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ─── Resumo compacto (coluna lateral fixa) ───────────────────────────────────

function Linha({ label, children, destaque }) {
  return (
    <div className="flex justify-between gap-2 py-1 border-b border-gray-100 last:border-0">
      <span className="text-xs text-gray-500 shrink-0">{label}</span>
      <span className={`text-xs font-mono text-right ${destaque ? 'font-semibold' : ''}`}>{children}</span>
    </div>
  );
}

/**
 * ParametrosResumo — versão compacta da ficha, para acompanhar a rolagem ao lado
 * da tabela de verbas. Mostra só o essencial; a ficha completa continua no topo.
 */
export function ParametrosResumo({ dados = {}, temporal, modalidade, alvoFicha = 'parametros-calculo' }) {
  const t = temporal || {};
  const mod = modalidade || dados.modalidade;
  const marco = t.marcoPrescricional ? String(t.marcoPrescricional).slice(0, 10) : null;
  const temPrescricao = !!(marco && dados.dataAdmissao && marco > dados.dataAdmissao);
  const inicioCalculo = temPrescricao ? marco : dados.dataAdmissao;
  const periodosJornada = dados.jornadaPeriodos || [];
  const temJornada = periodosJornada.length > 0 || temValor(dados.qtdeHorasExtrasMensais);

  const irParaFicha = () =>
    document.getElementById(alvoFicha)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  return (
    <div className="card p-4">
      <div className="flex items-center justify-between mb-2">
        <h4 className="font-titulo text-sm text-primaria">Resumo do cálculo</h4>
        <button type="button" onClick={irParaFicha} className="text-xs text-indigo-600 hover:text-indigo-800">
          Ficha completa ↑
        </button>
      </div>

      <p className="campo-label mb-1">Contrato</p>
      <Linha label="Admissão">{fmtData(dados.dataAdmissao)}</Linha>
      <Linha label="Dispensa">{fmtData(dados.dataDispensa)}</Linha>
      <Linha label="Ajuizamento">{fmtData(dados.dataAjuizamento)}</Linha>
      {dados.dataPgtoRescisorio && <Linha label="Pgto. rescisório">{fmtData(dados.dataPgtoRescisorio)}</Linha>}
      <Linha label="Modalidade">{MODALIDADE_LABELS[mod] || mod || '—'}</Linha>
      <Linha label="Aviso prévio">
        {dados.avisoPrevioTrabalhado ? 'Trabalhado' : 'Indenizado'}
        {t.diasAvisoPrevio != null ? ` · ${t.diasAvisoPrevio}d` : ''}
      </Linha>

      <p className="campo-label mt-3 mb-1">Apuração</p>
      <div className={temPrescricao ? 'bg-amber-50 border border-amber-200 rounded px-2 mb-1' : ''}>
        <Linha label="Início do cálculo" destaque>{fmtData(inicioCalculo)}</Linha>
        {temPrescricao && <p className="text-[10px] text-amber-700 pb-1">Marco prescricional (Súm. 308 TST)</p>}
      </div>
      {t.lapsoComAviso && <Linha label="Lapso c/ aviso">{t.lapsoComAviso.meses} meses</Linha>}
      {t.mesesRemunerados != null && <Linha label="Meses FGTS">{fmtNum(t.mesesRemunerados)}</Linha>}
      {t.avos13 != null && <Linha label="Avos 13º">{t.avos13}/12</Linha>}
      {t.avosFerias != null && <Linha label="Avos férias">{t.avosFerias}/12</Linha>}

      <p className="campo-label mt-3 mb-1">Remuneração</p>
      <Linha label="Último salário" destaque>{fmtBRL(dados.ultimoSalario)}</Linha>
      {temValor(dados.mediaSalarial) && <Linha label="Média salarial">{fmtBRL(dados.mediaSalarial)}</Linha>}
      {temValor(dados.comissoes) && <Linha label="Comissões">{fmtBRL(dados.comissoes)}</Linha>}
      {temValor(dados.gorjetas) && <Linha label="Gorjetas">{fmtBRL(dados.gorjetas)}</Linha>}
      {(dados.historicosSalariais || []).some((h) => (h.parcelas || []).length > 0) && (
        <Linha label="Histórico salarial">informado</Linha>
      )}

      {(temJornada || temValor(dados.adicionalInsalubridadePercentual) || temValor(dados.adicionalPericulosidadePercentual)) && (
        <>
          <p className="campo-label mt-3 mb-1">Jornada e adicionais</p>
          {temJornada && (
            <Linha label="Jornada">
              {periodosJornada.length > 0
                ? `${periodosJornada.length} período(s)`
                : `${fmtNum(dados.qtdeHorasExtrasMensais, 1)} HE/mês · ${fmtPct(dados.adicionalHoraExtra)}`}
            </Linha>
          )}
          {temValor(dados.adicionalInsalubridadePercentual) && (
            <Linha label="Insalubridade">{fmtPct(dados.adicionalInsalubridadePercentual)} s/ SM</Linha>
          )}
          {temValor(dados.adicionalPericulosidadePercentual) && (
            <Linha label="Periculosidade">{fmtPct(dados.adicionalPericulosidadePercentual)}</Linha>
          )}
        </>
      )}

      <p className="campo-label mt-3 mb-1">Deduções e despesas</p>
      {temValor(dados.fgtsDepositado) && <Linha label="FGTS depositado">{fmtBRL(dados.fgtsDepositado)}</Linha>}
      {dados.fgtsIntegralizado && <Linha label="FGTS">integralizado</Linha>}
      {temValor(dados.valorPago) && <Linha label="Pago na rescisão">{fmtBRL(dados.valorPago)}</Linha>}
      <Linha label="Honorários">{fmtPct(dados.percentualHonorarios ?? 0.15)}</Linha>
      <Linha label="Custas">{dados.aplicarCustas ? '2%' : 'não'}</Linha>
      {dados.aplicarHonorariosPericiais && <Linha label="Periciais">{fmtBRL(dados.honorariosPericiaisValor)}</Linha>}
      {dados.aplicarMulta467 && <Linha label="Multa art. 467">sim</Linha>}
    </div>
  );
}

// ─── Componente principal ────────────────────────────────────────────────────

const TODAS_SECOES = [
  'contrato', 'prazos', 'remuneracao', 'jornada', 'adicionais',
  'ferias13', 'deducoes', 'despesas', 'parcelas', 'tabelas',
];

export default function ParametrosCalculo({
  dados = {},
  temporal,
  verbas = [],
  modalidade,
  tabelasEncargos,
  titulo = 'Parâmetros do Cálculo',
  compacto = false,
}) {
  const [abertas, setAbertas] = useState(() => new Set(['contrato', 'prazos']));

  const toggle = (id) =>
    setAbertas((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  const expandirTudo = () => setAbertas(new Set(TODAS_SECOES));
  const recolherTudo = () => setAbertas(new Set());

  const t = temporal || {};
  const mod = modalidade || dados.modalidade;
  const nomeVerba = (codigo) => verbas.find((v) => v.codigo === codigo)?.nome || codigo;

  // ── Prescrição ──
  const marco = t.marcoPrescricional ? String(t.marcoPrescricional).slice(0, 10) : null;
  const temPrescricao = !!(marco && dados.dataAdmissao && marco > dados.dataAdmissao);
  const inicioCalculo = temPrescricao ? marco : dados.dataAdmissao;

  // ── Afastamentos ──
  const afastamentos = dados.periodosAfastamento || [];
  const temAfastLegado = temValor(dados.mesesAfastamento) || temValor(dados.diasAfastamento);

  // ── Remuneração / histórico ──
  const historicos = (dados.historicosSalariais || []).filter((h) => (h.parcelas || []).length > 0);
  const linhasHistorico = historicos.flatMap((h) =>
    (h.parcelas || []).flatMap((p) =>
      (p.faixas || []).map((f) => [h.titulo, p.nome, fmtMes(f.inicio), fmtMes(f.fim), fmtBRL(f.valor)])
    )
  );

  // ── Jornada ──
  const periodosJornada = dados.jornadaPeriodos || [];
  const temJornadaLegado =
    temValor(dados.qtdeHorasExtrasMensais) ||
    temValor(dados.qtdeHorasNoturnasMensais) ||
    temValor(dados.intervaloIntrajornadaMensalHoras);
  const temJornada =
    periodosJornada.length > 0 || temJornadaLegado || dados.rsrNaoConcedido ||
    temValor(dados.feriadosLaborados) || temValor(dados.intervaloInterjornada);

  // ── Adicionais ──
  const temAdicionais =
    temValor(dados.adicionalInsalubridadePercentual) ||
    temValor(dados.adicionalPericulosidadePercentual) ||
    temValor(dados.valorDanoMoral);

  // ── Férias / 13º ──
  const ferias = dados.periodosFerias || [];
  const decimos = dados.periodosDecimoTerceiro || [];
  const statusFerias = (p) => {
    if (p.prescrita && p.excluida) return 'Prescrita (excluída)';
    if (p.tipo === 'proporcional') return 'Proporcionais devidas';
    if (p.gozadas && p.pagas) return 'Gozadas + pagas';
    if (p.gozadas && !p.pagas) return 'Gozadas (não pagas)';
    if (!p.gozadas && p.pagas) return 'Pagas (não gozadas)';
    return p.vencidas ? 'Devidas em dobro' : 'Devidas';
  };
  const statusDecimo = (p) => {
    if (p.prescrito && p.excluido) return 'Prescrito (excluído)';
    if (p.status === 'pago') return temValor(p.valorPago) ? 'Pago parcialmente' : 'Pago';
    return 'Devido';
  };

  // ── Deduções ──
  const dedGlobais = (dados.deducoesGlobais || []).filter((d) => temValor(d.valor));
  const dedPorVerba = (dados.deducoesPorVerba || []).filter((d) => temValor(d.valor));
  const temDeducoes =
    temValor(dados.fgtsDepositado) || dados.fgtsIntegralizado || temValor(dados.valorPago) ||
    dados.saldoSalarialPago || dedGlobais.length > 0 || dedPorVerba.length > 0;

  // ── Despesas / multas ──
  const temMultaProc = temValor(dados.multasProcessuaisValor) || temValor(dados.multasProcessuaisPercentual);

  // ── Parcelas personalizadas ──
  const parcelas = dados.parcelasPersonalizadas || [];

  // ── Tabelas vigentes ──
  const inssFaixas = tabelasEncargos?.inss?.faixas;
  const irFaixas = tabelasEncargos?.ir;

  const conteudo = (
    <>
      <div className="flex items-center justify-between mb-3">
        <h4 className={`font-titulo ${compacto ? 'text-base' : 'text-lg'} text-primaria`}>{titulo}</h4>
        <div className="flex gap-2 text-xs">
          <button type="button" onClick={expandirTudo} className="text-indigo-600 hover:text-indigo-800 font-medium">
            Expandir tudo
          </button>
          <span className="text-gray-300">|</span>
          <button type="button" onClick={recolherTudo} className="text-gray-500 hover:text-gray-700">
            Recolher tudo
          </button>
        </div>
      </div>

      <div className="space-y-2">
        {/* ── 1. CONTRATO ── */}
        <Secao
          id="contrato"
          titulo="Contrato e rescisão"
          resumo={`${fmtData(dados.dataAdmissao)} → ${fmtData(dados.dataDispensa)} · ${MODALIDADE_LABELS[mod] || mod || '—'}`}
          aberta={abertas.has('contrato')}
          onToggle={toggle}
        >
          <Grade>
            <Item label="Admissão">{fmtData(dados.dataAdmissao)}</Item>
            <Item label="Dispensa">{fmtData(dados.dataDispensa)}</Item>
            <Item label="Ajuizamento">{fmtData(dados.dataAjuizamento)}</Item>
            <Item label="Pgto. rescisório">{fmtData(dados.dataPgtoRescisorio)}</Item>
            <Item label="Modalidade" span={2}>{MODALIDADE_LABELS[mod] || mod || '—'}</Item>
            <Item label="Aviso prévio">
              {dados.avisoPrevioTrabalhado ? 'Trabalhado' : 'Indenizado'}
              {t.diasAvisoPrevio != null ? ` — ${t.diasAvisoPrevio} dias` : ''}
            </Item>
            <Item label="Término c/ aviso">{fmtData(t.dataEncerramentoComAviso)}</Item>
            {t.lapsoComAviso && <Item label="Lapso c/ aviso">{t.lapsoComAviso.meses} meses</Item>}
            {t.lapsoSemAviso && <Item label="Lapso s/ aviso">{t.lapsoSemAviso.meses} meses</Item>}
          </Grade>
          {(afastamentos.length > 0 || temAfastLegado) && (
            <div>
              <p className="campo-label mb-1">Afastamentos</p>
              {afastamentos.length > 0 ? (
                <Tabela
                  colunas={[{ titulo: 'Início' }, { titulo: 'Fim' }]}
                  linhas={afastamentos.map((a) => [fmtData(a.inicio), fmtData(a.fim)])}
                />
              ) : (
                <p className="font-mono text-sm">
                  {dados.mesesAfastamento || 0} meses e {dados.diasAfastamento || 0} dias
                </p>
              )}
            </div>
          )}
        </Secao>

        {/* ── 2. PRESCRIÇÃO E PRAZOS ── */}
        <Secao
          id="prazos"
          titulo="Prescrição e apuração temporal"
          resumo={`Início do cálculo ${fmtData(inicioCalculo)}${temPrescricao ? ' (marco prescricional)' : ''}`}
          aberta={abertas.has('prazos')}
          onToggle={toggle}
        >
          <Grade>
            <div className={temPrescricao ? 'col-span-2 bg-amber-50 rounded p-2 border border-amber-200' : 'col-span-2'}>
              <p className="campo-label">Início do cálculo</p>
              <p className="font-mono text-sm font-semibold">{fmtData(inicioCalculo)}</p>
              {temPrescricao ? (
                <p className="text-xs text-amber-700 mt-0.5">
                  Marco prescricional: 5 anos antes do ajuizamento (art. 7º, XXIX CF — Súmula 308 TST)
                </p>
              ) : (
                <p className="text-xs text-gray-400 mt-0.5">Sem prescrição quinquenal incidente</p>
              )}
            </div>
            {marco && <Item label="Marco prescricional">{fmtData(marco)}</Item>}
            {t.mesesRemunerados != null && (
              <Item label="Meses remunerados (FGTS)">{fmtNum(t.mesesRemunerados)}</Item>
            )}
            {t.avos13 != null && <Item label="Avos de 13º">{t.avos13}/12</Item>}
            {t.avosFerias != null && <Item label="Avos de férias prop.">{t.avosFerias}/12</Item>}
          </Grade>
        </Secao>

        {/* ── 3. REMUNERAÇÃO ── */}
        <Secao
          id="remuneracao"
          titulo="Remuneração e histórico salarial"
          resumo={`Último salário ${fmtBRL(dados.ultimoSalario)}${linhasHistorico.length ? ` · ${linhasHistorico.length} faixa(s) no histórico` : ''}`}
          aberta={abertas.has('remuneracao')}
          onToggle={toggle}
        >
          <Grade>
            <Item label="Último salário" destaque>{fmtBRL(dados.ultimoSalario)}</Item>
            {temValor(dados.mediaSalarial) && <Item label="Média salarial">{fmtBRL(dados.mediaSalarial)}</Item>}
            {temValor(dados.comissoes) && <Item label="Comissões (média)">{fmtBRL(dados.comissoes)}</Item>}
            {temValor(dados.gorjetas) && <Item label="Gorjetas (média)">{fmtBRL(dados.gorjetas)}</Item>}
            {temValor(dados.salariosMesesAtrasados) && (
              <Item label="Salários atrasados">{dados.salariosMesesAtrasados} mês(es)</Item>
            )}
            {temValor(dados.comissoesMesesAtrasados) && (
              <Item label="Comissões atrasadas">{dados.comissoesMesesAtrasados} mês(es)</Item>
            )}
            {temValor(dados.gorjetasMesesAtrasados) && (
              <Item label="Gorjetas atrasadas">{dados.gorjetasMesesAtrasados} mês(es)</Item>
            )}
            {dados.replicarSalarioHistorico && (
              <Item label="Histórico" span={2}>Último salário replicado para todo o contrato</Item>
            )}
          </Grade>
          {linhasHistorico.length > 0 && (
            <div>
              <p className="campo-label mb-1">Histórico salarial informado</p>
              <Tabela
                colunas={[
                  { titulo: 'Histórico' }, { titulo: 'Rubrica' }, { titulo: 'Início' }, { titulo: 'Fim' },
                  { titulo: 'Valor', alinhar: 'right' },
                ]}
                linhas={linhasHistorico}
              />
            </div>
          )}
        </Secao>

        {/* ── 4. JORNADA ── */}
        {temJornada && (
          <Secao
            id="jornada"
            titulo="Jornada e horas extras"
            resumo={
              periodosJornada.length > 0
                ? `${periodosJornada.length} período(s) de jornada`
                : `Divisor ${dados.divisorJornada} · HE ${fmtPct(dados.adicionalHoraExtra)}`
            }
            aberta={abertas.has('jornada')}
            onToggle={toggle}
          >
            {periodosJornada.length > 0 ? (
              <Tabela
                colunas={[
                  { titulo: 'Período' }, { titulo: 'Padrão' }, { titulo: 'Entrada' },
                  { titulo: 'Divisor', alinhar: 'right' }, { titulo: 'Adic. HE', alinhar: 'right' },
                  { titulo: 'Adic. not.', alinhar: 'right' }, { titulo: 'HE total', alinhar: 'right' },
                  { titulo: 'Not. total', alinhar: 'right' },
                ]}
                linhas={periodosJornada.map((p) => [
                  `${fmtData(p.dataInicio)} – ${fmtData(p.dataFim)}`,
                  PADRAO_LABELS[p.padraoApuracao] || p.padraoApuracao || '—',
                  p.modoEntrada === 'cartao_ponto' ? 'Cartão de ponto' : 'Média',
                  p.divisorJornada ?? '—',
                  p.adicionalHoraExtra != null ? fmtPct(p.adicionalHoraExtra) : '—',
                  p.adicionalHoraNoturna != null ? fmtPct(p.adicionalHoraNoturna) : '—',
                  p.totalHorasExtras != null ? `${fmtNum(p.totalHorasExtras, 1)} h` : '—',
                  p.totalHorasNoturnas != null ? `${fmtNum(p.totalHorasNoturnas, 1)} h` : '—',
                ])}
              />
            ) : (
              <Grade>
                <Item label="Divisor de jornada">{dados.divisorJornada}h</Item>
                <Item label="Adicional HE">{fmtPct(dados.adicionalHoraExtra)}</Item>
                {temValor(dados.qtdeHorasExtrasMensais) && (
                  <Item label="HE mensais">{fmtNum(dados.qtdeHorasExtrasMensais, 1)} h</Item>
                )}
                {temValor(dados.qtdeHorasNoturnasMensais) && (
                  <Item label="Horas noturnas mensais">{fmtNum(dados.qtdeHorasNoturnasMensais, 1)} h</Item>
                )}
                {temValor(dados.qtdeHorasNoturnasMensais) && (
                  <Item label="Adicional noturno">{fmtPct(dados.adicionalHoraNoturna)}</Item>
                )}
              </Grade>
            )}
            <Grade>
              {dados.intrajornadaModo && (
                <Item label="Intervalo intrajornada">
                  {dados.intrajornadaModo === 'manual'
                    ? `Manual — ${fmtNum(dados.intervaloIntrajornadaMensalHoras, 1)} h/mês`
                    : 'Apuração automática'}
                </Item>
              )}
              {!dados.intrajornadaModo && temValor(dados.intervaloIntrajornadaMensalHoras) && (
                <Item label="Intervalo intrajornada">{fmtNum(dados.intervaloIntrajornadaMensalHoras, 1)} h/mês</Item>
              )}
              {dados.intervaloInterjornada && (
                <Item label="Interjornada">
                  {temValor(dados.mediaInterjornadaMins) ? `${dados.mediaInterjornadaMins} min/${dados.mediaInterjornadaPeriodo || 'dia'}` : 'Sim'}
                </Item>
              )}
              {dados.rsrNaoConcedido && (
                <Item label="RSR não concedido">
                  {temValor(dados.mediaRsrDias) ? `${dados.mediaRsrDias} dia(s)/${dados.mediaRsrPeriodo || 'mês'}` : 'Sim'}
                </Item>
              )}
              {dados.feriadosLaborados && (
                <Item label="Feriados laborados">
                  {temValor(dados.mediaFeriadosDias) ? `${dados.mediaFeriadosDias} dia(s)` : 'Sim'}
                </Item>
              )}
              {dados.adicionalNoturnoOJ97 && <Item label="OJ 97 SDI-1">Adicional noturno sobre HE</Item>}
              {dados.intervaloDigitacao && (
                <Item label="Intervalo de digitação (art. 72 CLT)">
                  Ciclo de {dados.regimeDigitacao === '50min' ? '50' : '90'} min
                </Item>
              )}
              {dados.intervaloTermico && (
                <Item label="Recuperação térmica (art. 253 CLT)">
                  {dados.tipoAmbienteTermico === 'frio' ? 'Ambiente frio' : 'Ambiente quente'}
                </Item>
              )}
            </Grade>
          </Secao>
        )}

        {/* ── 5. ADICIONAIS ── */}
        {temAdicionais && (
          <Secao
            id="adicionais"
            titulo="Adicionais e indenizações"
            resumo={[
              temValor(dados.adicionalInsalubridadePercentual) && `Insalubridade ${fmtPct(dados.adicionalInsalubridadePercentual)}`,
              temValor(dados.adicionalPericulosidadePercentual) && `Periculosidade ${fmtPct(dados.adicionalPericulosidadePercentual)}`,
              temValor(dados.valorDanoMoral) && `Dano moral ${fmtBRL(dados.valorDanoMoral)}`,
            ].filter(Boolean).join(' · ')}
            aberta={abertas.has('adicionais')}
            onToggle={toggle}
          >
            <Grade>
              {temValor(dados.adicionalInsalubridadePercentual) && (
                <>
                  <Item label="Insalubridade">{fmtPct(dados.adicionalInsalubridadePercentual)} s/ salário mínimo</Item>
                  <Item label="Período insalubre">
                    {dados.dataInicioInsalubridade || dados.dataFimInsalubridade
                      ? `${fmtData(dados.dataInicioInsalubridade)} – ${fmtData(dados.dataFimInsalubridade)}`
                      : 'Todo o contrato'}
                  </Item>
                </>
              )}
              {temValor(dados.adicionalPericulosidadePercentual) && (
                <>
                  <Item label="Periculosidade">{fmtPct(dados.adicionalPericulosidadePercentual)} s/ salário base</Item>
                  <Item label="Período periculoso">
                    {dados.dataInicioPericulosidade || dados.dataFimPericulosidade
                      ? `${fmtData(dados.dataInicioPericulosidade)} – ${fmtData(dados.dataFimPericulosidade)}`
                      : 'Todo o contrato'}
                  </Item>
                </>
              )}
              {temValor(dados.valorDanoMoral) && <Item label="Dano moral">{fmtBRL(dados.valorDanoMoral)}</Item>}
            </Grade>
          </Secao>
        )}

        {/* ── 6. FÉRIAS E 13º ── */}
        {(ferias.length > 0 || decimos.length > 0) && (
          <Secao
            id="ferias13"
            titulo="Períodos de férias e 13º salário"
            resumo={`${ferias.length} período(s) aquisitivo(s) · ${decimos.length} ano(s) de 13º`}
            aberta={abertas.has('ferias13')}
            onToggle={toggle}
          >
            {ferias.length > 0 && (
              <div>
                <p className="campo-label mb-1">Férias</p>
                <Tabela
                  colunas={[
                    { titulo: '#' }, { titulo: 'Período aquisitivo' }, { titulo: 'Situação' },
                    { titulo: 'Avos', alinhar: 'right' }, { titulo: 'Valor pago', alinhar: 'right' },
                  ]}
                  linhas={ferias.map((p, i) => [
                    p.numero ?? i + 1,
                    `${fmtData(p.inicioAquisitivo)} – ${fmtData(p.fimAquisitivo)}`,
                    statusFerias(p),
                    p.avos != null ? `${p.avos}/12` : '12/12',
                    temValor(p.valorPago) ? fmtBRL(p.valorPago) : '—',
                  ])}
                />
              </div>
            )}
            {decimos.length > 0 && (
              <div>
                <p className="campo-label mb-1">13º salário</p>
                <Tabela
                  colunas={[
                    { titulo: 'Ano' }, { titulo: 'Tipo' }, { titulo: 'Situação' },
                    { titulo: 'Avos', alinhar: 'right' }, { titulo: 'Valor pago', alinhar: 'right' },
                  ]}
                  linhas={decimos.map((p) => [
                    p.anoReferencia,
                    p.tipo === 'proporcional' ? 'Proporcional' : 'Integral',
                    statusDecimo(p),
                    p.avos != null ? `${p.avos}/12` : '12/12',
                    temValor(p.valorPago) ? fmtBRL(p.valorPago) : '—',
                  ])}
                />
              </div>
            )}
          </Secao>
        )}

        {/* ── 7. DEDUÇÕES ── */}
        {temDeducoes && (
          <Secao
            id="deducoes"
            titulo="Deduções e valores já pagos"
            resumo={[
              temValor(dados.fgtsDepositado) && `FGTS depositado ${fmtBRL(dados.fgtsDepositado)}`,
              dados.fgtsIntegralizado && 'FGTS integralizado',
              temValor(dados.valorPago) && `Pago na rescisão ${fmtBRL(dados.valorPago)}`,
            ].filter(Boolean).join(' · ') || `${dedGlobais.length + dedPorVerba.length} dedução(ões)`}
            aberta={abertas.has('deducoes')}
            onToggle={toggle}
          >
            <Grade>
              {temValor(dados.fgtsDepositado) && <Item label="FGTS depositado">{fmtBRL(dados.fgtsDepositado)}</Item>}
              {dados.fgtsIntegralizado && <Item label="FGTS">Integralizado (sem diferenças)</Item>}
              {temValor(dados.valorPago) && <Item label="Pago na rescisão">{fmtBRL(dados.valorPago)}</Item>}
              {dados.saldoSalarialPago && <Item label="Saldo de salário">Já pago</Item>}
            </Grade>
            {dedGlobais.length > 0 && (
              <div>
                <p className="campo-label mb-1">Deduções globais</p>
                <Tabela
                  colunas={[{ titulo: 'Descrição' }, { titulo: 'Valor', alinhar: 'right' }]}
                  linhas={dedGlobais.map((d) => [d.descricao || '—', fmtBRL(d.valor)])}
                />
              </div>
            )}
            {dedPorVerba.length > 0 && (
              <div>
                <p className="campo-label mb-1">Deduções por verba</p>
                <Tabela
                  colunas={[{ titulo: 'Verba' }, { titulo: 'Descrição' }, { titulo: 'Valor', alinhar: 'right' }]}
                  linhas={dedPorVerba.map((d) => [nomeVerba(d.codigoVerba), d.descricao || '—', fmtBRL(d.valor)])}
                />
              </div>
            )}
          </Secao>
        )}

        {/* ── 8. DESPESAS E MULTAS ── */}
        <Secao
          id="despesas"
          titulo="Honorários, despesas e multas"
          resumo={[
            `Honorários ${fmtPct(dados.percentualHonorarios ?? 0.15)}`,
            dados.aplicarCustas && 'Custas 2%',
            dados.aplicarHonorariosPericiais && 'Periciais',
            dados.aplicarMulta467 && 'Multa 467',
            temMultaProc && 'Multa processual',
          ].filter(Boolean).join(' · ')}
          aberta={abertas.has('despesas')}
          onToggle={toggle}
        >
          <Grade>
            <Item label="Honorários advocatícios">{fmtPct(dados.percentualHonorarios ?? 0.15)} do líquido</Item>
            <Item label="Custas processuais">{dados.aplicarCustas ? '2% da condenação' : 'Não aplicadas'}</Item>
            <Item label="Honorários periciais">
              {dados.aplicarHonorariosPericiais ? fmtBRL(dados.honorariosPericiaisValor) : 'Não aplicados'}
            </Item>
            <Item label="Multa art. 477 CLT">
              {dados.dataPgtoRescisorio ? `Pgto. em ${fmtData(dados.dataPgtoRescisorio)}` : 'Conforme verba'}
            </Item>
            {temMultaProc && (
              <Item label="Multa processual" span={2}>
                {temValor(dados.multasProcessuaisPercentual)
                  ? `${fmtPct(dados.multasProcessuaisPercentual, 1)} sobre ${dados.multasProcessuaisBase === 'causa' ? 'o valor da causa' : 'a condenação'}`
                  : fmtBRL(dados.multasProcessuaisValor)}
                {dados.multasProcessuaisBase === 'causa' && temValor(dados.valorCausa)
                  ? ` (causa: ${fmtBRL(dados.valorCausa)})` : ''}
              </Item>
            )}
          </Grade>
          {dados.aplicarMulta467 && (
            <div>
              <p className="campo-label mb-1">Multa art. 467 CLT — verbas incontroversas selecionadas</p>
              {(dados.multa467BaseVerbas || []).length > 0 ? (
                <ul className="text-xs text-gray-700 list-disc pl-5 space-y-0.5">
                  {dados.multa467BaseVerbas.map((c) => <li key={c}>{nomeVerba(c)}</li>)}
                </ul>
              ) : (
                <p className="text-xs text-gray-400">Nenhuma verba selecionada como base</p>
              )}
            </div>
          )}
        </Secao>

        {/* ── 9. PARCELAS PERSONALIZADAS ── */}
        {parcelas.length > 0 && (
          <Secao
            id="parcelas"
            titulo="Parcelas personalizadas"
            resumo={`${parcelas.length} parcela(s)`}
            aberta={abertas.has('parcelas')}
            onToggle={toggle}
          >
            <Tabela
              colunas={[{ titulo: 'Parcela' }, { titulo: 'Natureza' }, { titulo: 'Reflexos' }]}
              linhas={parcelas.map((p) => [
                p.nome,
                p.natureza === 'indenizatoria' ? 'Indenizatória' : 'Salarial',
                [
                  (p.incideFgts ?? p.natureza !== 'indenizatoria') && 'FGTS',
                  (p.incideInss ?? p.natureza !== 'indenizatoria') && 'INSS',
                  (p.incideIr ?? p.natureza !== 'indenizatoria') && 'IR',
                ].filter(Boolean).join(', ') || '—',
              ])}
            />
          </Secao>
        )}

        {/* ── 10. TABELAS VIGENTES ── */}
        {(inssFaixas || irFaixas) && (
          <Secao
            id="tabelas"
            titulo="Tabelas legais aplicadas"
            resumo={`INSS teto ${fmtBRL(tabelasEncargos?.inss?.contribuicaoMaxima)}`}
            aberta={abertas.has('tabelas')}
            onToggle={toggle}
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {inssFaixas && (
                <div>
                  <p className="campo-label mb-1">
                    INSS progressivo — teto {fmtBRL(tabelasEncargos.inss.contribuicaoMaxima)}
                  </p>
                  <Tabela
                    colunas={[{ titulo: 'Até' }, { titulo: 'Alíquota', alinhar: 'right' }]}
                    linhas={inssFaixas.map((f) => [fmtBRL(f.ate), fmtPct(f.aliquota, 1)])}
                  />
                </div>
              )}
              {irFaixas && (
                <div>
                  <p className="campo-label mb-1">IRPF mensal (RRA — art. 12-A Lei 7.713/88)</p>
                  <Tabela
                    colunas={[{ titulo: 'Até' }, { titulo: 'Alíquota', alinhar: 'right' }, { titulo: 'Dedução', alinhar: 'right' }]}
                    linhas={irFaixas.map((f) => [
                      Number.isFinite(f.ate) ? fmtBRL(f.ate) : 'acima',
                      fmtPct(f.aliquota, 1),
                      fmtBRL(f.deducao),
                    ])}
                  />
                </div>
              )}
            </div>
          </Secao>
        )}
      </div>
    </>
  );

  if (compacto) return <div id="parametros-calculo">{conteudo}</div>;
  return <div id="parametros-calculo" className="card p-6">{conteudo}</div>;
}
