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

// Cálculos do painel (dashboard)

// Divide o valor global em entrada / intermediária / saldo
function calcularParcelas(orc) {
  const valor = Number(orc.valor) || 0;
  const pe = Number(orc.pct_entrada) || 0;
  const pi = Number(orc.pct_intermediaria) || 0;
  const ps = 100 - pe - pi;

  const entrada = centavos((valor * pe) / 100);
  const inter = centavos((valor * pi) / 100);
  const saldo = centavos(valor - entrada - inter);

  return { valor, pe, pi, ps, entrada, inter, saldo };
}

// verificação da validade
function situacaoValidade(orc) {
  if (!orc.data || !orc.validade_dias) return null;
  const vence = somarDias(orc.data, Number(orc.validade_dias));
  const hoje = hojeISO();

  if (vence < hoje) return { vence, rotulo: "Vencida", cor: "danger" };
  if (vence <= somarDias(hoje, 3))
    return { vence, rotulo: "Vence em breve", cor: "warning" };
  return { vence, rotulo: "Vigente", cor: "success" };
}

function atualizarPainelOrcamento() {
  const orc = lerFormularioOrcamento();
  const p = calcularParcelas(orc);

  document.getElementById("orc-pct-saldo").value = p.ps;

  document.getElementById("kpi-valor").textContent = moeda(p.valor);
  document.getElementById("kpi-entrada").textContent = moeda(p.entrada);
  document.getElementById("kpi-inter").textContent = moeda(p.inter);
  document.getElementById("kpi-saldo").textContent = moeda(p.saldo);
  document.getElementById("kpi-pct-entrada").textContent = `${p.pe}%`;
  document.getElementById("kpi-pct-inter").textContent = `${p.pi}%`;
  document.getElementById("kpi-pct-saldo").textContent = `${p.ps}%`;

  const pcts = p.ps < 0 ? [0, 0, 0] : [p.pe, p.pi, p.ps];
  ["barra-entrada", "barra-inter", "barra-saldo"].forEach((id, i) => {
    document.getElementById(id).style.width = `${pcts[i]}%`;
  });

  document.getElementById("kpi-prazo").textContent = orc.prazo || "-";
  document.getElementById("kpi-garantia").textContent = orc.garantia || "-";

  const sit = situacaoValidade(orc);
  const selo = document.getElementById("kpi-validade-status");
  document.getElementById("kpi-validade").textContent = sit
    ? `até ${formatarData(sit.vence)}`
    : "-";

  selo.className = sit ? `badge text-bg-${sit.cor}` : "d-none";
  selo.textContent = sit ? sit.rotulo : "";

  renderizarPreviaOrcamento(orc, p);
}

// Obra escolhida --- preenhce contratante e local
// Monta as opções do select de obras a partir do obrasCache
function preencherObrasDoOrcamento() {
  const select = document.getElementById("orc-obra");
  const escolhida = select.value;
  select.innerHTML = "";
  const primeira = criarElemento("option", "Selecione a obra");
  primeira.value = "";
  select.appendChild(primeira);

  obrasCache.forEach((obra) => {
    const texto = `${obra.codigo} - ${obra.nome} (${nomeDoCliente(obra.cliente_id)})`;
    const opcao = criarElemento("option", texto);
    opcao.value = obra.id;
    select.appendChild(opcao);
  });
  select.value = escolhida;
}

// Escolher uma obra, preenche contratante e local do serviço
function aoEscolherObraOrcamento() {
  const obra = obrasCache.find(
    (o) => o.id === document.getElementById("orc-obra").value,
  );
  if (!obra) return;

  const contratante = document.getElementById("orc-contratante");
  const localServ = document.getElementById("orc-local");
  if (!contratante.value) contratante.value = nomeDoCliente(obra.cliente_id);
  if (!localServ.value) localServ.value = obra.local || "";
  atualizarPainelOrcamento();
}

// Formulario WORD cedido pelo engenheiro
function linhaRotulo(rotulo, valor) {
  const p = criarElemento("p", null, "mb-1");
  p.appendChild(criarElemento("strong", `${rotulo}: `));
  p.appendChild(document.createTextNode(valor || "-"));
  return p;
}

function listaDeItens(itens) {
  const ul = criarElemento("ul", null, "mb-2");
  itens.forEach((item) => ul.appendChild(criarElemento("li", item)));
  return ul;
}

