import type { DietPref, Food, FoodCategory } from '../types';

// Valores por 100 g da parte comestível, transcritos da Tabela Brasileira de
// Composição de Alimentos — TACO (NEPA/UNICAMP, 4ª ed., 2011).
// Confira sempre com a tabela oficial ou com o rótulo do produto; o usuário pode
// editar/criar alimentos personalizados a partir do rótulo.
export const TACO = 'TACO 4ª ed. (NEPA/UNICAMP)';

type Row = [id: string, name: string, cat: FoodCategory, kcal: number, p: number, c: number, g: number, tags: string[], cheap?: boolean, unit?: [string, number]];

const rows: Row[] = [
  // cereais e derivados
  ['arroz_branco', 'Arroz branco, cozido', 'cereal', 128, 2.5, 28.1, 0.2, [], true, ['colher de servir (45 g)', 45]],
  ['arroz_integral', 'Arroz integral, cozido', 'cereal', 124, 2.6, 25.8, 1.0, [], true, ['colher de servir (45 g)', 45]],
  ['aveia', 'Aveia em flocos', 'cereal', 394, 13.9, 66.6, 8.5, ['gluten'], true, ['colher de sopa (15 g)', 15]],
  ['cuscuz_milho', 'Cuscuz de milho, cozido', 'cereal', 113, 2.2, 25.3, 0.7, [], true, ['fatia média (100 g)', 100]],
  ['macarrao_cru', 'Macarrão de trigo (peso cru)', 'cereal', 371, 10.0, 77.9, 1.3, ['gluten'], true],
  ['farinha_mandioca', 'Farinha de mandioca, torrada', 'cereal', 365, 1.2, 89.2, 0.3, [], true, ['colher de sopa (16 g)', 16]],
  ['milho_verde', 'Milho verde em conserva, drenado', 'cereal', 98, 3.2, 17.1, 2.4, [], false],
  ['pao_frances', 'Pão francês', 'pao', 300, 8.0, 58.6, 3.1, ['gluten'], true, ['unidade (50 g)', 50]],
  ['pao_forma_integral', 'Pão de forma integral', 'pao', 253, 9.4, 49.9, 3.7, ['gluten'], false, ['fatia (25 g)', 25]],
  // leguminosas
  ['feijao_carioca', 'Feijão carioca, cozido', 'leguminosa', 76, 4.8, 13.6, 0.5, [], true, ['concha média (86 g)', 86]],
  ['feijao_preto', 'Feijão preto, cozido', 'leguminosa', 77, 4.5, 14.0, 0.5, [], true, ['concha média (86 g)', 86]],
  ['lentilha', 'Lentilha, cozida', 'leguminosa', 93, 6.3, 16.3, 0.5, [], true, ['concha média (86 g)', 86]],
  ['tofu', 'Tofu', 'leguminosa', 64, 6.6, 2.1, 4.0, [], false],
  // proteínas animais
  ['frango_peito', 'Peito de frango sem pele, grelhado', 'proteina', 159, 32.0, 0, 2.5, ['animal', 'carne'], true, ['filé médio (100 g)', 100]],
  ['ovo_cozido', 'Ovo de galinha inteiro, cozido', 'proteina', 146, 13.3, 0.6, 9.5, ['animal', 'ovo'], true, ['unidade (50 g)', 50]],
  ['patinho', 'Carne bovina, patinho, grelhado', 'proteina', 219, 35.9, 0, 7.3, ['animal', 'carne'], false, ['bife médio (100 g)', 100]],
  ['acem_moido', 'Carne bovina, acém moído, cozido', 'proteina', 212, 26.7, 0, 10.9, ['animal', 'carne'], true],
  ['figado', 'Fígado bovino, grelhado', 'proteina', 225, 29.9, 4.2, 9.0, ['animal', 'carne'], true, ['bife (100 g)', 100]],
  ['sardinha', 'Sardinha em conserva em óleo', 'proteina', 285, 15.9, 0, 24.0, ['animal', 'peixe'], true, ['lata drenada (84 g)', 84]],
  ['atum', 'Atum em conserva em óleo', 'proteina', 166, 26.2, 0, 6.0, ['animal', 'peixe'], false, ['lata drenada (120 g)', 120]],
  // laticínios
  ['leite_integral', 'Leite de vaca integral', 'laticinio', 61, 2.9, 4.3, 3.2, ['animal', 'lactose'], true, ['copo (200 ml)', 200]],
  ['leite_desnatado', 'Leite de vaca desnatado UHT', 'laticinio', 35, 3.4, 5.1, 0, ['animal', 'lactose'], true, ['copo (200 ml)', 200]],
  ['iogurte_natural', 'Iogurte natural', 'laticinio', 51, 4.1, 1.9, 3.0, ['animal', 'lactose'], false, ['pote (170 g)', 170]],
  ['queijo_minas', 'Queijo minas frescal', 'laticinio', 264, 17.4, 3.2, 20.2, ['animal', 'lactose'], false, ['fatia (30 g)', 30]],
  ['mucarela', 'Queijo muçarela', 'laticinio', 330, 22.6, 3.0, 25.2, ['animal', 'lactose'], false, ['fatia (15 g)', 15]],
  // frutas
  ['banana_prata', 'Banana prata', 'fruta', 98, 1.3, 26.0, 0.1, [], true, ['unidade (70 g)', 70]],
  ['maca_fuji', 'Maçã fuji, com casca', 'fruta', 56, 0.3, 15.2, 0, [], true, ['unidade (130 g)', 130]],
  ['mamao_papaia', 'Mamão papaia', 'fruta', 40, 0.5, 10.4, 0.1, [], true, ['fatia (150 g)', 150]],
  ['laranja_pera', 'Laranja pera', 'fruta', 37, 1.0, 8.9, 0.1, [], true, ['unidade (130 g)', 130]],
  ['abacate', 'Abacate', 'fruta', 96, 1.2, 6.0, 8.4, [], true, ['colher de sopa (45 g)', 45]],
  ['melancia', 'Melancia', 'fruta', 33, 0.9, 8.1, 0, [], true, ['fatia (200 g)', 200]],
  ['manga_tommy', 'Manga tommy atkins', 'fruta', 51, 0.9, 12.8, 0.2, [], true],
  // verduras e legumes
  ['alface', 'Alface crespa', 'verdura', 11, 1.3, 1.7, 0.2, [], true],
  ['tomate', 'Tomate com semente', 'verdura', 15, 1.1, 3.1, 0.2, [], true, ['unidade (100 g)', 100]],
  ['brocolis', 'Brócolis, cozido', 'verdura', 25, 2.1, 4.4, 0.5, [], false],
  ['cenoura', 'Cenoura crua', 'verdura', 34, 1.3, 7.7, 0.2, [], true],
  ['repolho', 'Repolho branco, cru', 'verdura', 17, 0.9, 3.9, 0.1, [], true],
  ['abobrinha', 'Abobrinha italiana, cozida', 'verdura', 15, 1.1, 3.0, 0.2, [], true],
  // tubérculos
  ['batata_doce', 'Batata-doce, cozida', 'tuberculo', 77, 0.6, 18.4, 0.1, [], true],
  ['batata_inglesa', 'Batata inglesa, cozida', 'tuberculo', 52, 1.2, 11.9, 0, [], true],
  ['mandioca', 'Mandioca, cozida', 'tuberculo', 125, 0.6, 30.1, 0.3, [], true],
  // gorduras e oleaginosas
  ['azeite', 'Azeite de oliva extravirgem', 'gordura', 884, 0, 0, 100, [], false, ['colher de sopa (8 ml)', 8]],
  ['oleo_soja', 'Óleo de soja', 'gordura', 884, 0, 0, 100, [], true, ['colher de sopa (8 ml)', 8]],
  ['amendoim', 'Amendoim torrado salgado', 'gordura', 606, 22.5, 18.7, 54.0, [], true, ['punhado (30 g)', 30]],
  ['castanha_para', 'Castanha-do-pará crua', 'gordura', 643, 14.5, 15.1, 63.5, [], false, ['unidade (4 g)', 4]],
  // outros
  ['mel', 'Mel de abelha', 'outro', 309, 0, 84.0, 0, ['animal'], false, ['colher de sopa (20 g)', 20]],
];

