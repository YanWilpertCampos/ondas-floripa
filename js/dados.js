// Busca a previsao na Open-Meteo e guarda a ultima no celular.
import { PRAIAS } from './praias.js';

const DIAS = 7;
const CHAVE = 'previsao-v1';

async function buscar(base, extra) {
  const q = new URLSearchParams({
    latitude: PRAIAS.map((p) => p.mar[0]).join(','),
    longitude: PRAIAS.map((p) => p.mar[1]).join(','),
    timezone: 'America/Sao_Paulo',
    forecast_days: DIAS,
    ...extra,
  });
  const r = await fetch(`${base}?${q}`);
  if (!r.ok) throw new Error(`Open-Meteo respondeu ${r.status}`);
  return r.json();
}

export async function carregarPrevisao() {
  try {
    const mar = 'https://marine-api.open-meteo.com/v1/marine';
    const [ondas, pico, tempo] = await Promise.all([
      buscar(mar, { hourly: 'wave_height,wave_period,wave_direction,swell_wave_height,swell_wave_period,swell_wave_direction' }),
      // periodo de pico so vem no modelo do ECMWF; se falhar, seguimos com o periodo medio
      buscar(mar, { hourly: 'wave_peak_period', models: 'ecmwf_wam' }).catch(() => null),
      buscar('https://api.open-meteo.com/v1/forecast', { hourly: 'wind_speed_10m,wind_direction_10m,wind_gusts_10m', daily: 'sunrise,sunset' }),
    ]);
    const praias = {};
    PRAIAS.forEach((p, i) => {
      const o = ondas[i].hourly;
      const v = tempo[i].hourly;
      const horaVento = new Map(v.time.map((t, j) => [t, j]));
      const horaPico = new Map((pico?.[i].hourly.time ?? []).map((t, j) => [t, pico[i].hourly.wave_peak_period[j]]));
      const horas = [];
      o.time.forEach((t, j) => {
        const k = horaVento.get(t);
        if (o.wave_height[j] == null || k === undefined || v.wind_speed_10m[k] == null) return;
        const usaSwell = o.swell_wave_direction[j] != null;
        horas.push({
          t,
          altura: o.wave_height[j],
          swell: o.swell_wave_height[j],
          swellDe: usaSwell ? o.swell_wave_direction[j] : o.wave_direction[j],
          periodo: horaPico.get(t) ?? o.wave_period[j],
          pico: horaPico.get(t) != null,
          vento: v.wind_speed_10m[k],
          rajada: v.wind_gusts_10m[k],
          ventoDe: v.wind_direction_10m[k],
        });
      });
      const d = tempo[i].daily;
      const sol = {};
      d.time.forEach((dia, j) => { sol[dia] = [d.sunrise[j].slice(11), d.sunset[j].slice(11)]; });
      praias[p.id] = { horas, sol };
    });
    const previsao = { atualizado: new Date().toISOString(), praias };
    try { localStorage.setItem(CHAVE, JSON.stringify(previsao)); } catch { /* sem espaco */ }
    return previsao;
  } catch (erro) {
    const salva = localStorage.getItem(CHAVE);
    if (salva) return { ...JSON.parse(salva), antiga: true };
    throw erro;
  }
}
