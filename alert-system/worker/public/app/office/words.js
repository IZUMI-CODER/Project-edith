// Words for everything except the sending screens. Same rules as core/words.js.
import { WORDS } from "../core/words.js";

Object.assign(WORDS.en, {
  // the front door
  what_it_is: "Alerts your maid’s Android phone, even on silent.",
  iphone_note: "iPhones can send alerts. They can’t ring yet.",
  not_911: "This doesn’t replace the emergency services. If someone’s life is in danger, call them first.",
  create_family: "Get started", sign_in: "Sign in",
  expired: "You’ve been signed out on this device. Sign in again, or open a link made on another device you use.",

  your_name: "Your name", your_name_hint: "Phones say who the alert is from.",
  password: "Password", password_hint: "At least 8 characters.", new_password: "New password", current_password: "Current password",
  show: "Show", hide: "Hide", family_code: "Sign-in code", family_code_hint: "10 letters and numbers. You saved it when you set up, with your recovery code.",
  forgot: "Forgot your password?", recover_title: "Use your recovery code", recovery_code: "Recovery code",
  recover_hint: "The 20 letters and numbers you saved when you set up.",
  recover: "Set the new password", continue: "Continue",

  // recovery code
  keep_this: "Keep these somewhere safe", keep_why: "If you forget your password, these are the only way back in. Nobody can look them up for you.",
  print: "Print", kept: "I’ve written them down", old_code_dead: "Any recovery code you had before has stopped working.",

  // joining
  join_title: "Use Edith Alert here", join_text: "You’ll be able to send alerts from this device.", join: "Continue",
  welcome_back: "Sign in as {name}", link_used: "This link has run out or was already used. Ask for a new one.",
  link_bad: "This link isn’t complete. Ask for it again, and open it in one piece.",

  // phones
  phone_name: "Maid’s name", phone_name_hint: "For example “Lucy”.",
  phone_iphone: "It has to be an Android phone. iPhones can’t ring yet.", phones: "Phones", code_type: "Type this code in the app on {name}’s phone:", no_app: "No app on that phone yet?", no_app_text: "Point {name}’s camera at this to get it.", get_code: "Get a code",

  code_runs_out: "The code works once, until {time}.", code_ran_out: "This code has run out.", new_code: "New code", send_link: "Send the link instead",
  waiting_phone: "Waiting for {name}’s phone", connected_phone: "{name}’s phone is connected.",
  last_checks: "A few switches on {name}’s phone", last_checks_text: "In the app on that phone, press “Turn on” next to each one that’s missing. This list updates by itself.",
  h_notifications: "Notifications", h_battery: "Keep running in the background", h_fullscreen: "Show over the lock screen", h_dnd: "Ring during Do Not Disturb", h_alarms: "Alarms and reminders", h_updates: "Update itself",
  why_notifications: "Without this, Android hides the alarm.", why_battery: "Without this, the phone puts the app to sleep and alerts arrive late or not at all.", why_fullscreen: "Without this, they have to unlock the phone to see who needs them.", why_dnd: "Without this, Do Not Disturb can silence it.", why_alarms: "A second way to ring if Android blocks the first.", why_updates: "New versions install by themselves.",
  autostart: "{maker} phones have one more switch that we can’t see from here. In the phone’s settings, open Apps, Edith Alert: turn on Auto-start (or Autolaunch) and set Battery to Unrestricted. Skip this and the alarm may stop working after a restart.",
  checks_fine: "This phone is set up properly.",
  pair_title: "Make this phone ring", pair_iphone: "This is an iPhone or iPad. They can’t ring yet. You need an Android phone for this.",
  pair_elsewhere: "Open this page on the Android phone that should ring.",
  pair_download: "Download the app", pair_download_text: "When it’s downloaded, open it. Android asks whether your browser may install apps: allow it. If Play Protect says it doesn’t know the app, choose More details, then Install anyway. It isn’t in the Play Store.",
  pair_connect: "Connect this phone", pair_connect_text: "Do this after the app is installed.", pair_type: "If nothing happens, open Edith Alert yourself and type this code:",
  pair_allow: "Turn on what it asks for", pair_allow_text: "The app lists a few switches, such as notifications and running in the background. Without them the phone can block the alarm.",
  on: "On", off: "Off", missing: "Missing", check_test: "Send a test", check_test_text: "Their phone rings for 12 seconds and says it’s only a test.", later: "Do this later",
  last_seen: "Last connected {time}", connected_now: "Connected now", phone_old_text: "This phone has the first version of the app. It still rings, but it can’t confirm, reply, or be told apart from a phone that’s off. To update it: remove the app, then use New code.",
  remove_phone: "Remove {name}", remove_phone_sure: "{name}’s phone will stop ringing straight away. To bring it back you’ll need a new code.",
  set_up_phone: "Set up {name}’s phone", google_off: "Alerts reach this phone only over its own connection, not through Google as a backup.",
  not_paired_yet: "Not set up yet",

  make_link: "Make a link", link_ready: "Here’s the link", link_until: "Works once, until {time}.",

  // you
  your_password: "Password", no_password: "You don’t have a password. If you sign out, or lose this device, you’ll need a link made on another device you’re signed in on.",
  set_password: "Set a password", change_password: "Change password", devices: "Where you’re signed in", this_device: "this device", sign_out: "Sign out", sign_out_there: "Sign out there",
  sign_out_here: "Sign out on this device", sign_out_sure: "You don’t have a password, so you’d need a new link to get back in.", add_device: "Use another device", add_device_text: "Open this link on your other phone or computer. It signs you in there. It works once, for 24 hours.",
  home_screen: "Put it on your home screen", home_ios: "In Safari, press Share, then Add to Home Screen. Open it from there and sign in once more; that copy keeps its own sign-in.", home_other: "In your browser’s menu, choose Add to Home screen or Install.",
  password_saved: "Password saved.",

  new_recovery: "Make a recovery code", new_recovery_text: "A recovery code gets you back in if you forget your password. Making one stops any older one.",
  old_password_on: "The old shared password still works for signing in.", old_password_off: "Turn off the old password",
  delete_all: "Delete everything", delete_all_text: "Every phone stops ringing, everyone is signed out, and all history is erased. This can’t be undone.", delete_word: "delete", type_word: "Type “{word}” to confirm", delete_mismatch: "Type the word shown to confirm.", delete_for_good: "Delete it all",

  // history
  stats: "Stats", stats_none: "Nothing to count yet. Send an alert first.", stats_who: "Show", alerts_total: { one: "alert in the last 90 days", other: "alerts in the last 90 days" },
  alerts_word: { one: "alert", other: "alerts" }, alerts: "Alerts", maid: "Maid", stat_today: "Today", stat_week: "Last 7 days", stat_usual: "Usual answer", stat_fastest: "Fastest answer", stat_slowest: "Slowest answer", stat_answered: "Answered",
  secs: "{n} s", mins: "{n} min", by_day: "Last 14 days", by_hour: "Time of day", busiest: "Busiest around {time}", by_maid: "By maid", top_message: "Said most often", times: { one: "once", other: "{n} times" }, as_table: "Show as a table",
  stats_old_app: "Answer times need the new app on the maid’s phone.", stats_about: "Tests aren’t counted. An answer is timed from when you press Alert.",
  history_none: "Nothing sent yet.", older: "Show older", clear_history: "Erase the history", clear_history_sure: "This erases all past alerts.", history_text: "Kept for 90 days.",
  from: "From {name}", with_voice: "with a voice message",

  // looks
  look_color: "Color", color_orange: "Orange", color_red: "Red", color_pink: "Pink", color_blue: "Blue", color_teal: "Teal", color_green: "Green", color_yellow: "Yellow", color_coral: "Coral", color_purple: "Purple", color_navy: "Navy", color_sky: "Sky", color_mint: "Mint", color_lime: "Lime", color_white: "White", color_black: "Black",
  look_bg: "Background", bg_light: "Light", bg_dark: "Dark", bg_full: "Full color", look_pattern: "Pattern", pattern_none: "None", pattern_stripes: "Stripes", pattern_bars: "Bars", pattern_checks: "Checkers", pattern_gingham: "Picnic", pattern_dots: "Dots", pattern_zigzag: "Zigzag", pattern_rings: "Rings", pattern_sunburst: "Sunburst", look_second: "Second pattern color", second_auto: "Match", look_shape: "Button shape", shape_round: "Round", shape_soft: "Soft square", shape_square: "Square",
  look_style: "Button style", style_raised: "Raised", style_colored: "Colored", style_flat: "Flat", style_outline: "Outline",
  look_wait: "Waiting animation", wait_chase: "Chase", wait_fill: "Fill up", wait_ripples: "Ripples", wait_sparkle: "Sparkle",
  look_lights: "Lights", lights_dashes: "Dashes", lights_dots: "Dots", lights_line: "Solid line",
  look_font: "Lettering", font_normal: "Normal", font_rounded: "Round", font_newspaper: "Newspaper", font_typewriter: "Typewriter",
  look_talk: "Messages while you wait", talk_funny: "Funny", talk_dramatic: "Dramatic", talk_football: "Football match", talk_plain: "Plain",
  look_motion: "Animations", motion_full: "On", motion_calm: "Off", text_normal: "Normal", text_large: "Large", text_largest: "Largest", surprise: "Surprise me", preview_hint: "Pressing the button here only shows how it moves. It sends nothing.", text_size: "Text size", language: "Language",
  quick_edit: "Quick messages", quick_new: "New message", add: "Add",

  // when the server says no
  wrong_sign_in: "That didn’t match. Check the sign-in code, your name and the password.", wrong_recovery: "That didn’t match. Check the sign-in code and the recovery code.",
  too_many_tries: "Too many tries. Wait {minutes} and try again. Devices already signed in still work.", minutes: { one: "a minute", other: "{n} minutes" },
  password_short: "Use at least 8 characters.", password_long: "That’s too long. Use 200 characters or fewer.", password_common: "That one’s too easy to guess. Pick something else.", wrong_password: "That’s not your current password.",
  family_name_needed: "Type a name.", name_needed: "Type a name.", name_taken: "That name is already used.", phone_name_taken: "You already have a maid with that name.",
  too_many_phones: "You can add up to 30 phones.", too_many_members: "Up to 30 people can use this.", last_person: "At least one person has to stay.",
  name_mismatch: "That didn’t match.", not_set_up: "The server isn’t set up yet.", demo_only: "Not in the practice page.", family_exists: "Try that again.", message_long: "That message is too long.",
  unreached: "No answer. Check your internet and try again.",
});