export const BASE_FOODS: Food[] = rows.map(([id, name, category, kcal, protein, carbs, fat, tags, cheap, unit]) => ({
  id, name, category, kcal, protein, carbs, fat, tags, cheap: !!cheap, source: TACO,
  unit: unit ? { label: unit[0], grams: unit[1] } : undefined,
}));

export const CATEGORY_LABELS: Record<FoodCategory, string> = {
  cereal: 'Cereais', pao: 'Pães', leguminosa: 'Leguminosas', proteina: 'Proteínas', laticinio: 'Laticínios',
  fruta: 'Frutas', verdura: 'Verduras e legumes', tuberculo: 'Tubérculos', gordura: 'Gorduras e oleaginosas', outro: 'Outros',
};

export function isAllowed(food: Food, prefs: DietPref[], disliked: string[] = []) {
  if (disliked.includes(food.id)) return false;
  if (prefs.includes('vegano') && food.tags.includes('animal')) return false;
  if (prefs.includes('vegetariano') && (food.tags.includes('carne') || food.tags.includes('peixe'))) return false;
  if (prefs.includes('sem_lactose') && food.tags.includes('lactose')) return false;
  if (prefs.includes('sem_gluten') && food.tags.includes('gluten')) return false;
  return true;
}

/** Alimentos da mesma categoria com porção equivalente em calorias. */
export function substitutes(food: Food, grams: number, all: Food[], prefs: DietPref[], disliked: string[] = []) {
  const kcal = (food.kcal * grams) / 100;
  return all
    .filter((f) => f.id !== food.id && f.category === food.category && f.kcal > 0 && isAllowed(f, prefs, disliked))
    .map((f) => {
      const g = Math.round(((kcal / f.kcal) * 100) / 5) * 5;
      return { food: f, grams: g, protein: Math.round((f.protein * g) / 10) / 10 };
    })
    .sort((a, b) => Number(b.food.cheap) - Number(a.food.cheap));
}
