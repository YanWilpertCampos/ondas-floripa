// Conversa com o Supabase: entrar, perfil e quedas.
import { SUPABASE_URL, SUPABASE_CHAVE, GOOGLE_CLIENTE, CONTATO } from './config.js';

export const ATIVA = Boolean(SUPABASE_URL && SUPABASE_CHAVE && GOOGLE_CLIENTE && CONTATO);
// copia oficial de @supabase/supabase-js 2.121.0 (dist/umd, licenca MIT), para nao depender de outro site
const BIBLIOTECA = new URL('./externo/supabase-2.121.0.js', import.meta.url).href;
const ASSINATURA = 'sha256-TsO36HseQcOxHmL/OloGa7jzXMGKnwbql+A+1YlSt4I=';
const FILA = 'quedas-fila';

// a copia e um script comum: cria window.supabase. Se o arquivo mudar, o navegador recusa.
const carregar = () => new Promise((certo, errado) => {
  const s = Object.assign(document.createElement('script'), { src: BIBLIOTECA, integrity: ASSINATURA });
  s.onload = () => certo(window.supabase);
  s.onerror = () => { s.remove(); errado(new Error('biblioteca nao carregou')); };
  document.head.append(s);
});

let promessa = null;
function cliente() {
  promessa ??= carregar()
    .then(({ createClient }) => createClient(SUPABASE_URL, SUPABASE_CHAVE, { auth: { flowType: 'pkce', detectSessionInUrl: false } }))
    .catch((erro) => { promessa = null; throw erro; });
  return promessa;
}

// o servidor recusou (tem codigo) ou faltou internet (sem codigo)
async function pedir(fazer) {
  const { data, error } = await fazer(await cliente());
  if (error) throw Object.assign(new Error(error.message), { codigo: error.code || '' });
  return data;
}

// ---------- entrar com Google ----------
// O Google devolve a pessoa direto para o app, com um comprovante (id_token) depois do #.
// Assim a tela do Google mostra o endereco do app, e nao o do Supabase.
// Travas: codigos sorteados a cada entrada, usados uma vez so, e endereco limpo antes de tudo.
const GOOGLE = 'https://accounts.google.com/o/oauth2/v2/auth';
const PEDIDO = 'entrada-google';
const VALIDADE = 30 * 60 * 1000;

const sortear = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, '0')).join('');
const resumir = async (texto) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto))), (b) => b.toString(16).padStart(2, '0')).join('');

export async function entrar() {
  const pedido = { state: sortear(), nonce: sortear(), t: Date.now() };
  const endereco = `${GOOGLE}?${new URLSearchParams({
    client_id: GOOGLE_CLIENTE,
    redirect_uri: new URL('./', location.href).href,
    response_type: 'id_token',
    scope: 'openid email profile',
    prompt: 'select_account',
    state: pedido.state,
    nonce: await resumir(pedido.nonce), // o Supabase confere com o original, que nao sai do celular ate a volta
  })}`;
  localStorage.setItem(PEDIDO, JSON.stringify(pedido));
  location.assign(endereco);
}

async function concluir(volta) {
  let pedido = null;
  try { pedido = JSON.parse(localStorage.getItem(PEDIDO)); } catch { /* pedido ilegivel: recusa abaixo */ }
  localStorage.removeItem(PEDIDO);
  // so vale a volta de uma entrada comecada neste celular, ha pouco tempo
  if (!pedido?.state || pedido.state !== volta.get('state') || Date.now() - pedido.t > VALIDADE) return 'Não deu para confirmar a entrada. Tente de novo.';
  if (!volta.get('id_token')) return 'A entrada com o Google não foi concluída.';
  try {
    await pedir((c) => c.auth.signInWithIdToken({ provider: 'google', token: volta.get('id_token'), nonce: pedido.nonce }));
    return '';
  } catch (erro) {
    console.error(erro);
    return 'Não deu para entrar agora. Confira a internet e tente de novo.';
  }
}

