// ===============================================================
// orcamento.js: Proposta Técnica e Orçamentária (modelo do Word Nº 59)
// Tela = painel com números (cards) + formulário + pré-visualização.
// Depende de: supabase-client.js, app.js (criarElemento, formatarData),
//             obras.js (obrasCache), clientes.js (nomeDoCliente), config.js
// ===============================================================

// "Dicionário": coluna da tabela orcamentos -> id do campo no HTML.
// Com ele, ler e preencher o formulário vira um laço só (sem repetir código).
const CAMPOS_ORC = {
  numero: "orc-numero",
  data: "orc-data",
  validade_dias: "orc-validade",
  contratante: "orc-contratante",
  local_servico: "orc-local",
  objeto: "orc-objeto",
  responsavel: "orc-responsavel",
  crea: "orc-crea",
  diretrizes: "orc-diretrizes",
  valor: "orc-valor",
  pct_entrada: "orc-pct-entrada",
  pct_intermediaria: "orc-pct-inter",
  gatilho_entrada: "orc-gat-entrada",
  gatilho_intermediaria: "orc-gat-inter",
  gatilho_saldo: "orc-gat-saldo",
  prazo: "orc-prazo",
  garantia: "orc-garantia",
  observacoes: "orc-obs",
};

const NUMERICOS = [
  "valor",
  "validade_dias",
  "pct_entrada",
  "pct_intermediaria",
];

const PADRAO_ORC = {
  validade_dias: 15,
  pct_entrada: 40,
  pct_intermediaria: 30,
  gatilho_entrada:
    "na assinatura do contrato, para a aquisição dos insumos e mobilização",
  gatilho_intermediaria: "após a conclusão da etapa intermediária",
  gatilho_saldo: "no ato da entrega da obra testada e limpa",
  garantia: "05 anos (60 meses)",
};

let orcamentosCache = [];
let orcEditandoId = null;

function moeda(valor) {
  return Number(valor || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function centavos(valor) {
  return Math.round(valor * 100) / 100;
}

function hojeISO() {
  return new Date().toLocaleDateString("sv-SE");
}

function somarDias(iso, dias) {
  const [ano, mes, dia] = iso.split("-").map(Number);
  return new Date(ano, mes - 1, dia + dias).toLocaleDateString("sv-SE");
}

// Ler e preenche o formulário
// objeto pronto para o banco no supabase
function lerFormularioOrcamento() {
  const orc = { obra_id: document.getElementById("orc-obra").value || null };

  for (const coluna in CAMPOS_ORC) {
    const texto = document.getElementById(CAMPOS_ORC[coluna]).value.trim();
    if (texto === "") orc[coluna] = null;
    else if (NUMERICOS.includes(coluna)) orc[coluna] = Number(texto);
    else orc[coluna] = texto;
  }

  orc.escopo = document
    .getElementById("orc-escopo")
    .value.split("\n")
    .map((linha) => linha.trim())
    .filter((linha) => linha !== "");

  return orc;
}

function preencherFormularioOrcamento(orc) {
  document.getElementById("orc-obra").value = orc.obra_id || "";
  for (const coluna in CAMPOS_ORC) {
    const valor = orc[coluna];
    document.getElementById(CAMPOS_ORC[coluna]).value =
      valor === null || valor === undefined ? "" : valor;
  }

  document.getElementById("orc-escopo").value = (orc.escopo || []).join("\n");
  atualizarPainelOrcamento();
}

function novoOrcamento() {
  orcEditandoId = null;
  preencherFormularioOrcamento({
    ...PADRAO_ORC,
    data: hojeISO(),
    responsavel: CONFIG.responsavelPadrao,
    crea: CONFIG.creaPadrao,
  });
  document.getElementById("orc-titulo-form").textContent = "Novo orçamento";
  document.getElementById("orc-msg").className = "mt-3";
  document.getElementById("orc-msg").textContent = "";
  marcarLinhaSelecionada();
}
