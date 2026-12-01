// ===============================================================
// obras.js: cadastro de obras pelo engenheiro (Supabase)
// Depende de: supabase-client.js. O RLS do banco garante que só
// o engenheiro consegue gravar; aqui é só a interface.
// ===============================================================

// Mostra mensagem no card. tipo: | "sucess" | "warning"
function mostrarMensagemObra(texto, tipo) {
  const caixa = document.getElementById("obra-msg");
  caixa.className = `alert alert-${tipo} mt-3`; // cor (Bootstrap)
  caixa.textContent = texto; // textContent envia o injetar HTML
}

// Preenche a lista de clientes (vem da tabela "perfis")
async function carregarClientes() {
  const select = document.getElementById("cad-cliente");

  const { data, error } = await clienteSupabase
    .from("perfis") // tabela
    .select("id, nome") // colunas
    .eq("papel", "cliente") // só quem é cliente
    .order("nome"); // ordem alfabética

  select.innerHTML = ""; // limpa as opções antigas

  const primeira = document.createElement("option");
  primeira.value = "";
  primeira.textContent = error
    ? "Erro ao carregar clientes"
    : "Seleciona o cliente";
  select.appendChild(primeira);

  if (error) return; /// para aqui se deu erro

  data.forEach((cliente) => {
    const opcao = document.createElement("option");
    opcao.value = cliente.id; // o que vai para o banco
    opcao.textContent = cliente.nome || cliente.id; // o que aparece
    select.appendChild(opcao);
  });
}

// Preenche o select "Obra / Contratante" do Diário com as obras de banco.
// O engenheiro enxerga TODAS (a RLS permite); o cliente não chega aqui.
async function carregarObrasDoDiario() {
  const select = document.getElementById("obra-selecionada");
  if (!select) return; // proteção: se o select não existir, não faz nada

  // Pede ao banco: id, codigo e nome, ordenado pelo código
  const { data, error } = await clienteSupabase
    .from("obras")
    .select("id, codigo, nome")
    .order("codigo", { ascending: true });
  select.innerHTML = ""; // limpa as opções antigas (só apagando: seguro)

  // Se deu erro ou não há obras, mostra uma opção travada
  if (error || !data || data.length === 0) {
    const vazia = document.createElement("option");
    vazia.textContent = "Nenhuma obra cadastrada";
    vazia.value = "";
    vazia.disabled = true;
    select.appendChild(vazia);
    return;
  }

  // Uma <option> por obra: o Value é o uuid, o Texto é "código - nome"
  data.forEach((obra) => {
    const opcao = document.createElement("option");
    opcao.value = obra.id;
    opcao.textContent = `${obra.codigo} - ${obra.nome}`; // textContent = seguro
    select.appendChild(opcao);
  });
}

// Apaga do HTML os dados do engenheiro (clientes e obras).
// Roda quando ninguém está logado: assim, um cliente que entrar depois
// no mesmo navegador não encontra nomes de outros clientes na página.
function limparPainelEngenheiro() {
  // Lista de clientes: volta ao texto inicial
  const clientes = document.getElementById("cad-cliente");
  clientes.innerHTML = ""; // só apagando: seguro
  const aviso = document.createElement("option");
  aviso.value = "";
  aviso.textContent = "Faça login como engenheiro";
  clientes.appendChild(aviso);

  // Lista de obras do diário: fica vazia
  document.getElementById("obra-selecionada").innerHTML = "";
}

// Chamada quando o formulário é enviado
async function cadastrarObra(evento) {
  evento.preventDefault(); // impede a página de recarregar

  const nome = document.getElementById("obra-nome").value.trim();
  const localObra = document.getElementById("obra-local").value.trim();
  const regime = document.getElementById("obra-regime").value;
  const clienteId = document.getElementById("cad-cliente").value;

  if (!nome || !clienteId) {
    mostrarMensagemObra(
      "Informe o nome da obra e escolha o cliente.",
      "warning",
    );
    return; // para aqui
  }

  const botao = document.getElementById("btn-cadastrar-obra");
  botao.disabled = true; // evita clique duplo

  const { data, error } = await clienteSupabase
    .from("obras")
    .insert({
      nome: nome,
      local: localObra,
      regime: regime,
      cliente_id: clienteId,
    })
    .select("codigo, nome") // devolve o código gerado pelo banco
    .single();

  botao.disabled = false;

  if (error) {
    console.error(error); // detalhes só no Console
    mostrarMensagemObra("Não foi possível cadastrar a obra.", "danger");
    return;
  }

  mostrarMensagemObra(
    `Obra cadastrada: ${data.codigo} (${data.nome}).`,
    "success",
  );
  document.getElementById("form-obra").reset(); // limpa o formulário
  carregarObrasDoDiario(); // atualiza o select do diário com a obra nova
}

// Liga o formulário quando a página termina de carregar
document.addEventListener("DOMContentLoaded", () => {
  document
    .getElementById("form-obra")
    .addEventListener("submit", cadastrarObra);
});
