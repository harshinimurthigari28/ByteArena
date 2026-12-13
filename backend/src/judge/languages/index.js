import python from './python.js';
export const languages = { [python.id]: python };
export const publicLanguages = () =>
  Object.values(languages).map(({ id, label, monaco, starter }) => ({ id, label, monaco, starter }));
