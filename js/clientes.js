// ===============================================================
// clientes.js: lista, busca e criação de clientes (engenheiro)
// Depende de: supabase-client.js e app.js (trocarSubAba, criarElemento)
// ===============================================================

// Clientes vindos do banco. Ficam guardados aqui para várias telas
// usarem a MESMA lista (Lista, Cadastrar Obra, Diário, Orçamento).
let clientesCache = [];

// Devolve o nome de um cliente pelo id (ou "—" se não achar)
function nomeDoCliente(id) {
  const cliente = clientesCache.find((c) => c.id === id);
  return cliente ? cliente.nome : "—";
}

// Busca os clientes no banco e atualiza todas as telas que usam a lista
async function carregarClientes() {
  const { data, error } = await clienteSupabase
    .from("perfis")
    .select("id, nome, email, telefone")
    .eq("papel", "cliente")
    .order("nome");

  if (error) console.error(error); // detalhes só no Console
  clientesCache = error || !data ? [] : data;

  preencherSelectClientes("cad-cliente", "Selecione o cliente");
  preencherSelectClientes("diario-cliente", "Todos os clientes");
  preencherDatalistClientes();
  renderizarListaClientes();
}

// Preenche um <select> com os clientes, mantendo a escolha atual
function preencherSelectClientes(idSelect, textoPrimeira) {
  const select = document.getElementById(idSelect);
  if (!select) return;
  const escolhido = select.value; // guarda antes de apagar

  select.innerHTML = ""; // só apagando: seguro
  const primeira = criarElemento("option", textoPrimeira);
  primeira.value = "";
  select.appendChild(primeira);

  clientesCache.forEach((cliente) => {
    const opcao = criarElemento("option", cliente.nome);
    opcao.value = cliente.id; // o que vai para o banco
    select.appendChild(opcao);
  });

  select.value = escolhido; // devolve a escolha (se ainda existir)
}

// Sugestões do campo de busca (<datalist>): nomes e e-mails
function preencherDatalistClientes() {
  const lista = document.getElementById("datalist-clientes");
  lista.innerHTML = "";
  clientesCache.forEach((cliente) => {
    const opcao = document.createElement("option");
    opcao.value = cliente.nome;
    lista.appendChild(opcao);
  });
}

// Desenha a tabela, filtrando pelo texto digitado na busca
function renderizarListaClientes() {
  const termo = document
    .getElementById("busca-cliente")
    .value.trim()
    .toLowerCase();
  const corpo = document.getElementById("tabela-clientes");
  corpo.innerHTML = "";

  // filter: fica só quem tem o termo no nome, e-mail ou telefone
  const filtrados = clientesCache.filter((c) =>
    [c.nome, c.email, c.telefone].some((campo) =>
      (campo || "").toLowerCase().includes(termo),
    ),
  );

  document.getElementById("total-clientes").textContent = filtrados.length;

  if (filtrados.length === 0) {
    const linha = document.createElement("tr");
    const celula = criarElemento(
      "td",
      termo ? "Nenhum cliente encontrado." : "Nenhum cliente cadastrado.",
      "text-muted text-center",
    );
    celula.colSpan = 4;
    linha.appendChild(celula);
    corpo.appendChild(linha);
    return;
  }

  filtrados.forEach((cliente) => {
    const linha = document.createElement("tr");
    linha.appendChild(criarElemento("td", cliente.nome, "fw-semibold"));
    linha.appendChild(criarElemento("td", cliente.email || "—"));
    linha.appendChild(criarElemento("td", cliente.telefone || "—"));

    // Botão que "conecta" o cliente ao cadastro de obra
    const acao = document.createElement("td");
    acao.className = "text-end";
    const botao = criarElemento(
      "button",
      null,
      "btn btn-sm btn-outline-secondary",
    );
    botao.type = "button";
    botao.appendChild(criarElemento("i", null, "bi bi-plus-circle me-1"));
    botao.appendChild(document.createTextNode("Nova obra"));
    botao.addEventListener("click", () => abrirObraParaCliente(cliente.id));
    acao.appendChild(botao);
    linha.appendChild(acao);

    corpo.appendChild(linha);
  });
}

// Vai para "Cadastrar Obra" com o cliente já escolhido
function abrirObraParaCliente(idCliente) {
  trocarSubAba("obra");
  document.getElementById("cad-cliente").value = idCliente;
  document.getElementById("obra-nome").focus(); // cursor no 1º campo
}

// ---------- Criar Cliente (formulário) ----------

// id do último cliente criado (para o botão "Cadastrar obra para ele")
let ultimoClienteCriado = null;

function mostrarMensagemCliente(texto, tipo) {
  const caixa = document.getElementById("cliente-msg");
  caixa.className = `alert alert-${tipo} mt-3`;
  caixa.textContent = texto;
}

async function criarCliente(evento) {
  evento.preventDefault(); // não recarrega a página

  const nome = document.getElementById("cli-nome").value.trim();
  const email = document.getElementById("cli-email").value.trim();
  const telefone = document.getElementById("cli-telefone").value.trim();
  const senha = document.getElementById("cli-senha").value;

  // A Edge Function exige 8+ caracteres: validamos aqui também
  if (!nome || !email || senha.length < 8) {
    mostrarMensagemCliente(
      "Informe nome, e-mail e uma senha provisória (mínimo 8 caracteres).",
      "warning",
    );
    return;
  }

  const botao = document.getElementById("btn-criar-cliente");
  botao.disabled = true; // evita clique duplo
  document.getElementById("btn-obra-novo-cliente").classList.add("d-none");

  // Chama a Edge Function. O supabase-js envia o token do engenheiro sozinho.
  const { data, error } = await clienteSupabase.functions.invoke(
    "criar-cliente",
    { body: { nome, email, telefone, senha } },
  );

  botao.disabled = false;

  if (error) {
    // A função devolve { erro: "..." }: tentamos ler essa mensagem
    let mensagem = "Não foi possível criar o cliente.";
    try {
      const corpo = await error.context.json();
      if (corpo && corpo.erro) mensagem = corpo.erro;
    } catch (e) {
      console.error(error);
    }
    mostrarMensagemCliente(mensagem, "danger");
    return;
  }

  mostrarMensagemCliente(
    `Cliente "${data.nome}" criado. Login: ${data.email} (senha provisória informada).`,
    "success",
  );
  document.getElementById("form-cliente").reset();

  ultimoClienteCriado = data.id;
  document.getElementById("btn-obra-novo-cliente").classList.remove("d-none");

  await carregarClientes(); // o novo cliente já aparece nas listas
}

// Apaga da tela os dados de clientes (ao sair do sistema)
function limparClientes() {
  clientesCache = [];
  ultimoClienteCriado = null;
  document.getElementById("tabela-clientes").innerHTML = "";
  document.getElementById("datalist-clientes").innerHTML = "";
  document.getElementById("total-clientes").textContent = "0";
  document.getElementById("busca-cliente").value = "";
}

// Liga os eventos quando a página termina de carregar
document.addEventListener("DOMContentLoaded", () => {
  document
    .getElementById("form-cliente")
    .addEventListener("submit", criarCliente);
  // "input" = dispara a cada letra digitada
  document
    .getElementById("busca-cliente")
    .addEventListener("input", renderizarListaClientes);
  document
    .getElementById("btn-obra-novo-cliente")
    .addEventListener("click", () => abrirObraParaCliente(ultimoClienteCriado));
});
