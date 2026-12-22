// Every word on screen, in English and Arabic. Written the way a person would say it.
// {name} is filled in; a list of forms is chosen by number (one, two, few, many, other).

const en = {
  // sending
  everyone: "Everyone", everyone_in: "everyone", nobody: "Nobody",
  come: "Come here", come_to: "Tell {name} to come",
  emergency: "Emergency", test: "Test", stop: "Stop",
  who: "Who?", what: "What do you need?",
  sure: "Send an emergency to {name}?", send_now: "Send it now", go_back: "Go back", cancel: "Cancel",
  lift: "Emergency. Lifts the cover, sends nothing yet.", press: "Send the emergency now",
  cover_closing: "Cover closes in {n}",
  message: "Message", message_hint: "Add a message", quick: "Quick messages", clear: "Clear",
  quick_defaults: ["Dinner’s ready", "Come downstairs", "Call me", "Come home"],
  record: "Record your voice", stop_recording: "Stop recording", recording: "Recording, {n} s", voice_ready: "Voice message, {n} s",
  play: "Play", delete: "Delete", asking_mic: "Waiting for permission to use the microphone",
  mic_blocked: "The microphone is blocked. Allow it for this site in your browser’s settings, or type a message.",
  mic_missing: "No microphone found. Type a message instead.",
  choose_someone: "Choose at least one person.",
  no_phones: "There are no phones to ring yet.", add_first: "Add a phone",
  ask_owner: "Ask {name} to add one.",
  sending: "Sending", still_trying: "No internet. Still trying to send.", gave_up: "It didn’t go through. Check your internet and send it again.",
  offline: "No internet. You can’t send until it’s back.",
  other_alert: "{name} sent an alert at {time}", see_it: "See it",

  // what happened to it
  kind_call: "Come here", kind_emergency: "Emergency", kind_test: "Test",
  sent: "Sent. Waiting for the phone.", received: "The phone has it.", ringing: "Ringing",
  answered: "Turned off", says_ok: "Says “I’m OK”", says_coming: "Says “On my way”",
  nobody_answered: "Rang. Nobody answered.", could_not_ring: "It arrived, but the phone couldn’t make a sound.",
  busy: "It’s already ringing for an emergency. They’ll see this one as missed.", never_rang: "The phone has it but hasn’t confirmed it’s ringing.",
  no_response: "No answer from the phone. It may be off or have no internet.",
  not_sent: "Couldn’t send to this phone.", old_app: "Sent. This phone has the old app, so it can’t confirm.",
  retry: "Try again", retry_name: "Try again: {name}", retry_all: "Try the rest again",
  stop_all: "Stop the alarm", stopped_you: "You stopped it at {time}.", stopped_by: "{name} stopped it at {time}.",
  done: "Done", at: "at {time}", retry_lost: "That didn’t go through. Try again.", stop_lost: "The stop didn’t go through. Try again.",
  test_note: "This is a test. Their phones say so too.",
  n_ringing: { one: "{n} ringing", other: "{n} ringing" }, n_answered: { one: "{n} answered", other: "{n} answered" },
  n_trouble: { one: "{n} not reached", other: "{n} not reached" }, waiting: "Waiting for the phones",
  is_ringing: "{name}’s phone is ringing.", is_received: "{name}’s phone has it.", is_sent: "Sent to {name}. Waiting for the phone.",

  // a phone at rest
  reachable: "Connected", maybe_reachable: "Old app", unreachable_since: "Not connected since {time}", never_seen: "Not connected",
  needs_pairing: "Not set up yet", needs_settings: "Settings to fix on the phone",

  // getting around
  menu: "Menu", back: "Back", settings: "How it looks", phones: "Phones", people: "People who can send", history: "Past alerts",
  account: "You and your devices", family: "Family", privacy: "Privacy", close: "Close", save: "Save", saved: "Saved", change: "Change",
  remove: "Remove", rename: "Rename", copy: "Copy", copied: "Copied", share: "Share", loading: "Opening", reload: "Reload",
  unreachable: "Can’t reach Edith Alert. Check your internet. This page keeps trying by itself.",
  server_trouble: "Something went wrong at our end. Try again in a minute.", bad_request: "That didn’t work. Reload the page and try again.",
  owners_only: "Only an owner can do that.", not_found: "That isn’t there any more.",
};

