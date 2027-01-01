// Cadastro das praias. TUDO AQUI E PROVISORIO ate a validacao local.
// face:   direcao (graus) para onde a praia olha, calculada pela linha de costa do OpenStreetMap.
// swell:  direcoes de ondulacao citadas pelos guias (vazio = sem dado).
// fator:  ajuste do tamanho na praia (1 = sem ajuste), definido pelos relatos mais confiaveis.
//         Ao definir um fator assim, acrescente calibrado: true (votos pesam menos).
// mar:    ponto usado na previsao. destino: para onde o Waze/Maps leva.
export const PRAIAS = [
  { id: 'joaquina', onde: ['No canto esquerdo, junto ao costão (Pedra do Careca), com esquerdas em direção ao meio da praia'], nome: 'Joaquina', regiao: 'Leste', face: 128, swell: ['L', 'SE', 'S'], fator: 1, mar: [-27.6343, -48.4544], destino: [-27.6343, -48.4544] },
  { id: 'mole', onde: ['No canto sul (Gravatá), com direitas', 'No costão norte, com esquerdas', 'No meio da praia, com ondas para os dois lados'], nome: 'Praia Mole', regiao: 'Leste', face: 120, swell: ['L', 'SE', 'S'], fator: 1, mar: [-27.6035, -48.4330], destino: [-27.6046, -48.4360] },
  { id: 'campeche', onde: ['No Pico, no fim da Av. Pequeno Príncipe, com direitas longas', 'No Riozinho (indicado para surfistas experientes)'], nome: 'Campeche', regiao: 'Sul', face: 101, swell: ['L', 'S'], fator: 1, mar: [-27.6859, -48.4805], destino: [-27.6882, -48.4825] },
  { id: 'lomba', onde: ['Em frente ao Tanoa', 'Em frente ao posto de guarda-vidas, na entrada principal'], nome: 'Lomba do Sabão', regiao: 'Sul', face: 139, swell: ['L'], fator: 1, mar: [-27.6978, -48.4885], destino: [-27.6975, -48.4906] },
  { id: 'mocambique', nome: 'Moçambique', regiao: 'Leste', face: 116, swell: ['S', 'L'], fator: 1, mar: [-27.5241, -48.4172], destino: [-27.5241, -48.4172] },
  { id: 'barra', onde: ['No canto direito, junto aos molhes (ideal para iniciantes)', 'No meio da praia, em frente ao restaurante Vereda Tropical', 'Em frente ao posto de guarda-vidas'], nome: 'Barra da Lagoa', regiao: 'Leste', face: 45, swell: [], fator: 1, mar: [-27.5713, -48.4270], destino: [-27.5722, -48.4281] },
  { id: 'santinho', nome: 'Santinho', regiao: 'Norte', face: 109, swell: ['L', 'SE', 'S'], fator: 1, mar: [-27.4584, -48.3750], destino: [-27.4609, -48.3780] },
  { id: 'brava', nome: 'Praia Brava', regiao: 'Norte', face: 79, swell: ['L'], fator: 1, mar: [-27.3993, -48.4137], destino: [-27.3978, -48.4151] },
  { id: 'ingleses', onde: ['Nas Gaivotas, em frente ao deck de entrada da praia, na altura do Mini Mercado Beto', 'Em frente ao posto de guarda-vidas'], nome: 'Ingleses', regiao: 'Norte', face: 56, swell: [], fator: 1, mar: [-27.4294, -48.3965], destino: [-27.4304, -48.3987] },
  { id: 'matadeiro', onde: ['A esquerda é a onda mais conhecida', 'No canto direito, que costuma ter menos gente'], nome: 'Matadeiro', regiao: 'Sul', face: 48, swell: ['L'], fator: 1, mar: [-27.7544, -48.4990], destino: [-27.7515, -48.5100], acesso: 'O carro fica na Armação; o resto é a pé.' },
  { id: 'armacao', onde: ['No Canto da Armação (indicado para iniciantes)'], nome: 'Armação', regiao: 'Sul', face: 91, swell: ['S', 'SE'], fator: 1, mar: [-27.7360, -48.5079], destino: [-27.7511, -48.5102] },
  { id: 'morro', onde: ['Em frente à trilha de entrada da praia, ao lado do condomínio Porto das Marés', 'No costão direito, em frente aos restaurantes'], nome: 'Morro das Pedras', regiao: 'Sul', face: 117, swell: ['S'], fator: 0.97, calibrado: true, mar: [-27.7107, -48.5002], destino: [-27.7107, -48.5002] },
  { id: 'lagoinha', nome: 'Lagoinha do Leste', regiao: 'Sul', face: 110, swell: ['S', 'L'], fator: 1, mar: [-27.7740, -48.4869], destino: [-27.7801, -48.5074], acesso: 'Só por trilha ou barco. O mapa leva até o Pântano do Sul.' },
  { id: 'acores', onde: ['Em frente ao posto de guarda-vidas e ao estacionamento de frente para a praia'], nome: 'Açores', regiao: 'Sul', face: 144, swell: ['S', 'SE'], fator: 1, mar: [-27.7845, -48.5245], destino: [-27.7857, -48.5262] },
];
