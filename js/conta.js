// Conversa com o Supabase: entrar, perfil e quedas.
import { SUPABASE_URL, SUPABASE_CHAVE, CONTATO } from './config.js';

export const ATIVA = Boolean(SUPABASE_URL && SUPABASE_CHAVE && CONTATO);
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
    .then(({ createClient }) => createClient(SUPABASE_URL, SUPABASE_CHAVE, { auth: { flowType: 'pkce' } }))
    .catch((erro) => { promessa = null; throw erro; });
  return promessa;
}

// o servidor recusou (tem codigo) ou faltou internet (sem codigo)
async function pedir(fazer) {
  const { data, error } = await fazer(await cliente());
  if (error) throw Object.assign(new Error(error.message), { codigo: error.code || '' });
  return data;
}

export async function usuario() {
  const { data, error } = await (await cliente()).auth.getSession();
  if (error?.name === 'AuthRetryableFetchError') throw new Error('sem conexao');
  return data.session?.user ?? null;
}

export const entrar = () => pedir((c) => c.auth.signInWithOAuth({
  provider: 'google',
  options: { redirectTo: location.origin + location.pathname, queryParams: { prompt: 'select_account' } },
}));

// volta do Google: o endereco traz ?code=... (ou ?error=...)
export const voltandoDoGoogle = () => /[?&](code|error)=/.test(location.search);

export async function sair() {
  await (await cliente()).auth.signOut({ scope: 'local' });
}

export const perfil = () => pedir((c) => c.from('perfis').select('nome, nivel').maybeSingle());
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
