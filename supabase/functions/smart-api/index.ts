// @ts-nocheck - arquivo roda no Deno(Supabase)
// === 
// criar-cliente: Edge Function (roda no SERVIDOR do Supabase)
//  Só o engenheiro logado pode usar. Cria login + perfis do cliente
// == 
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// Cabeçalhos CORS: permitem que o navegador chame esta função 
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": 
    "authorization, x-client-info, apikey, content-type", 
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

// Atalho para devolver ao JSON com o status HTTP certo
function resposta (corpo: unknown, status = 200) {
  return new Response(JSON.stringify(corpo), {
    status, 
    headers: {...cors, "Content-Type": "application/json"},
  });
}

Deno.serve(async(req) => {
  // O navegador faz uma "pergunta previa" (OPTIONS) antes do POST
  if (req.method === "OPTIONS") return new Response ("ok", { headers: cors });
  if (req.method !== "POST") { 
    return resposta({ erro: "Método não permitido."}, 405);
}

// Cliente ADMIN:. usa a chave secreta que o Supabase guarda no servidor
const admin = createClient(
  Deno.env.get("SUPABASE_URL")!, 
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, 
);

// ETAPA 1 - Quem está chamando?
const token = (req.headers.get("Authorization") ?? "" 

).replace("Bearer ", "");
const { data: quem, error: erroQuem } = await admin.auth.getUser(token);
if (erroQuem || !quem.user) {
  return resposta ({ erro: "Não autenticado. "}, 401);
}

// Confere na tabela perfis se é engenheiro
const { data: perfilQuem, error: erroPerfilQuem } = await admin
  .from("perfis")
  .select("papel")
  .eq("id", quem.user.id)
  .single();
console.log("DEBUG papel:", JSON.stringify(perfilQuem), "erro:", JSON.stringify(erroPerfilQuem));
if (erroPerfilQuem) console.error("Erro ao ler o perfil de quem chamou:", erroPerfilQuem.message);
if (!perfilQuem || perfilQuem.papel !== "engenheiro") {
  return resposta ({ erro: "Apenas o engenheiro pode criar clientes."}, 403);
}

// ETAPA 2 - Validar o que veio da tela
let corpo: Record<string, unknown>;
try {
  corpo = await req.json();
} catch { 
  return resposta ({ erro: "Corpo da requisição inválido."}, 400)
}
const nome = String (corpo.nome?? "").trim();
const email = String (corpo.email ?? "").trim().toLowerCase();
const senha = String (corpo.senha ?? "");
const telefone = String(corpo.telefone ?? "").trim() || null; // opcional

if (nome.length < 3) return resposta ({erro: "Informe o nome completo."}, 400);
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){
  return resposta ({erro: "E-mail inválido."}, 400)
}
if (senha.length < 8 ) {
  return resposta({erro: "A senha inicial precisa de 8+ caracteres."}, 400)
}

// ETAPA 3 - Criar o login
const { data: novo, error: erroLogin } = await admin.auth.admin.createUser({
  email, 
  password: senha, 
  email_confirm: true, // já nasce confirmado: o cliente entra direto
});
if (erroLogin || !novo.user) {
  const jaExiste = erroLogin?.code === "email_exists";
  return resposta(
    {erro: jaExiste ? "Este e-mail já tem conta." : "Não foi possível criar o login."}, jaExiste ? 409 : 400,
  );
}

// ETAPA 4 - criar o PERFIL (mesmo id do login)
const { error: erroPerfil } = await admin.from("perfis").insert({
  id: novo.user.id, 
  papel: "cliente", // SEMPRE cliente: a tela não escolhe o papel
  nome, 
  email, 
  telefone,
});
if (erroPerfil) {
  await admin.auth.admin.deleteUser (novo.user.id); // desfaz: sem conta orfã
  return resposta ({ erro: "Falha ao salvar o perfil do cliente."}, 500);
}
return resposta({ok: true, id: novo.user.id, nome, email,}, 201);
});