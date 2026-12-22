# Edith Alert: audit and plan

> Written before the work started. "Today" here means the first version, which is still what's online
> until the new one is deployed. The [README](../README.md) describes the new one.

Audited at `dc08ad8`. The live site serves the same page as that commit.

## How it works today

```
browser ──/api/send──► Worker ──┬─► AlertHub (one Durable Object) ──WebSocket──► phone
 shared password                └─► Firebase topic ───────────────push────────► phone
```

- A phone's code is `HMAC(CODE_SECRET, name)`. Its Firebase topic and its WebSocket tag are both a hash of that code.
- One Durable Object holds every phone's socket and pings all of them every 30 seconds. That steady traffic is
  what keeps the `BOBO_EXT` extender from cutting the line.
- The phone rings on whichever copy arrives first and ignores the second.

## Where the brief and the code differ

| Brief | Code |
|---|---|
| "There is no database" | Almost. The Durable Object already stores voice recordings. |
| "Codes are calculated from the person's name" | Yes, **only** the name. Two families with a "Dad" would share one code, so each could ring the other's phone. |
| "The key is kept in GitHub's Actions cache" | Yes, and its password is written in this public repo. |
| "Works today" | Alerts do. The last voice-message fix was never confirmed on the ZTE phone. |

## Risks, worst first

1. **Every push to the Android folder is a release.** Phones check for updates every 6 hours, so an unfinished commit
   goes straight to family phones.
2. **The signing key is probably gone.** GitHub deletes caches unused for 7 days, and the last build was 28 October.
   Installed phones would refuse the next build.
3. **Families can't be separated.** See the shared "Dad" code above. There is one password for everyone.
4. **Nothing limits password guesses.** The site address is in the public repo.
5. **iPhones quietly sign senders out.** The password is kept in browser storage, which Safari erases after 7 days
   without a visit. An occasional sender finds out during an emergency.
6. **"Sent" is all we know.** Phones never report back, and "connected" can be a line that died a moment ago.
7. **A code can't be cancelled.** Codes never expire, work on any number of phones, and can't be revoked.
8. **The app and site must change separately.** Phones update days apart or not at all, so the server has to serve
   old and new versions together.

## Target design

```
browser ──session cookie──► Worker ──► Family (one Durable Object per family, own SQLite)
                                          │  members, devices, phones, alerts, voice
                                          ├─► AlertHub ──WebSocket──► phones   (route 1)
                                          └─► Firebase ──push───────► phones   (route 2)
phones ──received / ringing / dismissed / reply──► AlertHub or HTTPS ──► Family ──► open browsers
```

- **One Durable Object per family.** Each has its own private SQLite database. There is no shared table to query
  wrongly, so one family's data isn't reachable from another's code path.
- **AlertHub stays a single object, for all families.** One object pinging everyone costs 2,880 free-tier requests a
  day in total. A pinger per family would cost that *each* and hit the daily limit at about 34 families.
- **The two routes stay independent.** Either one failing, or history failing to save, never stops the other.
- **Phones get their own random key** at pairing. Removing a phone deletes the key and closes its line at once.
- **Senders are people, not a shared password.** Each has a name and password. Each device gets its own long-lived
  sign-in in a server-set cookie, which Safari doesn't erase.

### Decisions

| Question | Choice | Why |
|---|---|---|
| Storage | SQLite in Durable Objects | Free, already in use, isolates families physically. |
| Joining a family | One-time link from the owner | Nobody types a family password. |
| Signing in | Family code + name + password | No email needed or collected. The family code is random, so an outsider has nothing to guess against. |
| Wrong guesses | Slowed per connection and per family. Known devices have a separate allowance, and signed-in devices skip the check | An attacker can delay strangers, never a family member who is already in. |
| Recovery | A printed recovery code, a second owner, or a sign-in link from another device | Works with no email provider. |
| Pairing code | 8 random characters, one use, 30 minutes, or scan a QR code | Long enough to install the app first. |
| Accidental emergencies | Two different taps: lift the cover, then press | No delay on a real one, and it works with a keyboard and screen reader. Holding a button fails for shaky hands. |
| Passkeys | Later, after a custom domain | They're tied to the web address and would break if it changes. |

## Paired phones: what happens to them

- **Phones on the current app keep ringing**, on both routes, with nothing to do. Their old codes stay valid for
  receiving, inside your family only.
- **They can't report "ringing"**, so the site says "Old app, can't confirm" instead of guessing.
- **To get the new features each phone needs one reinstall and one new code**, because of the lost key. The steps are in
  [SIGNING.md](SIGNING.md). Do it whenever it suits; there is no deadline.
- **Senders stay signed in.** The first visit swaps the old shared password for a personal sign-in.

## Order

1. Stop automatic releases. Move signing to GitHub Secrets.
2. Family spaces, sign-in, pairing, removal, shared phone list, private voice messages.
3. Live status, two levels, replies, test mode, history. Android receiver changes.
4. The four interfaces.
5. First-time setup and the privacy page.

Every step lands on the side branch. Going live, merging, deleting and ringing a real phone all wait for the owner's yes.

## Limits to know about

- Free tier: 100,000 requests a day across all families. A phone uses roughly 10 to 50, a sender visit about 5. Someone
  flooding the site could use the quota up. Only a custom domain with Cloudflare's firewall rules fixes that.
- iPhones can send but not receive.
