// ===
// obras.js: cadastro de obras pelo engenheiro (Supabase)
// Depende de: supabase-client.js e clientes.js (clientesCache)
// O RLS do banco garante que só o engenheiro consegue gravar
// ===

// Mostra mensagem no card. tipo: "success" | "warning" | "danger"
function mostrarMensagemObra(texto, tipo) {
  const caixa = document.getElementById("obra-msg");
  caixa.className = `alert alert-${tipo} mt-3`;
  caixa.textContent = texto;
}

// Obras vindas do banco. Lista usada pelo Diário e Orçamento
let obrasCache = [];

// busca todas as obras e a proteção do RLS libera apenas para o engenheiro
async function carregarObras() {
  const { data, error } = await clienteSupabase
    .from("obras")
    .select("id, codigo, nome, local, cliente_id")
    .order("codigo", { ascending: true });

  if (error) console.error(error);
  obrasCache = error || !data ? [] : data;

  filtrarObrasDoDiario();
  preencherObrasDoOrcamento();
}

// Diário mostra obras de clientes escolhidos ou todas
function filtrarObrasDoDiario() {
  const select = document.getElementById("obra-selecionada");
  const idCliente = document.getElementById("diario-cliente").value;
  select.innerHTML = "";

  const obras = idCliente
    ? obrasCache.filter((o) => o.cliente_id === idCliente)
    : obrasCache;

  if (obras.length === 0) {
    const vazia = criarElemento(
      "option",
      idCliente ? "Este cliente ainda não tem obra" : "Nenhuma obra cadastrada",
    );
    vazia.value = "";
    vazia.disabled = true;
    vazia.selected = true;
    select.appendChild(vazia);
    return;
  }

  obras.forEach((obra) => {
    const opcao = criarElemento("option", `${obra.codigo} - ${obra.nome}`);
    opcao.value = obra.id;
    select.appendChild(opcao);
  });
}

// Limpa o HTML do engenheiro ao sair e clientes não enxergam nomes de outros clientes
function limparPainelEngenheiro() {
  obrasCache = [];
  limparClientes();

  const clientes = document.getElementById("cad-cliente");
  clientes.innerHTML = "";
  const aviso = criarElemento("option", "Faça login como engenheiro");
  aviso.value = "";
  clientes.appendChild(aviso);

  document.getElementById("diario-cliente").innerHTML = "";
  document.getElementById("obra-selecionada").innerHTML = "";

  limparOrcamentos();
}

// Chamada de envio de formulário
async function cadastrarObra(evento) {
  evento.preventDefault();

  const nome = document.getElementById("obra-nome").value.trim();
  const localObra = document.getElementById("obra-local").value.trim();
  const regime = document.getElementById("obra-regime").value;
  const clienteId = document.getElementById("cad-cliente").value;

  if (!nome || !clienteId) {
    mostrarMensagemObra(
      "Informe o nome da obra e escolha o cliente.",
      "warning",
    );
    return;
  }
  const botao = document.getElementById("btn-cadastrar-obra");
  botao.disabled = true;

  const { data, error } = await clienteSupabase
    .from("obras")
    .insert({
      nome: nome,
      local: localObra,
      regime: regime,
      cliente_id: clienteId,
    })
    .select("codigo, nome")
    .single();

  botao.disabled = false;

  if (error) {
    console.error(error);
    mostrarMensagemObra("Não foi possível cadastrar a obra.", "danger");
    return;
  }

  mostrarMensagemObra(
    `Obra cadastrada: ${data.codigo} (${data.nome}) para ${nomeDoCliente(clienteId)}.`,
    "success",
  );
  document.getElementById("form-obra").reset();
  carregarObras();
}

// Conecta os eventos quando a página terminar de carregar
document.addEventListener("DOMContentLoaded", () => {
  document
    .getElementById("form-obra")
    .addEventListener("submit", cadastrarObra);
  document
    .getElementById("diario-cliente")
    .addEventListener("change", filtrarObrasDoDiario);
});
