// Mostra uma mensagem dentro da página (no lugar do alert(), que trava a tela).
// tipo: "warning" (amarelo), "success" (verde), "danger" (vermelho)
function mostrarAviso(idElemento, mensagem, tipo) {
  const caixa = document.getElementById(idElemento);
  caixa.className = `alert alert-${tipo} py-2 small mt-3`;
  caixa.textContent = mensagem;
  // Mensagem de sucesso some sozinha depois de 4 segundos
  if (tipo === "success") {
    setTimeout(() => caixa.classList.add("d-none"), 4000);
  }
}

// Lê um dado salvo no navegador (localStorage).
// Se não existir, ou se o navegador bloquear, devolve o valor "padrao".
function carregarJSON(chave, padrao) {
  try {
    const texto = localStorage.getItem(chave);
    return texto ? JSON.parse(texto) : padrao;
  } catch (erro) {
    return padrao;
  }
}

// Salva qualquer lista/objeto no navegador, convertido para texto JSON.
function salvarJSON(chave, valor) {
  try {
    localStorage.setItem(chave, JSON.stringify(valor));
  } catch (erro) {
    // sem armazenamento: o sistema continua funcionando, só não guarda
  }
}

// Cria um elemento HTML de forma SEGURA.
// textContent trata o texto como TEXTO, nunca como código (evita XSS).
function criarElemento(tag, texto, classes) {
  const elemento = document.createElement(tag);
  if (texto !== undefined && texto !== null) elemento.textContent = texto;
  if (classes) elemento.className = classes;
  return elemento;
}

// Lista de TODAS as abas do sistema (os nomes batem com os ids do HTML)
const ABAS = ["institucional", "engenheiro", "cliente", "login"];

function trocarAba(abaId) {
  // trava: só abre a aba se o papel atual pode vê-la
  if (!podeAcessarAba(abaId)) {
    abaId = "login"; // manda para a tela Entrar
    mostrarMensagemLogin(
      "Entre com uma conta autorizada para acessar esta área.",
      "warning",
    );
  }
  // percorre a lista: para cada aba, decide se mostra ou esconde
  ABAS.forEach((id) => {
    // toggle("d-none", true) -> esconde | toggle("d-none", false) -> mostra
    document
      .getElementById(`aba-${id}`)
      .classList.toggle("d-none", id !== abaId);
    // toggle("active", true)  -> botão marcado | false -> botão normal
    document
      .getElementById(`btn-tab-${id}`)
      .classList.toggle("active", id === abaId);
  });
}

// Sub-abas do Painel do Engenheiro (os nomes batem com os ids do HTML):
// botão = btn-sub-NOME, bloco = sub-NOME)
const SUBABAS = [
  "clientes",
  "criar-cliente",
  "obra",
  "calculadora",
  "diario",
  "orcamento",
];

function trocarSubAba(id) {
  SUBABAS.forEach((nome) => {
    // mostra só o bloco escolhido, esconde os outros
    document
      .getElementById(`sub-${nome}`)
      .classList.toggle("d-none", nome !== id);

    // marca o botão escolhido
    document
      .getElementById(`btn-sub-${nome}`)
      .classList.toggle("active", nome === id);
  });
}
// Calculadora Técnica de Insumos com Margem de Perda (RF04)
function calcularQuantitativos() {
  const comp = parseFloat(document.getElementById("comprimento").value);
  const larg = parseFloat(document.getElementById("largura").value);

  // Validação: se algo estiver errado, avisa, esconde resultado antigo e PARA
  if (isNaN(comp) || isNaN(larg) || comp <= 0 || larg <= 0) {
    mostrarAviso(
      "aviso-calc",
      "Informe comprimento e largura maiores que zero.",
      "warning",
    );
    document.getElementById("resultado-calculo").classList.add("d-none");
    return;
  }
  document.getElementById("aviso-calc").classList.add("d-none");

  // 1. Área Líquida (m²)
  const areaLiquida = comp * larg;

  // 2. Área com a margem de perda: 1 (=100%) + 0,10 (=10%) = 1,10
  const areaComPerda = areaLiquida * (1 + CONFIG.perdaTecnica);

  // 3. Consumo estimado de insumos (valores vêm do config.js)
  const argamassaKg = areaComPerda * CONFIG.consumoArgamassaKgM2;
  const rejunteKg = areaComPerda * CONFIG.consumoRejunteKgM2;

  // 4. Mostra os resultados na tela (toFixed = quantidade de casas decimais)
  document.getElementById("res-area").textContent = areaLiquida.toFixed(2);
  document.getElementById("res-piso").textContent = areaComPerda.toFixed(2);
  document.getElementById("res-argamassa").textContent = argamassaKg.toFixed(1);
  document.getElementById("res-rejunte").textContent = rejunteKg.toFixed(1);
  // Torna a caixa de resultados visível
  document.getElementById("resultado-calculo").classList.remove("d-none");
}