const ar = {
  everyone: "الجميع", everyone_in: "الجميع", nobody: "لا أحد",
  come: "أحتاجك هنا", come_to: "اطلب من {name} الحضور",
  emergency: "طوارئ", test: "تجربة", stop: "إيقاف",
  who: "من تريد؟", what: "ماذا تحتاج؟",
  sure: "إرسال تنبيه طوارئ إلى {name}؟", send_now: "أرسله الآن", go_back: "رجوع", cancel: "إلغاء",
  lift: "طوارئ. يرفع الغطاء ولا يرسل شيئاً بعد.", press: "أرسل تنبيه الطوارئ الآن",
  cover_closing: "يُغلق الغطاء بعد {n}",
  message: "الرسالة", message_hint: "أضف رسالة", quick: "رسائل سريعة", clear: "امسح",
  quick_defaults: ["العشاء جاهز", "انزل إلى الأسفل", "اتصل بي", "عُد إلى البيت"],
  record: "سجّل صوتك", stop_recording: "أوقف التسجيل", recording: "تسجيل، {n} ث", voice_ready: "رسالة صوتية، {n} ث",
  play: "تشغيل", delete: "حذف", asking_mic: "بانتظار الإذن باستخدام الميكروفون",
  mic_blocked: "الميكروفون محظور. اسمح به لهذا الموقع من إعدادات المتصفح، أو اكتب رسالة.",
  mic_missing: "لا يوجد ميكروفون. اكتب رسالة بدلاً من ذلك.",
  choose_someone: "اختر شخصاً واحداً على الأقل.",
  no_phones: "لا توجد هواتف لترنّ بعد.", add_first: "أضف هاتفاً",
  ask_owner: "اطلب من {name} إضافة هاتف.",
  sending: "جارٍ الإرسال", still_trying: "لا يوجد إنترنت. ما زلنا نحاول الإرسال.", gave_up: "لم يصل التنبيه. تحقق من الإنترنت وأرسله مرة أخرى.",
  offline: "لا يوجد إنترنت. لا يمكنك الإرسال حتى يعود.",
  other_alert: "أرسل {name} تنبيهاً الساعة {time}", see_it: "اعرضه",

  kind_call: "أحتاجك هنا", kind_emergency: "طوارئ", kind_test: "تجربة",
  sent: "أُرسل. بانتظار الهاتف.", received: "وصل إلى الهاتف.", ringing: "يرنّ",
  answered: "أُوقف الرنين", says_ok: "يقول «أنا بخير»", says_coming: "يقول «أنا في الطريق»",
  nobody_answered: "رنّ ولم يُجب أحد.", could_not_ring: "وصل التنبيه، لكن الهاتف لم يستطع إصدار صوت.",
  busy: "الهاتف يرنّ الآن لحالة طوارئ. سيظهر هذا كتنبيه فائت.", never_rang: "وصل إلى الهاتف لكنه لم يؤكد الرنين.",
  no_response: "لا رد من الهاتف. قد يكون مغلقاً أو بلا إنترنت.",
  not_sent: "تعذّر الإرسال إلى هذا الهاتف.", old_app: "أُرسل. على هذا الهاتف التطبيق القديم ولا يمكنه التأكيد.",
  retry: "حاول مجدداً", retry_name: "حاول مجدداً: {name}", retry_all: "حاول مع البقية مجدداً",
  stop_all: "أوقف التنبيه", stopped_you: "أوقفتَه الساعة {time}.", stopped_by: "أوقفه {name} الساعة {time}.",
  done: "تم", at: "الساعة {time}", retry_lost: "لم تصل المحاولة. حاول مرة أخرى.", stop_lost: "لم يصل أمر الإيقاف. حاول مرة أخرى.",
  test_note: "هذه تجربة، وهواتفهم تقول ذلك أيضاً.",
  n_ringing: { one: "هاتف يرنّ", two: "هاتفان يرنّان", few: "{n} هواتف ترنّ", other: "{n} هاتفاً يرنّ" },
  n_answered: { one: "أجاب واحد", two: "أجاب اثنان", few: "أجاب {n}", other: "أجاب {n}" },
  n_trouble: { one: "لم نصل إلى واحد", two: "لم نصل إلى اثنين", few: "لم نصل إلى {n}", other: "لم نصل إلى {n}" }, waiting: "بانتظار الهواتف",
  is_ringing: "هاتف {name} يرنّ.", is_received: "وصل إلى هاتف {name}.", is_sent: "أُرسل إلى {name}. بانتظار الهاتف.",

  reachable: "متصل", maybe_reachable: "التطبيق القديم", unreachable_since: "غير متصل منذ {time}", never_seen: "غير متصل",
  needs_pairing: "لم يُجهَّز بعد", needs_settings: "إعدادات ناقصة على الهاتف",

  menu: "القائمة", back: "رجوع", settings: "المظهر", phones: "الهواتف", people: "من يمكنهم الإرسال", history: "التنبيهات السابقة",
  account: "أنت وأجهزتك", family: "العائلة", privacy: "الخصوصية", close: "إغلاق", save: "حفظ", saved: "حُفظ", change: "تغيير",
  remove: "إزالة", rename: "إعادة تسمية", copy: "نسخ", copied: "نُسخ", share: "مشاركة", loading: "جارٍ الفتح", reload: "إعادة التحميل",
  unreachable: "تعذّر الوصول إلى Edith Alert. تحقق من الإنترنت. تستمر هذه الصفحة في المحاولة تلقائياً.",
  server_trouble: "حدثت مشكلة لدينا. حاول بعد دقيقة.", bad_request: "لم ينجح ذلك. أعد تحميل الصفحة وحاول مرة أخرى.",
  owners_only: "هذا متاح للمالك فقط.", not_found: "لم يعد هذا موجوداً.",
};

