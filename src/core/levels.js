// dificuldades dos bots, da mais fácil para a mais difícil
export const LEVELS = [
  ['muitofacil', 'Muito fácil', 'Joga quase à sorte e erra muito.'],
  ['facil', 'Fácil', 'Só vê o que está à frente e distrai-se.'],
  ['normal', 'Normal', 'Joga bem, mas às vezes falha.'],
  ['dificil', 'Difícil', 'Pensa várias jogadas à frente.'],
  ['mestre', 'Mestre', 'Quase não comete erros.'],
];
export const isLevel = (id) => LEVELS.some((l) => l[0] === id);
export const levelName = (id) => (LEVELS.find((l) => l[0] === id) || LEVELS[2])[1];