// ---------- Diário de campo (RF03) ----------

// Trava contra clique duplo: enquanto está gravando, ignora novos cliques
let publicando = false;

// Engenheiro publica uma nova vistoria NO BANCO (tabela "diario")
async function adicionarRelatorio() {
  if (publicando) return; // já tem uma gravação em andamento

  const selectObra = document.getElementById("obra-selecionada");
  const obraId = selectObra.value; // agora é o uuid da obra
  const texto = document.getElementById("relatorio-texto").value.trim();
  const foto = document.getElementById("foto-url").value.trim();

  // Validação 1: precisa existir uma obra escolhida
  if (obraId === "") {
    mostrarAviso(
      "aviso-diario",
      "Escolha uma obra antes de publicar.",
      "warning",
    );
    return;
  }

  // Validação 2: precisa ter texto
  if (texto === "") {
    mostrarAviso(
      "aviso-diario",
      "Digite as anotações técnicas da visita antes de publicar.",
      "warning",
    );
    return;
  }

  publicando = true;

  // Insere uma linha em "diario". id e criado_em o banco preenche sozinho.
  const { error } = await clienteSupabase.from("diario").insert({
    obra_id: obraId,
    // data de HOJE no fuso do navegador, no formato AAAA-MM-DD
    data: new Date().toLocaleDateString("sv-SE"),
    texto: texto,
    foto_url: foto !== "" ? foto : null, // legenda é opcional (null = vazio)
  });

  publicando = false;

  if (error) {
    console.error(error); // detalhes só no Console
    mostrarAviso(
      "aviso-diario",
      "Não foi possível publicar a vistoria.",
      "danger",
    );
    return;
  }

  // Nome da obra para a mensagem: pega o texto da <option> escolhida
  const nomeObra = selectObra.options[selectObra.selectedIndex].textContent;

  document.getElementById("relatorio-texto").value = "";
  document.getElementById("foto-url").value = "";
  mostrarAviso(
    "aviso-diario",
    `Vistoria publicada em "${nomeObra}".`,
    "success",
  );
}

// ---------- Portal do Cliente (RF06): lê do BANCO ----------
// A RLS do banco decide o que cada pessoa enxerga:
//   cliente    -> só as obras (e o diário) dele
//   engenheiro -> todas

// Obras que o banco liberou para quem está logado
let obrasPortal = [];

// "2026-11-16" -> "16/11/2026" (sem usar Date, para não errar o dia por fuso)
function formatarData(iso) {
  const [ano, mes, dia] = iso.split("-");
  return `${dia}/${mes}/${ano}`;
}

// Troca o conteúdo da linha do tempo por uma frase simples
function mostrarTextoNaTimeline(texto) {
  const container = document.getElementById("timeline-container");
  container.innerHTML = ""; // só apagando: seguro
  container.appendChild(criarElemento("p", texto, "text-muted mb-0"));
}

// Apaga tudo do portal (usado quando ninguém está logado)
function limparPortal() {
  obrasPortal = [];
  document.getElementById("obra-cliente").innerHTML = "";
  document.getElementById("bloco-obra-cliente").classList.add("d-none");
  document.getElementById("cli-status").textContent = "—";
  document.getElementById("cli-regime").textContent = "—";
  document.getElementById("timeline-container").innerHTML = "";
}

