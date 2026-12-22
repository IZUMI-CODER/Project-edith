// The first version of the phone app shows the message on one red screen whatever the
// level, so for those phones the words have to say how serious it is.
const TEXT = {
  en: {
    call: ["NOT AN EMERGENCY.", "Please come."],
    emergency: ["EMERGENCY.", "Help is needed now."],
    test: ["THIS IS ONLY A TEST.", "Nobody needs help."],
  },
  ar: {
    call: ["ليست حالة طارئة.", "تعال من فضلك."],
    emergency: ["حالة طارئة.", "نحتاج المساعدة الآن."],
    test: ["هذا اختبار فقط.", "لا أحد يحتاج المساعدة."],
  },
};

export function legacyText(kind, message, lang) {
  const [label, plain] = (TEXT[lang] || TEXT.en)[kind];
  return `${label} ${message || plain}`;
}
