// ===
// obras.js: cadastro de obras pelo engenheiro (Supabase)
// Depende de: supabase-client.js e clientes.js (clientesCache)
// O RLS do banco garante que só o engenheiro consegue gravar
// ===

// Mostra mensagem no card. tipo: "sucess" | "warning" | "danger"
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
