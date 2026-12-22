// Words for everything except the sending screens. Same rules as core/words.js.
import { WORDS } from "../core/words.js";

Object.assign(WORDS.en, {
  // the front door
  what_it_is: "Rings your family’s Android phones, even on silent.",
  iphone_note: "iPhones can send alerts. They can’t ring yet.",
  not_911: "This doesn’t replace the emergency services. If someone’s life is in danger, call them first.",
  create_family: "Set up a family", sign_in: "Sign in", invited: "Been invited? Open the link you were sent.",
  expired: "You’ve been signed out on this device. Sign in again, or ask an owner for a new link.",
  family_name: "Family name", family_name_hint: "It shows on every phone, for example “Al Rashid”.",
  your_name: "Your name", your_name_hint: "Phones say who the alert is from.",
  password: "Password", password_hint: "At least 8 characters.", new_password: "New password", current_password: "Current password",
  show: "Show", hide: "Hide", family_code: "Family code", family_code_hint: "10 letters and numbers. It’s with your recovery code, and on any signed-in device under You and your devices.",
  forgot: "Forgot your password?", recover_title: "Use your recovery code", recovery_code: "Recovery code",
  recover_hint: "The 20 letters and numbers you saved when you set up the family. It gives the first owner a new password. Everyone else can ask an owner for a new link.",
  recover: "Set the new password", continue: "Continue",

  // recovery code
  keep_this: "Keep these somewhere safe", keep_why: "If you forget your password, these are the only way back in. Nobody can look them up for you.",
  print: "Print", kept: "I’ve written them down", old_code_dead: "Any recovery code you had before has stopped working.",

  // joining
  join_title: "Join {family}", join_text: "You’ll be able to ring this family’s phones from this device.", join: "Join",
  welcome_back: "Sign in as {name}", link_used: "This link has run out or was already used. Ask for a new one.",
  link_bad: "This link isn’t complete. Ask for it again, and open it in one piece.",

  // claiming the first family
  claim_title: "Who runs this family?", claim_text: "The site now has an owner for each family. The owner adds and removes phones and people. Choose this only if that’s you.",
  claim: "I run it", claim_not: "Someone else does", claim_password: "Choose a password for yourself. The old shared one keeps working for the others until you turn it off.",
  claim_banner: "This family has no owner yet.",

  // phones
  phones_none: "No phones yet.", add_phone: "Add a phone", phone_name: "Whose phone is it?", phone_name_hint: "A name you’ll recognise, for example “Grandma”.",
  phone_iphone: "It has to be an Android phone. iPhones can’t ring yet.", get_code: "Get a code",
  scan: "On {name}’s phone, scan this with the camera", or_type: "Or open {link} on that phone and type this code:",
  code_runs_out: "The code works once, until {time}.", code_ran_out: "This code has run out.", new_code: "New code", send_link: "Send the link instead",
  waiting_phone: "Waiting for {name}’s phone", connected_phone: "{name}’s phone is connected.",
  last_checks: "A few switches on {name}’s phone", last_checks_text: "In the app on that phone, press “Turn on” next to each one that’s missing. This list updates by itself.",
  h_notifications: "Notifications", h_battery: "Keep running in the background", h_fullscreen: "Show over the lock screen", h_dnd: "Ring during Do Not Disturb", h_alarms: "Alarms and reminders", h_updates: "Update itself",
  why_notifications: "Without this, Android hides the alarm.", why_battery: "Without this, the phone puts the app to sleep and alerts arrive late or not at all.", why_fullscreen: "Without this, they have to unlock the phone to see who needs them.", why_dnd: "Without this, Do Not Disturb can silence it.", why_alarms: "A second way to ring if Android blocks the first.", why_updates: "New versions install by themselves.",
  autostart: "{maker} phones have one more switch that we can’t see from here. In the phone’s settings, open Apps, Edith Alert: turn on Auto-start (or Autolaunch) and set Battery to Unrestricted. Skip this and the alarm may stop working after a restart.",
  checks_fine: "This phone is set up properly.",
  pair_title: "Make this phone ring for your family", pair_iphone: "This is an iPhone or iPad. They can’t ring yet. You need an Android phone for this. You can still send alerts from here: ask an owner of the family for an invitation link.",
  pair_elsewhere: "Open this page on the Android phone that should ring.",
  pair_download: "Download the app", pair_download_text: "When it’s downloaded, open it. Android asks whether your browser may install apps: allow it. If Play Protect says it doesn’t know the app, choose More details, then Install anyway. It isn’t in the Play Store.",
  pair_connect: "Connect this phone", pair_connect_text: "Do this after the app is installed.", pair_type: "If nothing happens, open Edith Alert yourself and type this code:",
  pair_allow: "Turn on what it asks for", pair_allow_text: "The app lists a few switches, such as notifications and running in the background. Without them the phone can block the alarm.",
  on: "On", off: "Off", missing: "Missing", check_test: "Send a test", check_test_text: "Their phone rings for 12 seconds and says it’s only a test.", later: "Do this later",
  last_seen: "Last connected {time}", connected_now: "Connected now", phone_old_text: "This phone has the first version of the app. It still rings, but it can’t confirm, reply, or be told apart from a phone that’s off. To update it: remove the app, then use New code.",
  remove_phone: "Remove this phone", remove_phone_sure: "{name}’s phone will stop ringing straight away. To bring it back you’ll need a new code.",
  set_up_phone: "Set up {name}’s phone", google_off: "Alerts reach this phone only over its own connection, not through Google as a backup.",
  not_paired_yet: "Not set up yet", needs_fixing: "{n} to fix",

  // people
  people_text: "Everyone here can ring the family’s phones. Owners can also add and remove phones and people.",
  owner: "Owner", you: "you", invite: "Invite someone", invite_text: "Send this link to one person. It works once, for 24 hours, and signs them in without a password.",
  invite_owner: "Make them an owner too", make_link: "Make a link", link_ready: "Here’s the link", link_until: "Works once, until {time}.",
  new_link_for: "New sign-in link for {name}", make_owner: "Make an owner", stop_owner: "No longer an owner",
  remove_person: "Remove {name}", remove_person_sure: "{name} will be signed out everywhere and can’t send any more.",
  second_owner: "Tip: have two owners. If one loses their phone, the other can let them back in.",

  // you
  your_password: "Password", no_password: "You don’t have a password. If you sign out, or lose this device, you’ll need a new link from an owner.",
  set_password: "Set a password", change_password: "Change password", devices: "Where you’re signed in", this_device: "this device", sign_out: "Sign out", sign_out_there: "Sign out there",
  sign_out_here: "Sign out on this device", sign_out_sure: "You don’t have a password, so you’d need a new link to get back in.", add_device: "Use another device", add_device_text: "Open this link on your other phone or computer. It signs you in there. It works once, for 24 hours.",
  home_screen: "Put it on your home screen", home_ios: "In Safari, press Share, then Add to Home Screen. Open it from there and sign in once more; that copy keeps its own sign-in.", home_other: "In your browser’s menu, choose Add to Home screen or Install.",
  password_saved: "Password saved.",

  // family
  rename_family: "Family name", family_language: "Language on new phones", new_recovery: "Make a new recovery code", new_recovery_text: "The old one stops working.",
  old_password_on: "The old shared password still works for anyone who hasn’t opened the new site yet. Turn it off once everyone has.", old_password_off: "Turn off the old password", old_password_done: "The old shared password is off.",
  delete_family: "Delete this family", delete_family_text: "Every phone stops ringing, everyone is signed out, and all history is erased. This can’t be undone. Type the family’s name to confirm.", delete_for_good: "Delete it all",

  // history
  history_none: "Nothing sent yet.", older: "Show older", clear_history: "Erase the history", clear_history_sure: "This erases past alerts for the whole family.", history_text: "Kept for 90 days.",
  from: "From {name}", with_voice: "with a voice message",

  // looks
  look_color: "Color", color_orange: "Orange", color_red: "Red", color_pink: "Pink", color_blue: "Blue", color_teal: "Teal", color_green: "Green", color_yellow: "Yellow", color_black: "Black",
  look_bg: "Background", bg_light: "Light", bg_dark: "Dark", bg_full: "Full color", look_shape: "Button shape", shape_round: "Round", shape_soft: "Soft square", shape_square: "Square",
  look_style: "Button style", style_raised: "Raised", style_colored: "Colored", style_flat: "Flat", style_outline: "Outline",
  look_wait: "Waiting animation", wait_chase: "Chase", wait_fill: "Fill up", wait_ripples: "Ripples", wait_sparkle: "Sparkle",
  look_lights: "Lights", lights_dashes: "Dashes", lights_dots: "Dots", lights_line: "Solid line",
  look_font: "Lettering", font_normal: "Normal", font_rounded: "Round", font_newspaper: "Newspaper", font_typewriter: "Typewriter",
  look_talk: "Messages while you wait", talk_funny: "Funny", talk_dramatic: "Dramatic", talk_football: "Football match", talk_plain: "Plain",
  text_normal: "Normal", text_large: "Large", text_largest: "Largest", surprise: "Surprise me", preview_hint: "Pressing the button here only shows how it moves. It sends nothing.", text_size: "Text size", language: "Language", phone_order: "Order of phones", up: "Move {name} up", down: "Move {name} down",
  quick_edit: "Quick messages", quick_new: "New message", add: "Add",
 
 
 

  // when the server says no
  wrong_sign_in: "That didn’t match. Check the family code, your name and the password.", wrong_recovery: "That didn’t match. Check the family code and the recovery code.",
  too_many_tries: "Too many tries. Wait {minutes} and try again. Devices already signed in still work.", minutes: { one: "a minute", other: "{n} minutes" },
  password_short: "Use at least 8 characters.", password_long: "That’s too long. Use 200 characters or fewer.", password_common: "That one’s too easy to guess. Pick something else.", wrong_password: "That’s not your current password.",
  family_name_needed: "Type a family name.", name_needed: "Type a name.", name_taken: "Someone in the family already has that name.", phone_name_taken: "Another phone already has that name.",
  too_many_phones: "A family can have 30 phones.", too_many_members: "A family can have 30 people.", last_owner: "A family needs at least one owner. Make someone else an owner first.",
  name_mismatch: "That isn’t the family’s name.", has_owner: "This family already has an owner.", not_set_up: "The server isn’t set up yet.", demo_only: "Not in the practice page.", family_exists: "Try that again.", message_long: "That message is too long.",
  unreached: "No answer. Check your internet and try again.",
});

