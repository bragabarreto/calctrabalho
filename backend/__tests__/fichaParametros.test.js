'use strict';

const { montarFichaParametros, dadosDasColunas } = require('../src/services/pdf/fichaParametros');

const dadosBase = {
  modalidade: 'sem_justa_causa',
  dataAdmissao: '2015-03-10',
  dataDispensa: '2024-08-20',
  dataAjuizamento: '2025-01-15',
  avisoPrevioTrabalhado: false,
  ultimoSalario: 3500,
  divisorJornada: 220,
  adicionalHoraExtra: 0.5,
  percentualHonorarios: 0.15,
};

const temporalBase = {
  marcoPrescricional: '2020-01-15',
  diasAvisoPrevio: 57,
  dataEncerramentoComAviso: '2024-10-16',
  lapsoComAviso: { meses: 115 },
  lapsoSemAviso: { meses: 113 },
  mesesRemunerados: 56.5,
  avos13: 10,
  avosFerias: 7,
};

describe('montarFichaParametros', () => {
  test('seções fixas: contrato, prazos, remuneração e despesas', () => {
    const html = montarFichaParametros({ dados: dadosBase, temporal: temporalBase });
    expect(html).toContain('Contrato e rescisão');
    expect(html).toContain('Prescrição e apuração temporal');
    expect(html).toContain('Remuneração e histórico salarial');
    expect(html).toContain('Honorários, despesas e multas');
    // seções condicionais ausentes quando não há dados
    expect(html).not.toContain('Jornada e horas extras');
    expect(html).not.toContain('Adicionais e indenizações');
    expect(html).not.toContain('Deduções e valores já pagos');
    expect(html).not.toContain('Tabelas legais aplicadas');
  });

  test('datas em dd/mm/aaaa e dados temporais', () => {
    const html = montarFichaParametros({ dados: dadosBase, temporal: temporalBase });
    expect(html).toContain('10/03/2015');
    expect(html).toContain('20/08/2024');
    expect(html).toContain('Indenizado — 57 dias');
    expect(html).toContain('115 meses');
    expect(html).toContain('10/12');
    expect(html).toContain('7/12');
    expect(html).toContain('Dispensa sem Justa Causa');
  });

  test('prescrição quinquenal: marco posterior à admissão destaca o início do cálculo', () => {
    const html = montarFichaParametros({ dados: dadosBase, temporal: temporalBase });
    expect(html).toContain('ficha-alerta');
    expect(html).toContain('15/01/2020');
    expect(html).toContain('Súmula 308 TST');
  });

  test('sem prescrição quando a admissão é posterior ao marco', () => {
    const html = montarFichaParametros({
      dados: { ...dadosBase, dataAdmissao: '2022-02-01' },
      temporal: temporalBase,
    });
    expect(html).not.toContain('ficha-alerta');
    expect(html).toContain('Sem prescrição quinquenal incidente');
  });

  test('jornada por períodos, adicionais, férias/13º, deduções e tabelas', () => {
    const html = montarFichaParametros({
      dados: {
        ...dadosBase,
        jornadaPeriodos: [{
          dataInicio: '2020-01-15', dataFim: '2024-08-20', padraoApuracao: 'semanal',
          modoEntrada: 'media', divisorJornada: 220, adicionalHoraExtra: 0.5, totalHorasExtras: 40,
        }],
        adicionalInsalubridadePercentual: 0.2,
        periodosFerias: [{ numero: 1, inicioAquisitivo: '2022-03-10', fimAquisitivo: '2023-03-09', vencidas: true }],
        periodosDecimoTerceiro: [{ anoReferencia: 2024, tipo: 'proporcional', status: 'devido', avos: 10 }],
        fgtsDepositado: 1200.5,
        deducoesPorVerba: [{ codigoVerba: 'horasExtras', descricao: 'Pago em folha', valor: 300 }],
        parcelasPersonalizadas: [{ nome: 'Prêmio <mensal>', natureza: 'salarial' }],
      },
      temporal: temporalBase,
      verbas: [{ codigo: 'horasExtras', nome: 'Horas Extras' }],
      tabelasEncargos: {
        inss: { contribuicaoMaxima: 908.86, faixas: [{ ate: 1518, aliquota: 0.075 }] },
        ir: [{ ate: 2259.2, aliquota: 0, deducao: 0 }, { ate: Infinity, aliquota: 0.275, deducao: 896 }],
      },
    });
    expect(html).toContain('Jornada e horas extras');
    expect(html).toContain('Semanal');
    expect(html).toContain('40 h');
    expect(html).toContain('20% s/ salário mínimo');
    expect(html).toContain('Devidas em dobro');
    expect(html).toContain('Proporcional');
    expect(html).toContain('Horas Extras');          // código traduzido em nome
    expect(html).toContain('Prêmio &lt;mensal&gt;'); // escape de HTML
    expect(html).toContain('Tabelas legais aplicadas');
    expect(html).toContain('7.5%');
    expect(html).toContain('acima');
  });
});

describe('dadosDasColunas (simulações anteriores à Migration 018)', () => {
  test('converte colunas snake_case e datas Date para o formato da ficha', () => {
    const dados = dadosDasColunas({
      modalidade: 'pedido_demissao',
      data_admissao: new Date(2019, 4, 2, 0, 0, 0),
      data_dispensa: new Date(2023, 10, 30, 0, 0, 0),
      data_ajuizamento: '2024-02-01',
      ultimo_salario: '2500.00',
      divisor_jornada: '220.00',
      adicional_hora_extra: '0.500',
      percentual_honorarios: '0.1500',
      multa_467_base_verbas: ['saldoSalarial'],
    });
    expect(dados.dataAdmissao).toBe('2019-05-02');
    expect(dados.dataDispensa).toBe('2023-11-30');
    expect(dados.dataAjuizamento).toBe('2024-02-01');
    expect(dados.ultimoSalario).toBe(2500);
    expect(dados.aplicarMulta467).toBe(true);

    const html = montarFichaParametros({ dados });
    expect(html).toContain('02/05/2019');
    expect(html).toContain('Pedido de Demissão');
    expect(html).toContain('saldoSalarial');
  });
});
