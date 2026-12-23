# Edith Alert

Press a button on a website and the chosen Android phones ring, even on silent, until someone
answers. Each family has its own private space. Senders can use an iPhone, an Android phone or a
computer. Only Android phones can ring.

It doesn't replace calling the emergency services: a phone can be off, out of battery or offline.

```
Sender's browser ──► Cloudflare Worker ──┬─► direct line (WebSocket) ──► Edith Alert app
                     one space per family └─► Google push (FCM) ───────►  rings on whichever
                                                                          copy arrives first
```

## Using it

1. Open the site and choose **Get started**. Write down the sign-in code and recovery code.
2. **Add maid**, type their name, and type the code into the app on their phone. No app there yet? Scan the
   QR code below it with that phone, tap **Download the app**, then
   **Connect this phone**. The code works once and runs out after 30 minutes.
3. Turn on the switches the app lists. The site shows which ones are still missing.
4. **Send a test.** It says it's a test on both ends.

To send from another device, open **Menu → Your account → Use another device** and open the link there.

**One button, one kind of alert.** Press **Alert** and the phone rings, even on silent, for up to 5
minutes. The only button on that phone is **On my way**; answering is the only way to silence it
there. The sender can cancel. Tap the name to tick one
maid, several or all of them, to edit one, or to add another.

**The microphone** is under the button: tap it, speak, press Send. The pencil next to it is for typing.

**Stats** (in the menu) show how often each maid is alerted, how fast they answer, and when.

**Settings** change the colors, background, pattern, shape, style, lights, waiting animation, lettering and the
messages shown while waiting. They're saved with the person, so they follow them between devices.
The fun messages follow what has really happened, and problems are always said plainly. `/demo` shows
it all with a pretend family and sends nothing.

**What the statuses mean.** "Ringing" appears only after the phone reports that sound is coming out.
A phone that stays quiet is shown as "No answer from the phone", with a way to try again.

## How an alert travels

- **Direct line.** The app keeps a connection open to the site, which pings it every 30 seconds.
  A phone that lost its connection gets what it missed when it reconnects: an alert for up to 5
  minutes, a test for 2.
- **Google push.** Sent at the same time. Neither route waits for the other, and the phone ignores
  the second copy.
- **Voice messages** (up to 30 seconds) are fetched by the phone from the site, never through Google,
  and are deleted after 15 minutes.

What is stored, and for how long, is on the site's `/privacy` page.

## Phones on the first version of the app

They keep ringing. They can't confirm, so the site says "sent" and never "ringing". Everyone who was
signed in on the first site is signed in on the new one. Everyone in a family is equal: anyone can add and remove phones and people.
Moving a phone to the new app means removing the old app once, because the old signing key is gone:
see [docs/SIGNING.md](docs/SIGNING.md).

## Folders

| Folder | What's in it |
| --- | --- |
| `worker/src` | The server: `family.js` (one per family), `hub.js` (direct lines), `lobby.js` (pairing codes, limits) |
| `worker/public` | The site. No build step. `app/core` is the shared logic, `app/faces` the button screen, `app/office` the setup and settings |
| `worker/rollback` | The first version of the site, ready to put back with `npm run rollback` |
| `android` | The app that rings |
| `docs` | [PLAN.md](docs/PLAN.md) and [SIGNING.md](docs/SIGNING.md) |

## Development

```bash
cd alert-system/worker
npm install
npm test                          # server and site, in Cloudflare's own runtime
npm run setup-local               # makes up secrets for your own computer
npm run dev                       # http://localhost:8787

cd ../android
./gradlew testDebugUnitTest
```

GitHub runs the matching tests whenever the server, the site or the app changes. It publishes an app
only for a tag named `receiver-v…`, and only once the signing key is set up as in
[docs/SIGNING.md](docs/SIGNING.md).

## Putting it online

```bash
cd alert-system/worker
npx wrangler login
npx wrangler deploy
```

The server needs these secrets, set once with `npx wrangler secret put NAME`:

| Secret | What it is |
| --- | --- |
| `CODE_SECRET` | A long random text. **Never change it**: every phone and family depends on it |
| `FCM_SERVICE_ACCOUNT` | The Firebase service account file, for Google push |
| `SEND_PASSWORD` | The first site's password. Only needed until its senders have moved over |

It all fits Cloudflare's and Firebase's free plans. The address the app connects to is
`edith.serverUrl` in `android/gradle.properties`.