Object.assign(WORDS.ar, {
  what_it_is: "يرنّ على هواتف أندرويد لعائلتك، حتى وهي صامتة.",
  iphone_note: "يمكن لأجهزة آيفون الإرسال، لكنها لا ترنّ بعد.",
  not_911: "هذا لا يغني عن خدمات الطوارئ. إذا كانت حياة أحد في خطر فاتصل بها أولاً.",
  create_family: "أنشئ عائلة", sign_in: "تسجيل الدخول", invited: "وصلتك دعوة؟ افتح الرابط الذي أُرسل إليك.",
  expired: "سُجّل خروجك من هذا الجهاز. سجّل الدخول مجدداً، أو اطلب رابطاً جديداً من المالك.",
  family_name: "اسم العائلة", family_name_hint: "يظهر على كل هاتف، مثل «الراشد».",
  your_name: "اسمك", your_name_hint: "تعرض الهواتف اسم من أرسل التنبيه.",
  password: "كلمة المرور", password_hint: "8 أحرف على الأقل.", new_password: "كلمة المرور الجديدة", current_password: "كلمة المرور الحالية",
  show: "إظهار", hide: "إخفاء", family_code: "رمز العائلة", family_code_hint: "10 أحرف وأرقام. تجده مع رمز الاسترداد، وعلى أي جهاز مسجّل الدخول ضمن «أنت وأجهزتك».",
  forgot: "نسيت كلمة المرور؟", recover_title: "استخدم رمز الاسترداد", recovery_code: "رمز الاسترداد",
  recover_hint: "الأحرف والأرقام العشرون التي حفظتها عند إنشاء العائلة. تعطي المالك الأول كلمة مرور جديدة. ويمكن لغيره طلب رابط جديد من المالك.",
  recover: "احفظ كلمة المرور الجديدة", continue: "متابعة",

  keep_this: "احفظ هذه في مكان آمن", keep_why: "إذا نسيت كلمة المرور فهذه هي الطريقة الوحيدة للعودة. لا يستطيع أحد البحث عنها لك.",
  print: "طباعة", kept: "كتبتها عندي", old_code_dead: "أي رمز استرداد سابق لم يعد يعمل.",

  join_title: "انضم إلى {family}", join_text: "ستتمكن من الرنين على هواتف هذه العائلة من هذا الجهاز.", join: "انضم",
  welcome_back: "تسجيل الدخول باسم {name}", link_used: "انتهت صلاحية هذا الرابط أو استُخدم من قبل. اطلب رابطاً جديداً.",
  link_bad: "الرابط غير مكتمل. اطلبه مرة أخرى وافتحه كاملاً.",

  claim_title: "من يدير هذه العائلة؟", claim_text: "أصبح لكل عائلة مالك يضيف الهواتف والأشخاص ويزيلهم. اختر هذا فقط إن كنت أنت.",
  claim: "أنا أديرها", claim_not: "شخص آخر", claim_password: "اختر كلمة مرور لك. تبقى كلمة المرور المشتركة القديمة تعمل للآخرين حتى توقفها.",
  claim_banner: "ليس لهذه العائلة مالك بعد.",

  phones_none: "لا توجد هواتف بعد.", add_phone: "أضف هاتفاً", phone_name: "هاتف من هذا؟", phone_name_hint: "اسم تعرفه، مثل «جدتي».",
  phone_iphone: "يجب أن يكون هاتف أندرويد. أجهزة آيفون لا ترنّ بعد.", get_code: "احصل على رمز",
  scan: "على هاتف {name}، وجّه الكاميرا إلى هذا", or_type: "أو افتح {link} على ذلك الهاتف واكتب هذا الرمز:",
  code_runs_out: "يعمل الرمز مرة واحدة حتى {time}.", code_ran_out: "انتهت صلاحية هذا الرمز.", new_code: "رمز جديد", send_link: "أرسل الرابط بدلاً من ذلك",
  waiting_phone: "بانتظار هاتف {name}", connected_phone: "هاتف {name} متصل.",
  last_checks: "بعض الإعدادات على هاتف {name}", last_checks_text: "في التطبيق على ذلك الهاتف، اضغط «فعّل» بجانب كل إعداد ناقص. تتحدث هذه القائمة تلقائياً.",
  h_notifications: "الإشعارات", h_battery: "العمل في الخلفية", h_fullscreen: "الظهور فوق شاشة القفل", h_dnd: "الرنين أثناء «عدم الإزعاج»", h_alarms: "المنبّهات والتذكيرات", h_updates: "التحديث تلقائياً",
  why_notifications: "من دونها يخفي أندرويد التنبيه.", why_battery: "من دونه يوقف الهاتف التطبيق وتصل التنبيهات متأخرة أو لا تصل.", why_fullscreen: "من دونه عليهم فتح القفل لمعرفة من يحتاجهم.", why_dnd: "من دونه قد يُسكته وضع «عدم الإزعاج».", why_alarms: "طريقة ثانية للرنين إذا منع أندرويد الأولى.", why_updates: "تُثبَّت الإصدارات الجديدة تلقائياً.",
  autostart: "في هواتف {maker} مفتاح إضافي لا نستطيع رؤيته من هنا. من إعدادات الهاتف افتح التطبيقات ثم Edith Alert: فعّل التشغيل التلقائي واجعل البطارية بلا قيود. إن تركته فقد يتوقف التنبيه بعد إعادة تشغيل الهاتف.",
  checks_fine: "هذا الهاتف مجهّز كما يجب.",
  pair_title: "اجعل هذا الهاتف يرنّ لعائلتك", pair_iphone: "هذا آيفون أو آيباد، وهذه الأجهزة لا ترنّ بعد. تحتاج إلى هاتف أندرويد. يمكنك مع ذلك إرسال التنبيهات من هنا: اطلب رابط دعوة من مالك العائلة.",
  pair_elsewhere: "افتح هذه الصفحة على هاتف أندرويد الذي تريده أن يرنّ.",
  pair_download: "نزّل التطبيق", pair_download_text: "بعد التنزيل افتح الملف. يسألك أندرويد هل يُسمح للمتصفح بتثبيت التطبيقات: اسمح بذلك. وإذا قال Play Protect إنه لا يعرف التطبيق فاختر «مزيد من التفاصيل» ثم «التثبيت على أي حال». فالتطبيق ليس في متجر Play.",
  pair_connect: "اربط هذا الهاتف", pair_connect_text: "افعل هذا بعد تثبيت التطبيق.", pair_type: "إذا لم يحدث شيء فافتح Edith Alert بنفسك واكتب هذا الرمز:",
  pair_allow: "فعّل ما يطلبه", pair_allow_text: "يعرض التطبيق بعض الإعدادات مثل الإشعارات والعمل في الخلفية. من دونها قد يمنع الهاتف التنبيه.",
  on: "مفعّل", off: "متوقف", missing: "ناقص", check_test: "أرسل تجربة", check_test_text: "يرنّ هاتفهم 12 ثانية ويقول إنها مجرد تجربة.", later: "لاحقاً",
  last_seen: "آخر اتصال {time}", connected_now: "متصل الآن", phone_old_text: "على هذا الهاتف النسخة الأولى من التطبيق. ما زال يرنّ، لكنه لا يستطيع التأكيد أو الرد، ولا يمكن تمييزه عن هاتف مغلق. لتحديثه: احذف التطبيق ثم استخدم «رمز جديد».",
  remove_phone: "أزل هذا الهاتف", remove_phone_sure: "سيتوقف هاتف {name} عن الرنين فوراً. ولإعادته ستحتاج إلى رمز جديد.",
  set_up_phone: "جهّز هاتف {name}", google_off: "تصل التنبيهات إلى هذا الهاتف عبر اتصاله المباشر فقط، من دون Google كطريق احتياطي.",
  not_paired_yet: "لم يُجهَّز بعد", needs_fixing: { one: "إعداد ناقص", two: "إعدادان ناقصان", few: "{n} إعدادات ناقصة", other: "{n} إعداداً ناقصاً" },

  people_text: "كل من هنا يمكنه الرنين على هواتف العائلة. ويمكن للمالكين أيضاً إضافة الهواتف والأشخاص وإزالتهم.",
  owner: "مالك", you: "أنت", invite: "ادعُ شخصاً", invite_text: "أرسل هذا الرابط إلى شخص واحد. يعمل مرة واحدة خلال 24 ساعة ويسجّل دخوله من دون كلمة مرور.",
  invite_owner: "اجعله مالكاً أيضاً", make_link: "أنشئ رابطاً", link_ready: "هذا هو الرابط", link_until: "يعمل مرة واحدة حتى {time}.",
  new_link_for: "رابط دخول جديد لـ {name}", make_owner: "اجعله مالكاً", stop_owner: "لم يعد مالكاً",
  remove_person: "أزل {name}", remove_person_sure: "سيُسجَّل خروج {name} من كل الأجهزة ولن يستطيع الإرسال.",
  second_owner: "نصيحة: اجعل للعائلة مالكَين. إذا فقد أحدهما هاتفه أدخله الآخر.",

  your_password: "كلمة المرور", no_password: "ليست لديك كلمة مرور. إذا سجّلت الخروج أو فقدت هذا الجهاز فستحتاج إلى رابط جديد من المالك.",
  set_password: "ضع كلمة مرور", change_password: "غيّر كلمة المرور", devices: "أين سجّلت الدخول", this_device: "هذا الجهاز", sign_out: "تسجيل الخروج", sign_out_there: "سجّل الخروج هناك",
  sign_out_here: "سجّل الخروج من هذا الجهاز", sign_out_sure: "ليست لديك كلمة مرور، وستحتاج إلى رابط جديد للعودة.", add_device: "استخدم جهازاً آخر", add_device_text: "افتح هذا الرابط على هاتفك أو حاسوبك الآخر ليسجّل دخولك هناك. يعمل مرة واحدة خلال 24 ساعة.",
  home_screen: "ضعه على الشاشة الرئيسية", home_ios: "في سفاري اضغط «مشاركة» ثم «إضافة إلى الشاشة الرئيسية». افتحه من هناك وسجّل الدخول مرة أخرى، فلتلك النسخة دخول خاص بها.", home_other: "من قائمة المتصفح اختر «إضافة إلى الشاشة الرئيسية» أو «تثبيت».",
  password_saved: "حُفظت كلمة المرور.",

  rename_family: "اسم العائلة", family_language: "لغة الهواتف الجديدة", new_recovery: "أنشئ رمز استرداد جديداً", new_recovery_text: "يتوقف الرمز القديم عن العمل.",
  old_password_on: "ما زالت كلمة المرور المشتركة القديمة تعمل لمن لم يفتح الموقع الجديد بعد. أوقفها بعد أن يفتحه الجميع.", old_password_off: "أوقف كلمة المرور القديمة", old_password_done: "كلمة المرور المشتركة القديمة متوقفة.",
  delete_family: "احذف هذه العائلة", delete_family_text: "تتوقف كل الهواتف عن الرنين، ويُسجَّل خروج الجميع، ويُمحى السجل كله. لا يمكن التراجع. اكتب اسم العائلة للتأكيد.", delete_for_good: "احذف كل شيء",

  history_none: "لم يُرسل شيء بعد.", older: "اعرض الأقدم", clear_history: "امحُ السجل", clear_history_sure: "يمحو هذا التنبيهات السابقة للعائلة كلها.", history_text: "يُحفظ 90 يوماً.",
  from: "من {name}", with_voice: "مع رسالة صوتية",

  look_color: "اللون", color_orange: "برتقالي", color_red: "أحمر", color_pink: "وردي", color_blue: "أزرق", color_teal: "فيروزي", color_green: "أخضر", color_yellow: "أصفر", color_black: "أسود",
  look_bg: "الخلفية", bg_light: "فاتحة", bg_dark: "داكنة", bg_full: "ملوّنة بالكامل", look_shape: "شكل الزر", shape_round: "دائري", shape_soft: "مربع ناعم", shape_square: "مربع",
  look_style: "نمط الزر", style_raised: "بارز", style_colored: "ملوّن", style_flat: "مسطّح", style_outline: "إطار فقط",
  look_wait: "حركة الانتظار", wait_chase: "مطاردة", wait_fill: "امتلاء", wait_ripples: "تموّج", wait_sparkle: "تلألؤ",
  look_lights: "الأضواء", lights_dashes: "شرطات", lights_dots: "نقاط", lights_line: "خط متصل",
  look_font: "الخط", font_normal: "عادي", font_rounded: "مستدير", font_newspaper: "صحيفة", font_typewriter: "آلة كاتبة",
  look_talk: "الرسائل أثناء الانتظار", talk_funny: "مضحكة", talk_dramatic: "درامية", talk_football: "مباراة كرة قدم", talk_plain: "عادية",
  text_normal: "عادي", text_large: "كبير", text_largest: "الأكبر", surprise: "فاجئني", preview_hint: "الضغط على الزر هنا يعرض الحركة فقط ولا يرسل شيئاً.", text_size: "حجم النص", language: "اللغة", phone_order: "ترتيب الهواتف", up: "حرّك {name} إلى الأعلى", down: "حرّك {name} إلى الأسفل",
  quick_edit: "رسائل سريعة", quick_new: "رسالة جديدة", add: "أضف",
 
 
 

  wrong_sign_in: "البيانات غير متطابقة. تحقق من رمز العائلة واسمك وكلمة المرور.", wrong_recovery: "غير متطابق. تحقق من رمز العائلة ورمز الاسترداد.",
  too_many_tries: "محاولات كثيرة. انتظر {minutes} ثم حاول مجدداً. الأجهزة المسجّلة تعمل كالمعتاد.", minutes: { one: "دقيقة", two: "دقيقتين", few: "{n} دقائق", other: "{n} دقيقة" },
  password_short: "استخدم 8 أحرف على الأقل.", password_long: "طويلة جداً. استخدم 200 حرف أو أقل.", password_common: "سهلة التخمين. اختر غيرها.", wrong_password: "هذه ليست كلمة مرورك الحالية.",
  family_name_needed: "اكتب اسم العائلة.", name_needed: "اكتب اسماً.", name_taken: "يوجد شخص بهذا الاسم في العائلة.", phone_name_taken: "يوجد هاتف آخر بهذا الاسم.",
  too_many_phones: "الحد الأقصى 30 هاتفاً للعائلة.", too_many_members: "الحد الأقصى 30 شخصاً للعائلة.", last_owner: "تحتاج العائلة إلى مالك واحد على الأقل. اجعل شخصاً آخر مالكاً أولاً.",
  name_mismatch: "هذا ليس اسم العائلة.", has_owner: "لهذه العائلة مالك بالفعل.", not_set_up: "لم يُجهَّز الخادم بعد.", demo_only: "غير متاح في صفحة التجربة.", family_exists: "حاول مرة أخرى.", message_long: "الرسالة طويلة جداً.",
  unreached: "لا رد. تحقق من الإنترنت وحاول مرة أخرى.",
});