// Busca no banco as obras da pessoa logada e monta o portal
async function carregarPortal() {
  const select = document.getElementById("obra-cliente");
  const bloco = document.getElementById("bloco-obra-cliente");

  const { data, error } = await clienteSupabase
    .from("obras")
    .select("id, codigo, nome, status, regime")
    .order("codigo", { ascending: true });

  if (error) console.error(error); // detalhes só no Console
  obrasPortal = error || !data ? [] : data;

  select.innerHTML = ""; // limpa as opções antigas

  // Sem obras: avisa e para
  if (obrasPortal.length === 0) {
    bloco.classList.add("d-none");
    document.getElementById("cli-status").textContent = "—";
    document.getElementById("cli-regime").textContent = "—";
    mostrarTextoNaTimeline(
      error
        ? "Não foi possível carregar suas obras."
        : "Nenhuma obra vinculada à sua conta ainda.",
    );
    return;
  }

  // Uma <option> por obra: o value é o uuid, o texto é "código - nome"
  obrasPortal.forEach((obra) => {
    const opcao = document.createElement("option");
    opcao.value = obra.id;
    opcao.textContent = `${obra.codigo} - ${obra.nome}`;
    select.appendChild(opcao);
  });

  // O seletor só aparece se houver MAIS de uma obra
  bloco.classList.toggle("d-none", obrasPortal.length < 2);

  await renderizarTimeline(); // desenha a obra que está selecionada
}

// Desenha status, regime e a linha do tempo da obra escolhida
async function renderizarTimeline() {
  const idObra = document.getElementById("obra-cliente").value;
  const obra = obrasPortal.find((o) => o.id === idObra);
  if (!obra) return; // proteção: nenhuma obra selecionada

  // Os cartões de status e regime vêm da linha da obra no banco
  document.getElementById("cli-status").textContent = obra.status;
  document.getElementById("cli-regime").textContent = obra.regime || "—";

  mostrarTextoNaTimeline("Carregando vistorias...");

  // Diário desta obra, do mais novo para o mais antigo
  const { data, error } = await clienteSupabase
    .from("diario")
    .select("data, texto, foto_url")
    .eq("obra_id", idObra)
    .order("data", { ascending: false })
    .order("criado_em", { ascending: false });

  // Se a pessoa trocou de obra enquanto carregava, descarta este resultado
  if (document.getElementById("obra-cliente").value !== idObra) return;

  if (error) {
    console.error(error);
    mostrarTextoNaTimeline("Não foi possível carregar as vistorias.");
    return;
  }

  if (data.length === 0) {
    mostrarTextoNaTimeline("Nenhuma vistoria registrada ainda.");
    return;
  }

  const container = document.getElementById("timeline-container");
  container.innerHTML = ""; // só apagando: seguro

  data.forEach((item) => {
    const bloco = criarElemento("div", null, "timeline-item");
    bloco.appendChild(
      criarElemento("div", formatarData(item.data), "fw-bold text-gold small"),
    );
    bloco.appendChild(criarElemento("p", item.texto, "mb-1 text-dark"));

    // A legenda é opcional: só cria o selo se existir
    if (item.foto_url) {
      const selo = criarElemento(
        "span",
        null,
        "badge bg-light text-navy border",
      );
      selo.appendChild(criarElemento("i", null, "bi bi-paperclip me-1"));
      selo.appendChild(document.createTextNode(item.foto_url));
      bloco.appendChild(selo);
    }

    container.appendChild(bloco);
  });
}

// Monta o link do WhatsApp usando os valores do config.js
function configurarWhatsapp() {
  const link = document.getElementById("link-whatsapp");
  const mensagem = encodeURIComponent(CONFIG.whatsappMensagem);
  link.href = `https://wa.me/${CONFIG.whatsappNumero}?text=${mensagem}`;
}

// Quando a pessoa troca a obra no seletor, redesenha a linha do tempo
document.addEventListener("DOMContentLoaded", () => {
  document
    .getElementById("obra-cliente")
    .addEventListener("change", renderizarTimeline);
});
document.addEventListener("DOMContentLoaded", configurarWhatsapp);
