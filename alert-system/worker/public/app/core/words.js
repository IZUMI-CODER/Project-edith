// Every word on screen, in English and Arabic. Written the way a person would say it.
// {name} is filled in; a list of forms is chosen by number (one, two, few, many, other).

const en = {
  // sending
  everyone: "All maids", everyone_in: "all maids", nobody: "Nobody",
  alert: "Alert", press_to_alert: "Press to alert {name}", cancel: "Cancel", stop: "Stop", go_back: "Go back",
  settings_short: "Settings",
  funny_send: "Sending your alert", funny_find: ["Routing it through the house", "Finding {name}", "Not in the kitchen", "Checking the roof", "Looking behind the laundry"],
  funny_got: "Found the phone", funny_ring: ["Making noise", "Still making noise", "The neighbours know by now", "Louder than you shouting"], funny_done: "{name} is on the way",
  dramatic_send: "The alert leaves the building", dramatic_find: ["It crosses the hallway", "It searches for {name}", "Silence", "A phone, far away", "It climbs the stairs"],
  dramatic_got: "Contact", dramatic_ring: ["The phone is ringing", "It rings on", "No one can say they didn’t hear it", "And still it rings"], dramatic_done: "{name} rises. {name} is coming",
  football_send: "And it’s off", football_find: ["Lovely pass down the hallway", "Looking for {name}", "{name} is unmarked somewhere", "It’s going long, towards the roof", "Still in play"],
  football_got: "It’s reached the phone!", football_ring: ["It’s ringing!", "The crowd can hear it", "Surely now", "We’re into extra time"], football_done: "{name} is on the way! What a finish",
  plain_send: "Sending", plain_find: ["Waiting for the phone"], plain_got: "The phone has it", plain_ring: ["Ringing"], plain_done: "{name} is on the way",
  ringing_for: { one: "Ringing for {n} second", other: "Ringing for {n} seconds" }, answered_after: { one: "Answered after {n} second", other: "Answered after {n} seconds" },
  message: "Message", message_hint: "Add a message", quick: "Quick messages", clear: "Clear",
  quick_defaults: ["Come to the kitchen", "Someone’s at the door", "Come downstairs", "Call me"],
  record: "Record your voice", stop_recording: "Stop recording", recording: "Recording, {n} s", voice_ready: "Voice message, {n} s",
  play: "Play", delete: "Delete", asking_mic: "Waiting for permission to use the microphone",
  mic_blocked: "The microphone is blocked. Allow it for this site in your browser’s settings, or type a message.",
  mic_missing: "No microphone found. Type a message instead.",
  add_maid: "Add maid", who_gets_it: "Who gets the alert", tick_all: "Tick all", edit: "Edit", edit_name: "Edit {name}", finish: "Finish", finish_name: "Finish setting up {name}", speak_now: "Speak now", speak_note: "Press Send when you’re done", send: "Send", voice_goes: "With your voice message", sent_to: "Alert sent to {name}", old_app_note: "That phone has the old app, so it can’t answer back.", choose_someone: "Choose at least one person.",
  no_phones: "No maid added yet.",
  sending: "Sending", still_trying: "No internet. Still trying to send.", gave_up: "It didn’t go through. Check your internet and send it again.",
  offline: "No internet. You can’t send until it’s back.",
  other_alert: "{name} sent an alert at {time}", see_it: "See it",

  // what happened to it
  kind_call: "Alert", kind_test: "Test",
  sent: "Sent. Waiting for the phone.", received: "The phone has it.", ringing: "Ringing",
  answered: "Turned off", says_ok: "Says “I’m OK”", says_coming: "Says “On my way”",
  nobody_answered: "Rang. Nobody answered.", could_not_ring: "It arrived, but the phone couldn’t make a sound.",
  busy: "The phone is already ringing for another alert. This one shows there as missed.", never_rang: "The phone has it but hasn’t confirmed it’s ringing.",
  no_response: "No answer from the phone. It may be off or have no internet.",
  not_sent: "Couldn’t send to this phone.", old_app: "Sent. This phone has the old app, so it can’t confirm.",
  retry: "Try again", retry_name: "Try again: {name}",
  stopped_you: "You stopped it at {time}.", stopped_by: "{name} stopped it at {time}.",
  done: "Done", at: "at {time}", retry_lost: "That didn’t go through. Try again.", stop_lost: "The stop didn’t go through. Try again.",
  test_note: "This is a test. Their phones say so too.",
  n_ringing: { one: "{n} ringing", other: "{n} ringing" }, n_answered: { one: "{n} answered", other: "{n} answered" },
  n_trouble: { one: "{n} not reached", other: "{n} not reached" }, waiting: "Waiting for the phones",

  // a phone at rest
  reachable: "Connected", maybe_reachable: "Old app", unreachable_since: "Not connected since {time}", never_seen: "Not connected",
  needs_pairing: "Not set up yet", needs_settings: "Settings to fix on the phone",

  // getting around
  menu: "Menu", back: "Back", settings: "Settings", history: "Past alerts",
  account: "Your account", privacy: "Privacy", close: "Close", save: "Save", saved: "Saved", change: "Change",
  remove: "Remove", rename: "Rename", copy: "Copy", copied: "Copied", share: "Share", loading: "Opening", reload: "Reload",
  unreachable: "Can’t reach Edith Alert. Check your internet. This page keeps trying by itself.",
  server_trouble: "Something went wrong at our end. Try again in a minute.", bad_request: "That didn’t work. Reload the page and try again.",
  not_found: "That isn’t there any more.",
};

