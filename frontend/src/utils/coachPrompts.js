const LANGUAGES = {1:"English",2:"French",3:"Arabic",4:"Spanish",5:"German"};
export function coachLanguage(value) {
  if (typeof value === "string") {
    const byName = Object.values(LANGUAGES).find(x => x.toLowerCase() === value.trim().toLowerCase());
    if (byName) return byName;
  }
  return LANGUAGES[value] || null;
}
export function coachPrompts(language) {
  const target = language || "my target language";
  return [
    {label:"Practice a conversation", mode:"conversation", prompt:`Start a short conversation with me in ${target}. Play the other speaker, ask me one question, and wait for my answer.`},
    {label:"Explain grammar", mode:"help", prompt:`Explain a useful ${target} grammar rule at my level and give two examples in ${target}.`},
    {label:"Give useful phrases", mode:"help", prompt:`Teach me three useful phrases in ${target} with their meanings.`},
  ];
}