function renderizarPreviaOrcamento(orc, p) {
  const area = document.getElementById("orc-preview");
  area.innerHTML = "";

  area.appendChild(
    criarElemento(
      "h4",
      `PROPOSTA TÉCNICA E ORÇAMENTÁRIA Nº ${orc.numero || "___"}`,
      "fw-bold text-navy text-center mb-3",
    ),
  );
  area.appendChild(linhaRotulo("CONTRATANTE", orc.contratante));
  area.appendChild(linhaRotulo("LOCAL DO SERVIÇO", orc.local_servico));
  area.appendChild(linhaRotulo("OBJETO", orc.objeto));
  area.appendChild(
    linhaRotulo(
      "RESPONSÁVEL TÉCNICO",
      `${orc.responsavel || ""} | ${orc.crea || ""}`,
    ),
  );
  area.appendChild(linhaRotulo("DATA", orc.data ? formatarData(orc.data) : ""));
  area.appendChild(
    linhaRotulo(
      "VALIDADE DA PROPOSTA",
      orc.validade_dias ? `${orc.validade_dias} dias` : "",
    ),
  );

  // Diretrizes
  area.appendChild(
    criarElemento(
      "h6",
      "1. DIRETRIZES TÉCNICAS E PARECER DE ENGENHARIA",
      "fw-bold mt-4",
    ),
  );
  (orc.diretrizes || "-").split("\n").forEach((par) => {
    if (par.trim()) area.appendChild(criarElemento("p", par, "mb-2"));
  });

  // ESCOPO
  area.appendChild(
    criarElemento("h6", "2. ESCOPO RESUMIDO DOS SERVIÇOS", "fw-bold mt-4"),
  );
  area.appendChild(listaDeItens(orc.escopo.length ? orc.escopo : ["-"]));

  // Condições financeiras
  area.appendChild(
    criarElemento(
      "h6",
      "3. CONDIÇÕES FINANCEIRAS E FLUXO DE DESEMBOLSO",
      "fw-bold mt-4",
    ),
  );
  area.appendChild(
    linhaRotulo(
      "VALOR GLOBAL FECHADO (MÃO DE OBRA E MATERIAIS INCLUSOS)",
      moeda(p.valor),
    ),
  );

  area.appendChild(criarElemento("p", "Fluxo de pagamento proposto:", "mb-1"));
  area.appendChild(
    listaDeItens([
      `${p.pe}% de Entrada / Sinal: ${moeda(p.entrada)} ${orc.gatilho_entrada || ""}`,
      `${p.pi}% Intermediário: ${moeda(p.inter)} ${orc.gatilho_intermediaria || ""}`,
      `${p.ps}% Saldo Final: ${moeda(p.saldo)} ${orc.gatilho_saldo || ""}`,
    ]),
  );
  area.appendChild(linhaRotulo("Prazo de Execução", orc.prazo));
  area.appendChild(linhaRotulo("Garantia Técnica", orc.garantia));

  // OBSERVAÇÕES
  if (orc.observacoes) {
    area.appendChild(criarElemento("h6", "4. OBSERVAÇÕES", "fw-bold mt-4"));
    area.appendChild(
      listaDeItens(orc.observacoes.split("\n").filter((l) => l.trim())),
    );
  }

  // ASSINATURA
  const assinatura = criarElemento("div", null, "text-center mt-5");
  assinatura.appendChild(criarElemento("div", "_____________________________"));
  assinatura.appendChild(
    criarElemento("div", orc.responsavel || "", "fw-semibold"),
  );
  assinatura.appendChild(
    criarElemento("div", orc.crea || "", "small text-muted"),
  );
  area.appendChild(assinatura);
}

// SALVAR insert ou update para o supabase
function mostrarMensagemOrc(texto, tipo) {
  const caixa = document.getElementById("orc-msg");
  caixa.className = `alert alert-${tipo} mt-3`;
  caixa.textContent = texto;
}

async function salvarOrcamento(evento) {
  evento.preventDefault();
  const orc = lerFormularioOrcamento();
  const p = calcularParcelas(orc);

  if (!orc.obra_id) return mostrarMensagemOrc("Escolha a obra.", "warning");
  if (!(p.valor > 0))
    return mostrarMensagemOrc(
      "Informe o valor global (maior que zero).",
      "warning",
    );
  if (p.pe < 0 || p.pi < 0 || p.ps < 0)
    return mostrarMensagemOrc(
      "Entrada + intermediária não podem passar de 100%.",
      "warning",
    );

  const botao = document.getElementById("btn-orc-salvar");
  botao.disabled = true;

  const consulta = orcEditandoId
    ? clienteSupabase.from("orcamentos").update(orc).eq("id", orcEditandoId)
    : clienteSupabase.from("orcamentos").insert(orc);
  const { data, error } = await consulta.select("id").single();

  botao.disabled = false;

  if (error) {
    console.error(error);
    return mostrarMensagemOrc("Não foi possível salvar o orçamento.", "danger");
  }

  orcEditandoId = data.id;
  document.getElementById("orc-titulo-form").textContent =
    `Editando orçamento Nº ${orc.numero || "s/ número"}`;
  mostrarMensagemOrc("Orçamento salvo.", "success");
  await carregarOrcamentos();
}

