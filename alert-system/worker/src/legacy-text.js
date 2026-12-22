// The first version of the phone app shows only the message, so for those phones a test has
// to say it's a test in words.
const TEXT = {
  en: { call: "Please come.", test: "Nobody needs help.", label: "THIS IS ONLY A TEST." },
  ar: { call: "مطلوب حضورك.", test: "لا أحد يحتاج المساعدة.", label: "هذا اختبار فقط." },
};

export function legacyText(kind, message, lang) {
  const text = TEXT[lang] || TEXT.en;
  return kind === "test" ? `${text.label} ${message || text.test}` : message || text.call;
}