let chegada = Promise.resolve('');
if (ATIVA && /^#(.*&)?(id_token|error)=/.test(location.hash)) {
  const volta = new URLSearchParams(location.hash.slice(1));
  history.replaceState(null, '', `${location.pathname}#/ondas`);
  chegada = concluir(volta);
}

// aviso da ultima tentativa de entrar, mostrado uma vez so
export async function avisoEntrada() {
  const aviso = await chegada;
  chegada = Promise.resolve('');
  return aviso;
}

export async function usuario() {
  await chegada;
  const { data, error } = await (await cliente()).auth.getSession();
  if (error?.name === 'AuthRetryableFetchError') throw new Error('sem conexao');
  return data.session?.user ?? null;
}


export async function sair() {
  await (await cliente()).auth.signOut({ scope: 'local' });
}

export const perfil = () => pedir((c) => c.from('perfis').select('nome, nivel').maybeSingle());
// tudo o que guardamos da conta, para "Baixar meus dados"
export async function meusDados() {
  const pessoa = await usuario();
  const p = await pedir((c) => c.from('perfis').select('nome, nivel, maior_de_18, aceitou_politica_em, criado_em').maybeSingle());
  return { conta: { email: pessoa?.email, criada_em: pessoa?.created_at, dados_do_google: pessoa?.user_metadata }, perfil: p };
}
export const criarPerfil = (p) => pedir((c) => c.from('perfis').insert({ ...p, maior_de_18: true }));
export const mudarPerfil = (id, p) => pedir((c) => c.from('perfis').update(p).eq('id', id));

const lerFila = () => { try { return JSON.parse(localStorage.getItem(FILA)) ?? []; } catch { return []; } };
const gravarFila = (f) => localStorage.setItem(FILA, JSON.stringify(f));

async function enviar(queda) {
  if (!(await usuario())) throw new Error('sem sessao');
  try {
    await pedir((c) => c.from('quedas').insert(queda));
  } catch (erro) {
    if (erro.codigo !== '23505') throw erro; // 23505: ja tinha chegado antes
  }
}

// Devolve a queda; com pendente: true se ficou guardada no celular.
export async function guardarQueda(queda, dono) {
  const completa = { ...queda, id: crypto.randomUUID(), dono };
  try {
    await enviar(completa);
    return completa;
  } catch (erro) {
    if (erro.codigo) throw erro;
    gravarFila([...lerFila(), completa]);
    return { ...completa, pendente: true };
  }
}

export async function enviarPendentes(dono) {
  for (const queda of lerFila().filter((q) => q.dono === dono)) {
    try {
      await enviar(queda);
      gravarFila(lerFila().filter((q) => q.id !== queda.id));
    } catch { return; }
  }
}

export async function quedas(dono) {
  await enviarPendentes(dono);
  const todas = [];
  for (let de = 0; ; de += 1000) {
    const parte = await pedir((c) => c.from('quedas').select('id, praia, inicio, minutos, como, ondas, tamanho_visto, comentario, previsao')
      .order('inicio', { ascending: false }).order('id').range(de, de + 999));
    todas.push(...parte);
    if (parte.length < 1000) break;
  }
  const pendentes = lerFila().filter((q) => q.dono === dono).map((q) => ({ ...q, pendente: true }));
  return [...pendentes, ...todas].sort((a, b) => Date.parse(b.inicio) - Date.parse(a.inicio));
}

export async function apagarQueda(queda) {
  if (queda.pendente) return gravarFila(lerFila().filter((q) => q.id !== queda.id));
  await pedir((c) => c.from('quedas').delete().eq('id', queda.id));
}

export async function apagarConta(dono) {
  await pedir((c) => c.rpc('apagar_minha_conta'));
  gravarFila(lerFila().filter((q) => q.dono !== dono));
  await sair().catch(() => {});
}