const ar = {
  everyone: "كل العاملات", everyone_in: "كل العاملات", nobody: "لا أحد",
  alert: "تنبيه", press_to_alert: "اضغط لتنبيه {name}", cancel: "إلغاء", stop: "إيقاف", go_back: "رجوع",
  settings_short: "الإعدادات",
  funny_send: "جارٍ إرسال التنبيه", funny_find: ["يمرّ في أنحاء البيت", "نبحث عن {name}", "لا أحد في المطبخ", "نتفقد السطح", "ننظر خلف الغسيل"],
  funny_got: "وجدنا الهاتف", funny_ring: ["نصدر الضجيج", "ما زلنا نصدر الضجيج", "الجيران عرفوا الآن", "أعلى من صراخك"], funny_done: "{name} في الطريق",
  dramatic_send: "انطلق التنبيه", dramatic_find: ["يعبر الممر", "يبحث عن {name}", "صمت", "هاتف في مكان بعيد", "يصعد الدرج"],
  dramatic_got: "تم الاتصال", dramatic_ring: ["الهاتف يرنّ", "ويستمر الرنين", "لن يقول أحد إنه لم يسمع", "وما زال يرنّ"], dramatic_done: "أخيراً، {name} في الطريق",
  football_send: "وانطلقت الكرة", football_find: ["تمريرة جميلة في الممر", "أين {name}؟", "{name} بلا رقابة في مكان ما", "كرة طويلة نحو السطح", "اللعب مستمر"],
  football_got: "وصلت إلى الهاتف!", football_ring: ["إنه يرنّ!", "الجمهور يسمعه", "لا بد أنها الآن", "دخلنا الوقت الإضافي"], football_done: "{name} في الطريق! يا لها من نهاية",
  plain_send: "جارٍ الإرسال", plain_find: ["بانتظار الهاتف"], plain_got: "وصل إلى الهاتف", plain_ring: ["يرنّ"], plain_done: "{name} في الطريق",
  ringing_for: { one: "يرنّ منذ ثانية", two: "يرنّ منذ ثانيتين", few: "يرنّ منذ {n} ثوانٍ", other: "يرنّ منذ {n} ثانية" }, answered_after: { one: "جاء الرد بعد ثانية", two: "جاء الرد بعد ثانيتين", few: "جاء الرد بعد {n} ثوانٍ", other: "جاء الرد بعد {n} ثانية" },
  message: "الرسالة", message_hint: "أضف رسالة", quick: "رسائل سريعة", clear: "امسح",
  quick_defaults: ["المطلوب في المطبخ", "أحد عند الباب", "المطلوب في الأسفل", "اتصل بي"],
  record: "سجّل صوتك", stop_recording: "أوقف التسجيل", recording: "تسجيل، {n} ث", voice_ready: "رسالة صوتية، {n} ث",
  play: "تشغيل", delete: "حذف", asking_mic: "بانتظار الإذن باستخدام الميكروفون",
  mic_blocked: "الميكروفون محظور. اسمح به لهذا الموقع من إعدادات المتصفح، أو اكتب رسالة.",
  mic_missing: "لا يوجد ميكروفون. اكتب رسالة بدلاً من ذلك.",
  add_maid: "أضف عاملة", who_gets_it: "من يصله التنبيه", tick_all: "اختر الكل", edit: "تعديل", edit_name: "تعديل {name}", finish: "أكمل", finish_name: "أكمل تجهيز {name}", speak_now: "تكلّم الآن", speak_note: "اضغط «أرسل» عندما تنتهي", send: "أرسل", voice_goes: "مع رسالتك الصوتية", sent_to: "أُرسل التنبيه إلى {name}", old_app_note: "على ذلك الهاتف التطبيق القديم، فلا يمكنه الرد.", choose_someone: "اختر شخصاً واحداً على الأقل.",
  no_phones: "لم تُضف عاملة بعد.",
  sending: "جارٍ الإرسال", still_trying: "لا يوجد إنترنت. ما زلنا نحاول الإرسال.", gave_up: "لم يصل التنبيه. تحقق من الإنترنت وأرسله مرة أخرى.",
  offline: "لا يوجد إنترنت. لا يمكنك الإرسال حتى يعود.",
  other_alert: "أرسل {name} تنبيهاً الساعة {time}", see_it: "اعرضه",

  kind_call: "تنبيه", kind_test: "تجربة",
  sent: "أُرسل. بانتظار الهاتف.", received: "وصل إلى الهاتف.", ringing: "يرنّ",
  answered: "أُوقف الرنين", says_ok: "يقول «أنا بخير»", says_coming: "يقول «أنا في الطريق»",
  nobody_answered: "رنّ ولم يُجب أحد.", could_not_ring: "وصل التنبيه، لكن الهاتف لم يستطع إصدار صوت.",
  busy: "الهاتف يرنّ الآن لتنبيه آخر. سيظهر هذا كتنبيه فائت.", never_rang: "وصل إلى الهاتف لكنه لم يؤكد الرنين.",
  no_response: "لا رد من الهاتف. قد يكون مغلقاً أو بلا إنترنت.",
  not_sent: "تعذّر الإرسال إلى هذا الهاتف.", old_app: "أُرسل. على هذا الهاتف التطبيق القديم ولا يمكنه التأكيد.",
  retry: "حاول مجدداً", retry_name: "حاول مجدداً: {name}",
  stopped_you: "أوقفتَه الساعة {time}.", stopped_by: "أوقفه {name} الساعة {time}.",
  done: "تم", at: "الساعة {time}", retry_lost: "لم تصل المحاولة. حاول مرة أخرى.", stop_lost: "لم يصل أمر الإيقاف. حاول مرة أخرى.",
  test_note: "هذه تجربة، وهواتفهم تقول ذلك أيضاً.",
  n_ringing: { one: "هاتف يرنّ", two: "هاتفان يرنّان", few: "{n} هواتف ترنّ", other: "{n} هاتفاً يرنّ" },
  n_answered: { one: "أجاب واحد", two: "أجاب اثنان", few: "أجاب {n}", other: "أجاب {n}" },
  n_trouble: { one: "لم نصل إلى واحد", two: "لم نصل إلى اثنين", few: "لم نصل إلى {n}", other: "لم نصل إلى {n}" }, waiting: "بانتظار الهواتف",

  reachable: "متصل", maybe_reachable: "التطبيق القديم", unreachable_since: "غير متصل منذ {time}", never_seen: "غير متصل",
  needs_pairing: "لم يُجهَّز بعد", needs_settings: "إعدادات ناقصة على الهاتف",

  menu: "القائمة", back: "رجوع", settings: "الإعدادات", history: "التنبيهات السابقة",
  account: "حسابك", privacy: "الخصوصية", close: "إغلاق", save: "حفظ", saved: "حُفظ", change: "تغيير",
  remove: "إزالة", rename: "إعادة تسمية", copy: "نسخ", copied: "نُسخ", share: "مشاركة", loading: "جارٍ الفتح", reload: "إعادة التحميل",
  unreachable: "تعذّر الوصول إلى Edith Alert. تحقق من الإنترنت. تستمر هذه الصفحة في المحاولة تلقائياً.",
  server_trouble: "حدثت مشكلة لدينا. حاول بعد دقيقة.", bad_request: "لم ينجح ذلك. أعد تحميل الصفحة وحاول مرة أخرى.",
  not_found: "لم يعد هذا موجوداً.",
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
    date: (at) => date.format(at),
    names: (all) => list.format(all),
    // As short as it can be without being unclear: a time today, a weekday this week, else a date.
    when(at) {
      if (new Date(at).toDateString() === new Date().toDateString()) return clock.format(at);
      return Date.now() - at < 6 * 86_400_000 ? `${weekday.format(at)} ${clock.format(at)}` : date.format(at);
    },
  };
}
