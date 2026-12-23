# The app's signing key

Android installs an update only if it's signed with the same key as the app already on the phone.

**The old key is gone.** It lived in GitHub's temporary cache, which had already deleted it (checked 22 December 2026).
It can't be recovered from an installed app. So each phone needs **one** reinstall, and never again after that.

## Once: make the permanent key (5 minutes, on your PC)

You need Node.js and Git for Windows, which you already used to put the site online.

```powershell
cd C:\Users\Admin\edith-new
git pull
node alert-system/android/scripts/make-signing-key.mjs
```

It makes the key in `C:\Users\Admin\EdithAlert-signing-key`, then walks you through pasting two secrets into GitHub:
`SIGNING_KEYSTORE_B64` and `SIGNING_PASSWORD`.

**Then back up that folder**, for example on a USB stick. GitHub never shows a secret again. If the folder and GitHub's
copy are both lost, every phone needs another reinstall.

Finish with the three `git` commands it prints. They save the key's public fingerprint in the repo, and releases signed
with any other key are refused.

## Each time: release a new version

```powershell
git tag receiver-v2.0
git push origin receiver-v2.0
```

About 3 minutes later the app is at
<https://github.com/IZUMI-CODER/Project-edith/releases/download/receiver-app/EdithAlert.apk>. Phones on version 2.0 or
newer pick it up by themselves within 6 hours. Use a higher number every time.

Ordinary pushes never reach a phone. They only test and compile.

## Once per phone: the reinstall (3 minutes each)

Do this **after** the new site is live and the first `receiver-v` release exists. Until then the old app keeps ringing,
so there's no hurry and phones can be done on different days.

1. On the site, tap the name at the top, then **Edit** next to the maid, then **New code**. Leave that screen open.
2. On the phone: hold the Edith Alert icon and tap **Uninstall**. From here until step 5 this phone can't ring.
3. Scan the QR code on the site with the phone's camera and tap **Download the app**. Install it.
4. Go back to the page and tap **Connect this phone**, or type the 8-letter code into the app.
5. In the app, press **Turn on** next to each switch until none are left.
6. On the site, open that phone and press **Send a test**. It should ring and show **Ringing**.
