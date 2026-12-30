const families = [
  ["C++", /[CG]\+\+/i], ["C#", /C#|C Sharp/i], ["C", /\b(?:GCC|C(?:99|11|17|23)?)\b/i],
  ["Python", /Python|PyPy/i], ["JavaScript", /JavaScript|Node\.?js/i], ["Java", /\bJava\b/i],
  ["Kotlin", /Kotlin/i], ["Rust", /Rust/i], ["Go", /\bGo(?:lang)?\b/i],
  ["Haskell", /Haskell|\bGHC\b/i], ["Pascal", /Pascal/i], ["Ruby", /Ruby/i],
  ["Swift", /Swift/i], ["PHP", /PHP/i], ["OCaml", /OCaml/i], ["Scala", /Scala/i],
  ["D", /\bD(?:MD)?\b/i], ["Perl", /Perl/i],
];

export function compilerLanguage(label) {
  return families.find(([, pattern]) => pattern.test(label))?.[0] ?? label.trim();
}

export const fallbackCompilers = [
  "C++", "GNU C++14", "GNU C++17", "GNU C++20", "GNU C++23", "Python", "PyPy",
  "Java", "Java 8", "Java 21", "JavaScript", "Node.js", "C",
  ...families.map(([name]) => name).filter(name => !["C++", "Python", "Java", "JavaScript", "C"].includes(name)),
].map(value => ({ value, label: value }));

export function matchCompiler(select, { programTypeId, language, compilerLabel }) {
  const options = [...select.options].filter(o => o.value && !o.matches(":disabled"));
  const exact = options.find(o => o.value === programTypeId);
  if (exact && compilerLanguage(exact.text) === language) return exact;
  // Never replace a specific compiler with another version when it isn't offered.
  if (!fallbackCompilers.some(c => c.value === programTypeId)) {
    return options.find(o => o.text.trim() === compilerLabel && compilerLanguage(o.text) === language);
  }
  const standard = programTypeId.match(/^GNU C\+\+(\d+)$/)?.[1];
  const matches = options.filter(option => {
    if (compilerLanguage(option.text) !== language) return false;
    if (standard) return option.text.match(/\b(?:G|C)\+\+\s*(\d+)/i)?.[1] === standard;
    if (programTypeId === "Java 8") return /\bJava\s+(?:1\.)?8\b/i.test(option.text);
    if (programTypeId === "Java 21") return /\bJava\s+21\b/i.test(option.text);
    if (programTypeId === "Node.js") return /Node\.?js/i.test(option.text);
    if (language === "Python") return !/(?:Python|PyPy)\s*2\b/i.test(option.text) &&
      /PyPy/i.test(option.text) === (programTypeId === "PyPy");
    return true;
  });
  if (matches.length === 1) return matches[0];
}