// Orçamentos salvos
async function carregarOrcamentos() {
  const { data, error } = await clienteSupabase
    .from("orcamentos")
    .select("*, obras(codigo, nome)")
    .order("criado_em", { ascending: false });
  if (error) console.error(error);
  orcamentosCache = error || !data ? [] : data;
  renderizarListaOrcamentos();
}

function renderizarListaOrcamentos() {
  const corpo = document.getElementById("tabela-orcamentos");
  corpo.innerHTML = "";

  const total = orcamentosCache.reduce(
    (soma, o) => soma + Number(o.valor || 0),
    0,
  );
  const vigentes = orcamentosCache.filter((o) => {
    const sit = situacaoValidade(o);
    return sit && sit.rotulo !== "Vencida";
  }).length;
  document.getElementById("kpi-qtd-orc").textContent = orcamentosCache.length;
  document.getElementById("kpi-total-orc").textContent = moeda(total);
  document.getElementById("kpi-vigentes-orc").textContent = vigentes;

  if (orcamentosCache.length === 0) {
    const linha = document.createElement("tr");
    const celula = criarElemento(
      "td",
      "Nenhum orçamento salvo.",
      "text-muted text-center",
    );
    celula.colSpan = 4;
    linha.appendChild(celula);
    corpo.appendChild(linha);
    return;
  }

  orcamentosCache.forEach((orc) => {
    const linha = document.createElement("tr");
    linha.className = "linha-clicavel";
    linha.dataset.id = orc.id;
    linha.appendChild(criarElemento("td", orc.numero || "-", "fw-semibold"));
    linha.appendChild(criarElemento("td", orc.obras ? orc.obras.codigo : "-"));
    linha.appendChild(criarElemento("td", moeda(orc.valor), "text-end"));

    const sit = situacaoValidade(orc);
    const celulaSit = document.createElement("td");
    celulaSit.appendChild(
      criarElemento(
        "span",
        sit ? sit.rotulo : "-",
        sit ? `badge text-bg-${sit.cor}` : "",
      ),
    );
    linha.appendChild(celulaSit);

    linha.addEventListener("click", () => abrirOrcamento(orc.id));
    corpo.appendChild(linha);
  });
  marcarLinhaSelecionada();
}

function abrirOrcamento(id) {
  const orc = orcamentosCache.find((o) => o.id === id);
  if (!orc) return;
  orcEditandoId = id;
  preencherFormularioOrcamento(orc);
  document.getElementById("orc-titulo-form").textContent =
    `Editando orçamento Nº ${orc.numero || "s/ número"}`;
  document.getElementById("orc-msg").className = "mt-3";
  document.getElementById("orc-msg").textContent = "";
  marcarLinhaSelecionada();
}

function marcarLinhaSelecionada() {
  document.querySelectorAll("#tabela-orcamentos tr").forEach((tr) => {
    tr.classList.toggle("table-active", tr.dataset.id === orcEditandoId);
  });
}

function imprimirOrcamento() {
  const area = document.getElementById("area-impressao");
  area.innerHTML = "";
  area.appendChild(document.getElementById("orc-preview").cloneNode(true));
  window.print();
}

function limparOrcamentos() {
  orcamentosCache = [];
  document.getElementById("orc-obra").innerHTML = "";
  renderizarListaOrcamentos();
  novoOrcamento();
}

// Faz a ligação dos eventos
document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("form-orcamento");
  form.addEventListener("submit", salvarOrcamento);
  form.addEventListener("input", atualizarPainelOrcamento);
  document
    .getElementById("orc-obra")
    .addEventListener("change", aoEscolherObraOrcamento);
  document
    .getElementById("btn-orc-novo")
    .addEventListener("click", novoOrcamento);
  document
    .getElementById("btn-orc-imprimir")
    .addEventListener("click", imprimirOrcamento);
  novoOrcamento();
});
