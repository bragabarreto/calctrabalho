'use strict';

/**
 * Ficha de parâmetros do cálculo para o relatório PDF.
 *
 * Espelha o componente frontend ParametrosCalculo (frontend/src/components/ParametrosCalculo)
 * em HTML estático: mesmas seções, mesmos critérios de exibição, sem interatividade.
 *
 * Função pura — recebe os dados e devolve uma string HTML. Os estilos (.ficha-*)
 * ficam no template memoriaCalculo.html.
 */

const fmtBRL = (v) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(v) || 0);
const fmtPct = (v, casas = 0) => `${((Number(v) || 0) * 100).toFixed(casas)}%`;
const fmtNum = (v, casas = 2) =>
  Number(v || 0).toLocaleString('pt-BR', { maximumFractionDigits: casas });

function fmtData(d) {
  if (!d) return '—';
  if (d instanceof Date) {
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    return `${dd}/${mm}/${d.getFullYear()}`;
  }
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

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ─── Primitivos ─────────────────────────────────────────────────────────────

function item(label, valor, { destaque = false, span = 1 } = {}) {
  const cls = ['ficha-item', span > 1 ? `ficha-span-${span}` : '', destaque ? 'ficha-destaque' : ''].filter(Boolean).join(' ');
  return `<div class="${cls}"><label>${esc(label)}</label><span>${valor}</span></div>`;
}

function grade(itens) {
  const lista = itens.filter(Boolean);
  if (!lista.length) return '';
  return `<div class="ficha-grade">${lista.join('')}</div>`;
}

function tabela(colunas, linhas) {
  if (!linhas.length) return '';
  const th = colunas
    .map((c) => `<th${c.alinhar === 'right' ? ' class="valor"' : ''}>${esc(c.titulo)}</th>`)
    .join('');
  const tr = linhas
    .map((l) => `<tr>${l.map((cel, j) => `<td${colunas[j]?.alinhar === 'right' ? ' class="valor"' : ''}>${cel}</td>`).join('')}</tr>`)
    .join('');
  return `<table class="ficha-tabela"><thead><tr>${th}</tr></thead><tbody>${tr}</tbody></table>`;
}

function subtitulo(texto) {
  return `<p class="ficha-subtitulo">${esc(texto)}</p>`;
}

function secao(titulo, corpo) {
  const partes = corpo.filter(Boolean);
  if (!partes.length) return '';
  return `<div class="ficha-secao"><div class="ficha-secao-titulo">${esc(titulo)}</div>${partes.join('')}</div>`;
}

// ─── Ficha ──────────────────────────────────────────────────────────────────

/**
 * @param {Object} opts
 * @param {Object} opts.dados           — parâmetros do cálculo (store.dados / simulacoes.parametros)
 * @param {Object} [opts.temporal]      — resultado.temporal
 * @param {Array}  [opts.verbas]        — verbas do resultado ({codigo, nome}) para traduzir códigos
 * @param {string} [opts.modalidade]    — sobrepõe dados.modalidade
 * @param {Object} [opts.tabelasEncargos] — resultado.tabelasEncargos
 * @returns {string} HTML
 */
function montarFichaParametros({ dados = {}, temporal, verbas = [], modalidade, tabelasEncargos } = {}) {
  const t = temporal || {};
  const mod = modalidade || dados.modalidade;
  const nomeVerba = (codigo) => esc(verbas.find((v) => v.codigo === codigo)?.nome || codigo);

  // ── Prescrição ──
  const marco = t.marcoPrescricional ? String(t.marcoPrescricional).slice(0, 10) : null;
  const admissao = dados.dataAdmissao ? String(dados.dataAdmissao).slice(0, 10) : null;
  const temPrescricao = !!(marco && admissao && marco > admissao);
  const inicioCalculo = temPrescricao ? marco : dados.dataAdmissao;

  // ── Afastamentos ──
  const afastamentos = dados.periodosAfastamento || [];
  const temAfastLegado = temValor(dados.mesesAfastamento) || temValor(dados.diasAfastamento);

  // ── Histórico salarial ──
  const historicos = (dados.historicosSalariais || []).filter((h) => (h.parcelas || []).length > 0);
  const linhasHistorico = historicos.flatMap((h) =>
    (h.parcelas || []).flatMap((p) =>
      (p.faixas || []).map((f) => [esc(h.titulo), esc(p.nome), fmtMes(f.inicio), fmtMes(f.fim), fmtBRL(f.valor)])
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

  const secoes = [];

  // 1. Contrato
  secoes.push(secao('Contrato e rescisão', [
    grade([
      item('Admissão', fmtData(dados.dataAdmissao)),
      item('Dispensa', fmtData(dados.dataDispensa)),
      item('Ajuizamento', fmtData(dados.dataAjuizamento)),
      item('Pgto. rescisório', fmtData(dados.dataPgtoRescisorio)),
      item('Modalidade', esc(MODALIDADE_LABELS[mod] || mod || '—'), { span: 2 }),
      item('Aviso prévio', `${dados.avisoPrevioTrabalhado ? 'Trabalhado' : 'Indenizado'}${t.diasAvisoPrevio != null ? ` — ${t.diasAvisoPrevio} dias` : ''}`),
      item('Término c/ aviso', fmtData(t.dataEncerramentoComAviso)),
      t.lapsoComAviso && item('Lapso c/ aviso', `${t.lapsoComAviso.meses} meses`),
      t.lapsoSemAviso && item('Lapso s/ aviso', `${t.lapsoSemAviso.meses} meses`),
    ]),
    (afastamentos.length > 0 || temAfastLegado) && subtitulo('Afastamentos'),
    afastamentos.length > 0
      ? tabela([{ titulo: 'Início' }, { titulo: 'Fim' }], afastamentos.map((a) => [fmtData(a.inicio), fmtData(a.fim)]))
      : temAfastLegado && `<p class="ficha-texto">${dados.mesesAfastamento || 0} meses e ${dados.diasAfastamento || 0} dias</p>`,
  ]));

  // 2. Prescrição e prazos
  secoes.push(secao('Prescrição e apuração temporal', [
    grade([
      `<div class="ficha-item ficha-span-2${temPrescricao ? ' ficha-alerta' : ''}">
        <label>Início do cálculo</label><span class="ficha-forte">${fmtData(inicioCalculo)}</span>
        <small>${temPrescricao
          ? 'Marco prescricional: 5 anos antes do ajuizamento (art. 7º, XXIX CF — Súmula 308 TST)'
          : 'Sem prescrição quinquenal incidente'}</small>
      </div>`,
      marco && item('Marco prescricional', fmtData(marco)),
      t.mesesRemunerados != null && item('Meses remunerados (FGTS)', fmtNum(t.mesesRemunerados)),
      t.avos13 != null && item('Avos de 13º', `${t.avos13}/12`),
      t.avosFerias != null && item('Avos de férias prop.', `${t.avosFerias}/12`),
    ]),
  ]));

  // 3. Remuneração
  secoes.push(secao('Remuneração e histórico salarial', [
    grade([
      item('Último salário', fmtBRL(dados.ultimoSalario), { destaque: true }),
      temValor(dados.mediaSalarial) && item('Média salarial', fmtBRL(dados.mediaSalarial)),
      temValor(dados.comissoes) && item('Comissões (média)', fmtBRL(dados.comissoes)),
      temValor(dados.gorjetas) && item('Gorjetas (média)', fmtBRL(dados.gorjetas)),
      temValor(dados.salariosMesesAtrasados) && item('Salários atrasados', `${dados.salariosMesesAtrasados} mês(es)`),
      temValor(dados.comissoesMesesAtrasados) && item('Comissões atrasadas', `${dados.comissoesMesesAtrasados} mês(es)`),
      temValor(dados.gorjetasMesesAtrasados) && item('Gorjetas atrasadas', `${dados.gorjetasMesesAtrasados} mês(es)`),
      dados.replicarSalarioHistorico && item('Histórico', 'Último salário replicado para todo o contrato', { span: 2 }),
    ]),
    linhasHistorico.length > 0 && subtitulo('Histórico salarial informado'),
    linhasHistorico.length > 0 && tabela(
      [{ titulo: 'Histórico' }, { titulo: 'Rubrica' }, { titulo: 'Início' }, { titulo: 'Fim' }, { titulo: 'Valor', alinhar: 'right' }],
      linhasHistorico
    ),
  ]));

  // 4. Jornada
  if (temJornada) {
    secoes.push(secao('Jornada e horas extras', [
      periodosJornada.length > 0
        ? tabela(
          [
            { titulo: 'Período' }, { titulo: 'Padrão' }, { titulo: 'Entrada' },
            { titulo: 'Divisor', alinhar: 'right' }, { titulo: 'Adic. HE', alinhar: 'right' },
            { titulo: 'Adic. not.', alinhar: 'right' }, { titulo: 'HE total', alinhar: 'right' },
            { titulo: 'Not. total', alinhar: 'right' },
          ],
          periodosJornada.map((p) => [
            `${fmtData(p.dataInicio)} – ${fmtData(p.dataFim)}`,
            esc(PADRAO_LABELS[p.padraoApuracao] || p.padraoApuracao || '—'),
            p.modoEntrada === 'cartao_ponto' ? 'Cartão de ponto' : 'Média',
            p.divisorJornada ?? '—',
            p.adicionalHoraExtra != null ? fmtPct(p.adicionalHoraExtra) : '—',
            p.adicionalHoraNoturna != null ? fmtPct(p.adicionalHoraNoturna) : '—',
            p.totalHorasExtras != null ? `${fmtNum(p.totalHorasExtras, 1)} h` : '—',
            p.totalHorasNoturnas != null ? `${fmtNum(p.totalHorasNoturnas, 1)} h` : '—',
          ])
        )
        : grade([
          item('Divisor de jornada', `${dados.divisorJornada}h`),
          item('Adicional HE', fmtPct(dados.adicionalHoraExtra)),
          temValor(dados.qtdeHorasExtrasMensais) && item('HE mensais', `${fmtNum(dados.qtdeHorasExtrasMensais, 1)} h`),
          temValor(dados.qtdeHorasNoturnasMensais) && item('Horas noturnas mensais', `${fmtNum(dados.qtdeHorasNoturnasMensais, 1)} h`),
          temValor(dados.qtdeHorasNoturnasMensais) && item('Adicional noturno', fmtPct(dados.adicionalHoraNoturna)),
        ]),
      grade([
        dados.intrajornadaModo && item('Intervalo intrajornada',
          dados.intrajornadaModo === 'manual'
            ? `Manual — ${fmtNum(dados.intervaloIntrajornadaMensalHoras, 1)} h/mês`
            : 'Apuração automática'),
        !dados.intrajornadaModo && temValor(dados.intervaloIntrajornadaMensalHoras) &&
          item('Intervalo intrajornada', `${fmtNum(dados.intervaloIntrajornadaMensalHoras, 1)} h/mês`),
        dados.intervaloInterjornada && item('Interjornada',
          temValor(dados.mediaInterjornadaMins) ? `${dados.mediaInterjornadaMins} min/${esc(dados.mediaInterjornadaPeriodo || 'dia')}` : 'Sim'),
        dados.rsrNaoConcedido && item('RSR não concedido',
          temValor(dados.mediaRsrDias) ? `${dados.mediaRsrDias} dia(s)/${esc(dados.mediaRsrPeriodo || 'mês')}` : 'Sim'),
        dados.feriadosLaborados && item('Feriados laborados',
          temValor(dados.mediaFeriadosDias) ? `${dados.mediaFeriadosDias} dia(s)` : 'Sim'),
        dados.adicionalNoturnoOJ97 && item('OJ 97 SDI-1', 'Adicional noturno sobre HE'),
        dados.intervaloDigitacao && item('Intervalo de digitação (art. 72 CLT)', `Ciclo de ${dados.regimeDigitacao === '50min' ? '50' : '90'} min`),
        dados.intervaloTermico && item('Recuperação térmica (art. 253 CLT)', dados.tipoAmbienteTermico === 'frio' ? 'Ambiente frio' : 'Ambiente quente'),
      ]),
    ]));
  }

  // 5. Adicionais
  if (temAdicionais) {
    secoes.push(secao('Adicionais e indenizações', [
      grade([
        temValor(dados.adicionalInsalubridadePercentual) && item('Insalubridade', `${fmtPct(dados.adicionalInsalubridadePercentual)} s/ salário mínimo`),
        temValor(dados.adicionalInsalubridadePercentual) && item('Período insalubre',
          dados.dataInicioInsalubridade || dados.dataFimInsalubridade
            ? `${fmtData(dados.dataInicioInsalubridade)} – ${fmtData(dados.dataFimInsalubridade)}`
            : 'Todo o contrato'),
        temValor(dados.adicionalPericulosidadePercentual) && item('Periculosidade', `${fmtPct(dados.adicionalPericulosidadePercentual)} s/ salário base`),
        temValor(dados.adicionalPericulosidadePercentual) && item('Período periculoso',
          dados.dataInicioPericulosidade || dados.dataFimPericulosidade
            ? `${fmtData(dados.dataInicioPericulosidade)} – ${fmtData(dados.dataFimPericulosidade)}`
            : 'Todo o contrato'),
        temValor(dados.valorDanoMoral) && item('Dano moral', fmtBRL(dados.valorDanoMoral)),
      ]),
    ]));
  }

  // 6. Férias e 13º
  if (ferias.length > 0 || decimos.length > 0) {
    secoes.push(secao('Períodos de férias e 13º salário', [
      ferias.length > 0 && subtitulo('Férias'),
      ferias.length > 0 && tabela(
        [{ titulo: '#' }, { titulo: 'Período aquisitivo' }, { titulo: 'Situação' }, { titulo: 'Avos', alinhar: 'right' }, { titulo: 'Valor pago', alinhar: 'right' }],
        ferias.map((p, i) => [
          p.numero ?? i + 1,
          `${fmtData(p.inicioAquisitivo)} – ${fmtData(p.fimAquisitivo)}`,
          statusFerias(p),
          p.avos != null ? `${p.avos}/12` : '12/12',
          temValor(p.valorPago) ? fmtBRL(p.valorPago) : '—',
        ])
      ),
      decimos.length > 0 && subtitulo('13º salário'),
      decimos.length > 0 && tabela(
        [{ titulo: 'Ano' }, { titulo: 'Tipo' }, { titulo: 'Situação' }, { titulo: 'Avos', alinhar: 'right' }, { titulo: 'Valor pago', alinhar: 'right' }],
        decimos.map((p) => [
          esc(p.anoReferencia),
          p.tipo === 'proporcional' ? 'Proporcional' : 'Integral',
          statusDecimo(p),
          p.avos != null ? `${p.avos}/12` : '12/12',
          temValor(p.valorPago) ? fmtBRL(p.valorPago) : '—',
        ])
      ),
    ]));
  }

  // 7. Deduções
  if (temDeducoes) {
    secoes.push(secao('Deduções e valores já pagos', [
      grade([
        temValor(dados.fgtsDepositado) && item('FGTS depositado', fmtBRL(dados.fgtsDepositado)),
        dados.fgtsIntegralizado && item('FGTS', 'Integralizado (sem diferenças)'),
        temValor(dados.valorPago) && item('Pago na rescisão', fmtBRL(dados.valorPago)),
        dados.saldoSalarialPago && item('Saldo de salário', 'Já pago'),
      ]),
      dedGlobais.length > 0 && subtitulo('Deduções globais'),
      dedGlobais.length > 0 && tabela(
        [{ titulo: 'Descrição' }, { titulo: 'Valor', alinhar: 'right' }],
        dedGlobais.map((d) => [esc(d.descricao || '—'), fmtBRL(d.valor)])
      ),
      dedPorVerba.length > 0 && subtitulo('Deduções por verba'),
      dedPorVerba.length > 0 && tabela(
        [{ titulo: 'Verba' }, { titulo: 'Descrição' }, { titulo: 'Valor', alinhar: 'right' }],
        dedPorVerba.map((d) => [nomeVerba(d.codigoVerba), esc(d.descricao || '—'), fmtBRL(d.valor)])
      ),
    ]));
  }

  // 8. Honorários, despesas e multas
  secoes.push(secao('Honorários, despesas e multas', [
    grade([
      item('Honorários advocatícios', `${fmtPct(dados.percentualHonorarios ?? 0.15)} do líquido`),
      item('Custas processuais', dados.aplicarCustas ? '2% da condenação' : 'Não aplicadas'),
      item('Honorários periciais', dados.aplicarHonorariosPericiais ? fmtBRL(dados.honorariosPericiaisValor) : 'Não aplicados'),
      item('Multa art. 477 CLT', dados.dataPgtoRescisorio ? `Pgto. em ${fmtData(dados.dataPgtoRescisorio)}` : 'Conforme verba'),
      temMultaProc && item('Multa processual',
        (temValor(dados.multasProcessuaisPercentual)
          ? `${fmtPct(dados.multasProcessuaisPercentual, 1)} sobre ${dados.multasProcessuaisBase === 'causa' ? 'o valor da causa' : 'a condenação'}`
          : fmtBRL(dados.multasProcessuaisValor))
        + (dados.multasProcessuaisBase === 'causa' && temValor(dados.valorCausa) ? ` (causa: ${fmtBRL(dados.valorCausa)})` : ''),
        { span: 2 }),
    ]),
    dados.aplicarMulta467 && subtitulo('Multa art. 467 CLT — verbas incontroversas selecionadas'),
    dados.aplicarMulta467 && ((dados.multa467BaseVerbas || []).length > 0
      ? `<ul class="ficha-lista">${dados.multa467BaseVerbas.map((c) => `<li>${nomeVerba(c)}</li>`).join('')}</ul>`
      : '<p class="ficha-texto ficha-mudo">Nenhuma verba selecionada como base</p>'),
  ]));

  // 9. Parcelas personalizadas
  if (parcelas.length > 0) {
    secoes.push(secao('Parcelas personalizadas', [
      tabela(
        [{ titulo: 'Parcela' }, { titulo: 'Natureza' }, { titulo: 'Reflexos' }],
        parcelas.map((p) => [
          esc(p.nome),
          p.natureza === 'indenizatoria' ? 'Indenizatória' : 'Salarial',
          [
            (p.incideFgts ?? p.natureza !== 'indenizatoria') && 'FGTS',
            (p.incideInss ?? p.natureza !== 'indenizatoria') && 'INSS',
            (p.incideIr ?? p.natureza !== 'indenizatoria') && 'IR',
          ].filter(Boolean).join(', ') || '—',
        ])
      ),
    ]));
  }

  // 10. Tabelas vigentes
  if (inssFaixas || irFaixas) {
    secoes.push(secao('Tabelas legais aplicadas', [
      `<div class="ficha-duas-colunas">
        ${inssFaixas ? `<div>${subtitulo(`INSS progressivo — teto ${fmtBRL(tabelasEncargos.inss.contribuicaoMaxima)}`)}${tabela(
          [{ titulo: 'Até' }, { titulo: 'Alíquota', alinhar: 'right' }],
          inssFaixas.map((f) => [fmtBRL(f.ate), fmtPct(f.aliquota, 1)])
        )}</div>` : ''}
        ${irFaixas ? `<div>${subtitulo('IRPF mensal (RRA — art. 12-A Lei 7.713/88)')}${tabela(
          [{ titulo: 'Até' }, { titulo: 'Alíquota', alinhar: 'right' }, { titulo: 'Dedução', alinhar: 'right' }],
          irFaixas.map((f) => [Number.isFinite(f.ate) ? fmtBRL(f.ate) : 'acima', fmtPct(f.aliquota, 1), fmtBRL(f.deducao)])
        )}</div>` : ''}
      </div>`,
    ]));
  }

  return secoes.filter(Boolean).join('\n');
}

/**
 * Reconstrói um objeto `dados` mínimo a partir das colunas de `simulacoes`,
 * para simulações salvas antes da Migration 018 (sem a coluna `parametros`).
 */
function dadosDasColunas(sim) {
  const num = (v) => (v === null || v === undefined ? undefined : parseFloat(v));
  // node-pg devolve colunas DATE como Date local; normaliza para 'YYYY-MM-DD'
  const iso = (d) => {
    if (!d) return undefined;
    if (!(d instanceof Date)) return String(d).slice(0, 10);
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${mm}-${dd}`;
  };
  return {
    modalidade: sim.modalidade,
    dataAdmissao: iso(sim.data_admissao),
    dataDispensa: iso(sim.data_dispensa),
    dataAjuizamento: iso(sim.data_ajuizamento),
    dataPgtoRescisorio: iso(sim.data_pgto_rescisorio),
    avisoPrevioTrabalhado: sim.aviso_previo_trabalhado,
    ultimoSalario: num(sim.ultimo_salario),
    mediaSalarial: num(sim.media_salarial),
    comissoes: num(sim.comissoes_media_mensal),
    gorjetas: num(sim.gorjetas_media_mensal),
    salariosMesesAtrasados: sim.salarios_atrasados_meses,
    comissoesMesesAtrasados: sim.comissoes_atrasadas_meses,
    divisorJornada: num(sim.divisor_jornada),
    adicionalHoraExtra: num(sim.adicional_hora_extra),
    qtdeHorasExtrasMensais: num(sim.qtde_horas_extras_mensais),
    intervaloIntrajornadaMensalHoras: num(sim.intervalo_intrajornada_mensal_horas),
    adicionalHoraNoturna: num(sim.adicional_hora_noturna),
    qtdeHorasNoturnasMensais: num(sim.qtde_horas_noturnas_mensais),
    adicionalInsalubridadePercentual: num(sim.adicional_insalubridade_percentual),
    dataInicioInsalubridade: iso(sim.data_inicio_insalubridade),
    dataFimInsalubridade: iso(sim.data_fim_insalubridade),
    adicionalPericulosidadePercentual: num(sim.adicional_periculosidade_percentual),
    dataInicioPericulosidade: iso(sim.data_inicio_periculosidade),
    dataFimPericulosidade: iso(sim.data_fim_periculosidade),
    fgtsDepositado: num(sim.fgts_depositado),
    valorPago: num(sim.valor_pago),
    percentualHonorarios: num(sim.percentual_honorarios),
    mesesAfastamento: sim.meses_afastamento,
    diasAfastamento: sim.dias_afastamento,
    aplicarHonorariosPericiais: sim.aplicar_honorarios_periciais,
    honorariosPericiaisValor: num(sim.honorarios_periciais_valor),
    aplicarCustas: sim.aplicar_custas,
    multa467BaseVerbas: sim.multa_467_base_verbas || [],
    aplicarMulta467: (sim.multa_467_base_verbas || []).length > 0,
    periodosFerias: sim.periodos_ferias || [],
    periodosDecimoTerceiro: sim.periodos_decimo_terceiro || [],
  };
}

module.exports = { montarFichaParametros, dadosDasColunas };