export const WORDS = { en, ar };

export function firstLanguage() {
  return (navigator.languages || [navigator.language || "en"]).some((l) => /^ar\b/i.test(l)) ? "ar" : "en";
}

export function speak(lang) {
  const words = WORDS[lang];
  const plural = new Intl.PluralRules(lang);
  // Arabic with the same digits as the codes on screen, so they can be read out and matched.
  const clock = new Intl.DateTimeFormat(lang === "ar" ? "ar-u-nu-latn-ca-gregory" : "en", { hour: "numeric", minute: "2-digit" });
  const day = new Intl.DateTimeFormat(lang === "ar" ? "ar-u-nu-latn-ca-gregory" : "en", { weekday: "long", day: "numeric", month: "long" });
  const weekday = new Intl.DateTimeFormat(lang === "ar" ? "ar-u-nu-latn-ca-gregory" : "en", { weekday: "long" });
  const date = new Intl.DateTimeFormat(lang === "ar" ? "ar-u-nu-latn-ca-gregory" : "en", { day: "numeric", month: "long" });
  const list = new Intl.ListFormat(lang, { type: "conjunction" });
  const t = (key, values = {}) => {
    let text = words[key] ?? WORDS.en[key] ?? key;
    if (text && typeof text === "object" && !Array.isArray(text)) text = text[plural.select(values.n)] ?? text.other;
    return typeof text === "string" ? text.replace(/\{(\w+)\}/g, (_, k) => values[k] ?? "") : text;
  };
  return {
    t, lang, comma: lang === "ar" ? "، " : ", ", dir: lang === "ar" ? "rtl" : "ltr",
    time: (at) => clock.format(at),
    day: (at) => day.format(at),
    names: (all) => list.format(all),
    // As short as it can be without being unclear: a time today, a weekday this week, else a date.
    when(at) {
      if (new Date(at).toDateString() === new Date().toDateString()) return clock.format(at);
      return Date.now() - at < 6 * 86_400_000 ? `${weekday.format(at)} ${clock.format(at)}` : date.format(at);
    },
  };
}
