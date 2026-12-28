// dificuldades dos bots, da mais fácil para a mais difícil
export const LEVELS = [
  ['muitofacil', 'Muito fácil'],
  ['facil', 'Fácil'],
  ['normal', 'Normal'],
  ['dificil', 'Difícil'],
  ['mestre', 'Mestre'],
];
export const isLevel = (id) => LEVELS.some((l) => l[0] === id);
export const levelName = (id) => (LEVELS.find((l) => l[0] === id) || LEVELS[2])[1];
