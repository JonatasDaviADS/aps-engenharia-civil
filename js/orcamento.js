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