Object.assign(WORDS.ar, {
  what_it_is: "ينبّه هاتف أندرويد الخاص بالعاملة، حتى وهو صامت.",
  iphone_note: "يمكن لأجهزة آيفون الإرسال، لكنها لا ترنّ بعد.",
  not_911: "هذا لا يغني عن خدمات الطوارئ. إذا كانت حياة أحد في خطر فاتصل بها أولاً.",
  create_family: "ابدأ", sign_in: "تسجيل الدخول",
  expired: "سُجّل خروجك من هذا الجهاز. سجّل الدخول مجدداً، أو افتح رابطاً من جهاز آخر لك.",

  your_name: "اسمك", your_name_hint: "تعرض الهواتف اسم من أرسل التنبيه.",
  password: "كلمة المرور", password_hint: "8 أحرف على الأقل.", new_password: "كلمة المرور الجديدة", current_password: "كلمة المرور الحالية",
  show: "إظهار", hide: "إخفاء", family_code: "رمز الدخول", family_code_hint: "10 أحرف وأرقام. حفظته عند البداية مع رمز الاسترداد.",
  forgot: "نسيت كلمة المرور؟", recover_title: "استخدم رمز الاسترداد", recovery_code: "رمز الاسترداد",
  recover_hint: "الأحرف والأرقام العشرون التي حفظتها عند البداية.",
  recover: "احفظ كلمة المرور الجديدة", continue: "متابعة",

  keep_this: "احفظ هذه في مكان آمن", keep_why: "إذا نسيت كلمة المرور فهذه هي الطريقة الوحيدة للعودة. لا يستطيع أحد البحث عنها لك.",
  print: "طباعة", kept: "كتبتها عندي", old_code_dead: "أي رمز استرداد سابق لم يعد يعمل.",

  join_title: "استخدم Edith Alert هنا", join_text: "ستتمكن من إرسال التنبيهات من هذا الجهاز.", join: "متابعة",
  welcome_back: "تسجيل الدخول باسم {name}", link_used: "انتهت صلاحية هذا الرابط أو استُخدم من قبل. اطلب رابطاً جديداً.",
  link_bad: "الرابط غير مكتمل. اطلبه مرة أخرى وافتحه كاملاً.",

  phone_name: "اسم العاملة", phone_name_hint: "مثل «لوسي».",
  phone_iphone: "يجب أن يكون هاتف أندرويد. أجهزة آيفون لا ترنّ بعد.", phones: "الهواتف", code_type: "اكتب هذا الرمز في التطبيق على هاتف {name}:", no_app: "لا يوجد تطبيق على ذلك الهاتف؟", no_app_text: "وجّه كاميرا هاتف {name} إلى هذا للحصول عليه.", get_code: "احصل على رمز",

  code_runs_out: "يعمل الرمز مرة واحدة حتى {time}.", code_ran_out: "انتهت صلاحية هذا الرمز.", new_code: "رمز جديد", send_link: "أرسل الرابط بدلاً من ذلك",
  waiting_phone: "بانتظار هاتف {name}", connected_phone: "هاتف {name} متصل.",
  last_checks: "بعض الإعدادات على هاتف {name}", last_checks_text: "في التطبيق على ذلك الهاتف، اضغط «فعّل» بجانب كل إعداد ناقص. تتحدث هذه القائمة تلقائياً.",
  h_notifications: "الإشعارات", h_battery: "العمل في الخلفية", h_fullscreen: "الظهور فوق شاشة القفل", h_dnd: "الرنين أثناء «عدم الإزعاج»", h_alarms: "المنبّهات والتذكيرات", h_updates: "التحديث تلقائياً",
  why_notifications: "من دونها يخفي أندرويد التنبيه.", why_battery: "من دونه يوقف الهاتف التطبيق وتصل التنبيهات متأخرة أو لا تصل.", why_fullscreen: "من دونه عليهم فتح القفل لمعرفة من يحتاجهم.", why_dnd: "من دونه قد يُسكته وضع «عدم الإزعاج».", why_alarms: "طريقة ثانية للرنين إذا منع أندرويد الأولى.", why_updates: "تُثبَّت الإصدارات الجديدة تلقائياً.",
  autostart: "في هواتف {maker} مفتاح إضافي لا نستطيع رؤيته من هنا. من إعدادات الهاتف افتح التطبيقات ثم Edith Alert: فعّل التشغيل التلقائي واجعل البطارية بلا قيود. إن تركته فقد يتوقف التنبيه بعد إعادة تشغيل الهاتف.",
  checks_fine: "هذا الهاتف مجهّز كما يجب.",
  pair_title: "اجعل هذا الهاتف يرنّ", pair_iphone: "هذا آيفون أو آيباد، وهذه الأجهزة لا ترنّ بعد. تحتاج إلى هاتف أندرويد.",
  pair_elsewhere: "افتح هذه الصفحة على هاتف أندرويد الذي تريده أن يرنّ.",
  pair_download: "نزّل التطبيق", pair_download_text: "بعد التنزيل افتح الملف. يسألك أندرويد هل يُسمح للمتصفح بتثبيت التطبيقات: اسمح بذلك. وإذا قال Play Protect إنه لا يعرف التطبيق فاختر «مزيد من التفاصيل» ثم «التثبيت على أي حال». فالتطبيق ليس في متجر Play.",
  pair_connect: "اربط هذا الهاتف", pair_connect_text: "افعل هذا بعد تثبيت التطبيق.", pair_type: "إذا لم يحدث شيء فافتح Edith Alert بنفسك واكتب هذا الرمز:",
  pair_allow: "فعّل ما يطلبه", pair_allow_text: "يعرض التطبيق بعض الإعدادات مثل الإشعارات والعمل في الخلفية. من دونها قد يمنع الهاتف التنبيه.",
  on: "مفعّل", off: "متوقف", missing: "ناقص", check_test: "أرسل تجربة", check_test_text: "يرنّ هاتفهم 12 ثانية ويقول إنها مجرد تجربة.", later: "لاحقاً",
  last_seen: "آخر اتصال {time}", connected_now: "متصل الآن", phone_old_text: "على هذا الهاتف النسخة الأولى من التطبيق. ما زال يرنّ، لكنه لا يستطيع التأكيد أو الرد، ولا يمكن تمييزه عن هاتف مغلق. لتحديثه: احذف التطبيق ثم استخدم «رمز جديد».",
  remove_phone: "أزل {name}", remove_phone_sure: "سيتوقف هاتف {name} عن الرنين فوراً. ولإعادته ستحتاج إلى رمز جديد.",
  set_up_phone: "جهّز هاتف {name}", google_off: "تصل التنبيهات إلى هذا الهاتف عبر اتصاله المباشر فقط، من دون Google كطريق احتياطي.",
  not_paired_yet: "لم يُجهَّز بعد",

  make_link: "أنشئ رابطاً", link_ready: "هذا هو الرابط", link_until: "يعمل مرة واحدة حتى {time}.",

  your_password: "كلمة المرور", no_password: "ليست لديك كلمة مرور. إذا سجّلت الخروج أو فقدت هذا الجهاز فستحتاج إلى رابط من جهاز آخر سجّلت الدخول عليه.",
  set_password: "ضع كلمة مرور", change_password: "غيّر كلمة المرور", devices: "أين سجّلت الدخول", this_device: "هذا الجهاز", sign_out: "تسجيل الخروج", sign_out_there: "سجّل الخروج هناك",
  sign_out_here: "سجّل الخروج من هذا الجهاز", sign_out_sure: "ليست لديك كلمة مرور، وستحتاج إلى رابط جديد للعودة.", add_device: "استخدم جهازاً آخر", add_device_text: "افتح هذا الرابط على هاتفك أو حاسوبك الآخر ليسجّل دخولك هناك. يعمل مرة واحدة خلال 24 ساعة.",
  home_screen: "ضعه على الشاشة الرئيسية", home_ios: "في سفاري اضغط «مشاركة» ثم «إضافة إلى الشاشة الرئيسية». افتحه من هناك وسجّل الدخول مرة أخرى، فلتلك النسخة دخول خاص بها.", home_other: "من قائمة المتصفح اختر «إضافة إلى الشاشة الرئيسية» أو «تثبيت».",
  password_saved: "حُفظت كلمة المرور.",

  new_recovery: "أنشئ رمز استرداد", new_recovery_text: "يعيدك رمز الاسترداد إذا نسيت كلمة المرور. وإنشاء رمز جديد يوقف أي رمز سابق.",
  old_password_on: "ما زالت كلمة المرور المشتركة القديمة تعمل لتسجيل الدخول.", old_password_off: "أوقف كلمة المرور القديمة",
  delete_all: "احذف كل شيء", delete_all_text: "تتوقف كل الهواتف عن الرنين، ويُسجَّل خروج الجميع، ويُمحى السجل كله. لا يمكن التراجع.", delete_word: "حذف", type_word: "اكتب «{word}» للتأكيد", delete_mismatch: "اكتب الكلمة الظاهرة للتأكيد.", delete_for_good: "احذف كل شيء",

  stats: "الإحصاءات", stats_none: "لا شيء بعد. أرسل تنبيهاً أولاً.", stats_who: "اعرض", alerts_total: { one: "تنبيه في آخر 90 يوماً", few: "تنبيهات في آخر 90 يوماً", other: "تنبيهاً في آخر 90 يوماً" },
  alerts_word: { one: "تنبيه", few: "تنبيهات", other: "تنبيهاً" }, alerts: "التنبيهات", maid: "العاملة", stat_today: "اليوم", stat_week: "آخر 7 أيام", stat_usual: "الرد المعتاد", stat_fastest: "أسرع رد", stat_slowest: "أبطأ رد", stat_answered: "تم الرد",
  secs: "{n} ث", mins: "{n} د", by_day: "آخر 14 يوماً", by_hour: "وقت اليوم", busiest: "الأكثر حوالي {time}", by_maid: "حسب العاملة", top_message: "الرسالة الأكثر", times: { one: "مرة واحدة", two: "مرتين", few: "{n} مرات", other: "{n} مرة" }, as_table: "اعرض كجدول",
  stats_old_app: "أوقات الرد تحتاج إلى التطبيق الجديد على هاتف العاملة.", stats_about: "لا تُحسب التجارب. يُقاس الرد من لحظة ضغط زر التنبيه.",
  history_none: "لم يُرسل شيء بعد.", older: "اعرض الأقدم", clear_history: "امحُ السجل", clear_history_sure: "يمحو هذا كل التنبيهات السابقة.", history_text: "يُحفظ 90 يوماً.",
  from: "من {name}", with_voice: "مع رسالة صوتية",

  look_color: "اللون", color_orange: "برتقالي", color_red: "أحمر", color_pink: "وردي", color_blue: "أزرق", color_teal: "فيروزي", color_green: "أخضر", color_yellow: "أصفر", color_coral: "مرجاني", color_purple: "بنفسجي", color_navy: "كحلي", color_sky: "سماوي", color_mint: "نعناعي", color_lime: "ليموني", color_white: "أبيض", color_black: "أسود",
  look_bg: "الخلفية", bg_light: "فاتحة", bg_dark: "داكنة", bg_full: "ملوّنة بالكامل", look_pattern: "النقش", pattern_none: "بدون", pattern_stripes: "خطوط مائلة", pattern_bars: "أعمدة", pattern_checks: "رقعة شطرنج", pattern_gingham: "مربعات", pattern_dots: "نقاط", pattern_zigzag: "متعرّج", pattern_rings: "حلقات", pattern_sunburst: "أشعة الشمس", look_second: "لون النقش الثاني", second_auto: "متناسق", look_shape: "شكل الزر", shape_round: "دائري", shape_soft: "مربع ناعم", shape_square: "مربع",
  look_style: "نمط الزر", style_raised: "بارز", style_colored: "ملوّن", style_flat: "مسطّح", style_outline: "إطار فقط",
  look_wait: "حركة الانتظار", wait_chase: "مطاردة", wait_fill: "امتلاء", wait_ripples: "تموّج", wait_sparkle: "تلألؤ",
  look_lights: "الأضواء", lights_dashes: "شرطات", lights_dots: "نقاط", lights_line: "خط متصل",
  look_font: "الخط", font_normal: "عادي", font_rounded: "مستدير", font_newspaper: "صحيفة", font_typewriter: "آلة كاتبة",
  look_talk: "الرسائل أثناء الانتظار", talk_funny: "مضحكة", talk_dramatic: "درامية", talk_football: "مباراة كرة قدم", talk_plain: "عادية",
  look_motion: "الحركات", motion_full: "مفعّلة", motion_calm: "متوقفة", text_normal: "عادي", text_large: "كبير", text_largest: "الأكبر", surprise: "فاجئني", preview_hint: "الضغط على الزر هنا يعرض الحركة فقط ولا يرسل شيئاً.", text_size: "حجم النص", language: "اللغة",
  quick_edit: "رسائل سريعة", quick_new: "رسالة جديدة", add: "أضف",

  wrong_sign_in: "البيانات غير متطابقة. تحقق من رمز الدخول واسمك وكلمة المرور.", wrong_recovery: "غير متطابق. تحقق من رمز الدخول ورمز الاسترداد.",
  too_many_tries: "محاولات كثيرة. انتظر {minutes} ثم حاول مجدداً. الأجهزة المسجّلة تعمل كالمعتاد.", minutes: { one: "دقيقة", two: "دقيقتين", few: "{n} دقائق", other: "{n} دقيقة" },
  password_short: "استخدم 8 أحرف على الأقل.", password_long: "طويلة جداً. استخدم 200 حرف أو أقل.", password_common: "سهلة التخمين. اختر غيرها.", wrong_password: "هذه ليست كلمة مرورك الحالية.",
  family_name_needed: "اكتب اسماً.", name_needed: "اكتب اسماً.", name_taken: "هذا الاسم مستخدم.", phone_name_taken: "لديك عاملة بهذا الاسم.",
  too_many_phones: "يمكنك إضافة 30 هاتفاً كحد أقصى.", too_many_members: "الحد الأقصى 30 شخصاً.", last_person: "يجب أن يبقى شخص واحد على الأقل.",
  name_mismatch: "غير متطابق.", not_set_up: "لم يُجهَّز الخادم بعد.", demo_only: "غير متاح في صفحة التجربة.", family_exists: "حاول مرة أخرى.", message_long: "الرسالة طويلة جداً.",
  unreached: "لا رد. تحقق من الإنترنت وحاول مرة أخرى.",
});
