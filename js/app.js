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
const ABAS = ["institucional", "engenheiro", "orcamento", "cliente", "login"];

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

// ---------- Diário de campo (RF03) e Portal do Cliente (RF06) ----------

const CHAVE_RELATORIOS = "aps.relatorios";

// Relatórios de exemplo (FICTÍCIOS), usados na primeira vez que o sistema abre
const RELATORIOS_EXEMPLO = [
  {
    obra: "a",
    data: "14/10/2026",
    texto:
      "Vistoria inicial concluída. Registro fotográfico do canteiro anexado e medições dos cômodos validadas com o contratante.",
    foto: "Foto 01: Esquadrias e prumo de parede conferidos",
  },
  {
    obra: "a",
    data: "10/10/2026",
    texto:
      "Abertura formal do projeto e assinatura da ordem de serviço com regime de reembolso de materiais.",
    foto: "Doc: Contrato assinado pelas partes",
  },
  {
    obra: "b",
    data: "20/09/2026",
    texto:
      "Visita técnica aos banheiros. Levantamento de áreas e diagnóstico de umidade nas paredes.",
    foto: "Foto 01: Estado atual do banheiro social",
  },
];

// Carrega do navegador. Se for a 1ª vez, usa uma CÓPIA dos exemplos.
let relatorios = carregarJSON(CHAVE_RELATORIOS, [...RELATORIOS_EXEMPLO]);

// Cria as <option> dos dois selects a partir de OBRAS (config.js)
function preencherSelectsDeObra() {
  ["obra-cliente"].forEach((id) => {
    const select = document.getElementById(id);
    select.innerHTML = ""; // só apagando: seguro
    Object.keys(OBRAS).forEach((chave) => {
      const opcao = criarElemento("option", OBRAS[chave].nome);
      opcao.value = chave; // o "value" é a chave: "a" ou "b"
      select.appendChild(opcao);
    });
  });
}

// Desenha a linha do tempo SÓ da obra escolhida no portal (RNF02)
function renderizarTimeline() {
  const chaveObra = document.getElementById("obra-cliente").value;
  const obra = OBRAS[chaveObra];
  if (!obra) return; // proteção: se nenhuma obra estiver selecionada, não faz nada

  // Os cartões de status e regime vêm da obra escolhida
  document.getElementById("cli-status").textContent = obra.status;
  document.getElementById("cli-regime").textContent = obra.regime;

  const container = document.getElementById("timeline-container");
  container.innerHTML = ""; // só apagando: seguro

  // filter = "fique só com os relatórios desta obra"
  // (relatórios antigos, sem o campo obra, contam como "a")
  const doCliente = relatorios.filter((r) => (r.obra || "a") === chaveObra);

  if (doCliente.length === 0) {
    container.appendChild(
      criarElemento(
        "p",
        "Nenhuma vistoria registrada ainda.",
        "text-muted mb-0",
      ),
    );
    return;
  }

  doCliente.forEach((item) => {
    const bloco = criarElemento("div", null, "timeline-item");
    bloco.appendChild(
      criarElemento("div", item.data, "fw-bold text-gold small"),
    );
    bloco.appendChild(criarElemento("p", item.texto, "mb-1 text-dark"));

    const selo = criarElemento("span", null, "badge bg-light text-navy border");
    selo.appendChild(criarElemento("i", null, "bi bi-paperclip me-1"));
    selo.appendChild(document.createTextNode(item.foto));
    bloco.appendChild(selo);

    container.appendChild(bloco);
  });
}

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

// Volta aos dados de exemplo (use antes de apresentar)
function restaurarExemplos() {
  relatorios = [...RELATORIOS_EXEMPLO];
  salvarJSON(CHAVE_RELATORIOS, relatorios);
  renderizarTimeline();
  mostrarAviso(
    "aviso-diario",
    "Exemplos restaurados. Confira no Portal do Cliente.",
    "success",
  );
}

// Monta o link do WhatsApp usando os valores do config.js
function configurarWhatsapp() {
  const link = document.getElementById("link-whatsapp");
  const mensagem = encodeURIComponent(CONFIG.whatsappMensagem);
  link.href = `https://wa.me/${CONFIG.whatsappNumero}?text=${mensagem}`;
}

// Ordem importa: primeiro cria as opções, depois desenha a linha do tempo
function iniciarPortal() {
  preencherSelectsDeObra();
  document
    .getElementById("obra-cliente")
    .addEventListener("change", renderizarTimeline);
  renderizarTimeline();
}
document.addEventListener("DOMContentLoaded", iniciarPortal);
document.addEventListener("DOMContentLoaded", configurarWhatsapp);
