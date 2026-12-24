---
title: "How Spotify works: what happens in the quarter-second after you press play"
date: 2026-11-25
excerpt: The song in your ears was never sent as a stream. Here's how Spotify finds the right file, gets audio playing in under a second, counts your plays for royalties and works out what you want to hear next, plus a small TypeScript sketch of the core ideas.
tags: [System Design, Architecture, Streaming]
---

In my [UPI post](/blog/how-upi-works), the hard part was making sure money moves exactly once. Spotify's hard part sounds simpler and isn't: **press play, hear music, right now**, for more than 700 million people across phones, laptops, cars, TVs and smart speakers, from a catalogue of over 100 million tracks.

I wanted to know what actually happens between tapping a song and hearing the first note. So I did what I did for UPI: worked through it as a backend developer would, using Spotify's engineering blog, its published research and what you can see the app doing. Spotify doesn't publish every detail, so treat the code here as a sketch of the idea, not Spotify's code.

## The idea in one sentence

**Spotify doesn't stream music, it downloads small encrypted files very fast and very early, so that playback almost never has to wait for the network.**

Everything else, from the CDN to the cache to "Discover Weekly", is built around that idea or around the data it produces.

## Who's involved

Every play touches roughly five pieces:

| Piece | What it does |
| --- | --- |
| **The client** | The app on your phone, desktop, car or speaker. It plays audio, keeps a cache and logs everything you do |
| **Backend services** | Hundreds of small services: search, metadata, playlists, licensing, the home page, ads, and more |
| **Storage and CDN** | Pre-encoded audio files, spread across content delivery networks close to you |
| **Event pipeline** | Collects every play, skip, search and save from every device |
| **Recommendation systems** | Turn those events into your home page, Discover Weekly, Daylist, radio and DJ |

The line that matters most is **the CDN**. When you hear a song, the audio almost never comes from "Spotify's servers" in the way you might imagine. It comes from a cache server near you, or from your own device.

## Pressing play, step by step

Here's what happens when you tap a song you haven't played before:

```text
You tap a track
   │
   ▼
Client ──1──► Metadata service:  "what is track 4uLU6hMC...?"  → title, artist, file ids
   │
   ├──2──► Playback / licensing: "can this user play this here?" → yes, plus which files
   │
   ├──3──► Key service:          "give me the key for this file" → decryption key
   │
   ├──4──► CDN:                  "send me bytes 0–N of file abc123" → first chunk, encrypted
   │
   └──5──► Decrypt, decode, play. Keep downloading the rest in the background
```

1. **Metadata.** Every track has an id (the `4uLU6hMC...` bit in a Spotify link). The client asks for its metadata: title, artists, album, duration and a list of **audio files**, one per format and quality.
2. **Can you play it?** Licensing is per country, per label and sometimes per account type. A track can be in the catalogue and still not be playable for you. This check decides which files you're allowed.
3. **The key.** Audio files are stored **encrypted**. The client asks the backend for that file's key. This is the DRM part: the file on the CDN is useless without it.
4. **The bytes.** The client requests the file from a CDN using normal HTTP range requests, starting with the first chunk.
5. **Play.** As soon as there's enough audio decoded to start, it starts. The rest of the file keeps downloading while you listen.

None of those steps is unusual on its own. What makes Spotify feel instant is how often it **skips** them.

### Each song is encoded ahead of time

When a label delivers a track, Spotify encodes it into several files up front, one per quality level:

| Setting | Roughly |
| --- | --- |
| Low | 24 kbps |
| Normal | 96 kbps |
| High | 160 kbps |
| Very high | 320 kbps |
| Lossless (Premium) | FLAC, up to 24-bit / 44.1 kHz |

The classic formats are Ogg Vorbis in the apps and AAC on the web, with FLAC added for lossless in 2025. Encoding once and serving the same file millions of times is far cheaper than transcoding on demand. The client just picks a file id based on your settings and your connection.

A 320 kbps, 3½-minute song is about 8 MB. That's small enough that the client can fetch the whole thing far faster than you can listen to it.

## How it starts so fast

Spotify's original 2010 research paper on its streaming system ([Kreitz and Niemelä](https://ieeexplore.ieee.org/document/5569963)) reported a **median time to start playback of about 265 ms**. Back then, a little over half of all audio played came from the listener's own cache. Several tricks get it there.

### 1. The cache does most of the work

People replay the same songs constantly. The client keeps an encrypted cache of recently played audio on disk, so a song you've played this week often needs no network at all, just the key, which the client may already have too.

### 2. Prefetch the next track

While a song is playing, the client already knows what's next in the queue. Near the end of the current track, it starts downloading the next one. By the time the song changes, the start of the next file is already on your device. That's why skipping forward in a playlist feels instant, and why jumping to a random song deep in search results sometimes takes a beat longer.

### 3. Fetch the start first

The client asks for the first chunk with a range request, so it can start playing before the rest arrives. If you seek to the middle, it asks for that range instead. There's no need to wait for a whole file.

### 4. Get the bytes from nearby

Audio files are served from CDNs, with copies in data centres close to users. The first few hundred kilobytes travel a short distance, over a connection the client often already has open.

### The peer-to-peer years

Here's the part that surprised me. From launch until 2014, **Spotify's desktop app was also a peer-to-peer network**. If someone near you had a song cached, your client could fetch chunks from their computer instead of Spotify's servers. The 2010 paper describes most of the non-cached audio coming from peers rather than Spotify.

It was a clever way to deliver music cheaply when bandwidth was expensive. Spotify phased it out in 2014. By then CDNs were cheap, most listening had moved to phones (where nobody wants their battery and data plan used to serve strangers) and running its own servers gave Spotify more control. The core idea stayed the same: **get the bytes from wherever is closest, and start before you have all of them.**

## Offline and DRM

Downloading a playlist for offline use is the same cache, made permanent. The files are still encrypted, and the keys are tied to your account and device. That's why you can't copy a downloaded song out of the app and play it elsewhere, and why the app asks you to go online at least once every 30 days to keep downloads working: it's checking you're still allowed to have those keys.

## Your phone is just a remote: Spotify Connect

When you play on a speaker or TV from your phone, the phone **doesn't stream the audio to it**. Both devices are logged into your account and connected to Spotify's backend. The phone sends commands ("play this track from 1:12") and the speaker fetches the audio from the CDN itself.

```text
Phone ──"play track X at 1:12"──► Spotify backend ──► Speaker
                                                        │
                                                        └──► CDN: fetch audio directly
```

That's why you can leave the house with your phone and the music at home keeps playing. The phone was only ever a remote control.

## Every tap is an event

Every play, pause, skip, seek, search, like and playlist add becomes an **event** sent from the client. Across hundreds of millions of devices, that's an enormous stream of data, and it does two very different jobs.

### Job 1: paying artists

Royalties come from play counts, so play counts have to be right. On Spotify, **a play counts as a stream once you've listened for 30 seconds**. Since 2024, a track also needs at least 1,000 streams in the previous 12 months before it earns royalties at all.

That means the client can't just say "I played this". It reports what was actually heard, and the backend has to dedupe retries, spot bots and fake streams, and handle plays that happened offline and were reported days later.

### Job 2: learning what you like

The same events feed the recommendation systems. A skip in the first few seconds says one thing, a replay says another and adding a song to your own playlist says a lot.

Spotify has written about moving its event delivery from a self-run Kafka setup to Google Cloud Pub/Sub as part of its move to Google Cloud between 2016 and 2018 ([Spotify engineering blog](https://engineering.atspotify.com/2016/02/spotifys-event-delivery-the-road-to-the-cloud-part-i)). The design lesson is the same as UPI's: an event can arrive twice, late or out of order, so everything downstream has to cope with that.

## How it knows what you want to hear

Discover Weekly launched in 2015 and became the feature people talked about. The recommendation systems behind it, and behind the home page, radio and Daylist, mix three kinds of signal.

### 1. People who listen like you (collaborative filtering)

Picture a huge table: every user down the side, every track across the top and a number for how much each user listens to each track. Most of it is empty. **Collaborative filtering** fills in the blanks: if lots of people who love tracks A, B and C also love D, and you love A, B and C, you'll probably like D.

In practice, each user and each track becomes a list of numbers (an **embedding**), learned so that users end up close to the tracks they play. Recommending is then "find tracks close to this user". Spotify open-sourced libraries for exactly that kind of nearest-neighbour search: Annoy, and later Voyager.

### 2. What people say about it (text)

Playlists are a goldmine. If thousands of people put a track in playlists called "late night drive", that track is probably a late-night-drive song. Spotify also looks at text about music from around the web: reviews, articles and blogs. That gives meaning to tracks that don't have much listening data yet.

### 3. What it sounds like (audio)

A brand-new song from an unknown artist has no listeners and no playlists. That's the **cold start** problem. Models that analyse the audio itself (tempo, energy, instruments, mood) can still place it near songs that sound similar, so it can be recommended before anyone has played it.

### Then a ranking layer on top

Those signals produce candidates. Another layer decides what actually goes on your home page and in what order, and it's built to **explore** as well as exploit. If it only showed you what it was sure you'd like, it would never learn anything new about you. So it occasionally tries something less certain and watches what you do. Spotify has published research on using bandit algorithms for exactly this trade-off.

Newer features like the AI DJ add a generated voice and an LLM that writes the commentary, but underneath they're still picking tracks with the same kind of systems.

## The core ideas in code

If I were building a tiny version of the player, it would look something like this. Again, a sketch, not Spotify's code:

```ts:mini-spotify/player.ts
type Quality = 'low' | 'normal' | 'high' | 'very_high';

const CHUNK = 128 * 1024; // fetch the start first, the rest in the background
const PREFETCH_AT = 0.85;  // start fetching the next track at 85% through this one

export async function play(trackId: string, quality: Quality) {
  // 1–2. Metadata and licensing: which file are we allowed to play?
  const { files } = await api.getTrack(trackId);
  const file = files.find(f => f.quality === quality) ?? files[0];

  // Cache first: a replayed song needs no audio from the network at all.
  let audio = await cache.get(file.id);
  const key = await keys.get(file.id); // 3. useless bytes without this

  if (!audio) {
    // 4. Range request for the first chunk only, then start playing.
    const first = await cdn.fetchRange(file.url, 0, CHUNK - 1);
    audio = decoder.start(decrypt(first, key));
    cdn.streamRest(file.url, CHUNK, chunk => audio.append(decrypt(chunk, key)));
  }

  output.play(audio);

  output.onProgress(fraction => {
    if (fraction >= PREFETCH_AT) prefetch(queue.peekNext(), quality);
  });
}
```

And the bit that decides whether a play counts:

```ts:mini-spotify/stream-events.ts
const COUNTS_AFTER_MS = 30_000;

// Sent by the client. playId makes retries safe: the same play is never counted twice.
type PlayEvent = { playId: string; userId: string; trackId: string; msPlayed: number; endedAt: string };

export async function recordPlay(e: PlayEvent) {
  const isNew = await plays.insertIfAbsent(e.playId, e); // dedupe on playId
  if (!isNew) return;

  await recommendations.learn(e);              // every play teaches the model something
  if (e.msPlayed >= COUNTS_AFTER_MS) {
    await royalties.countStream(e.trackId, e.endedAt); // only real listens get paid
  }
}
```

And the simplest possible "you might like":

```ts:mini-spotify/recommend.ts
// User and track embeddings are learned elsewhere. Close together = good match.
const dot = (a: number[], b: number[]) => a.reduce((sum, x, i) => sum + x * b[i], 0);

export function recommend(user: number[], tracks: { id: string; vec: number[] }[], heard: Set<string>) {
  return tracks
    .filter(t => !heard.has(t.id))
    .map(t => ({ id: t.id, score: dot(user, t.vec) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 30); // the real thing uses approximate nearest-neighbour search, not a full sort
}
```

Same pattern as the UPI sketch: an id on every event so retries are harmless, and the money-related decision (here, royalties) kept in one small, strict place.

## The parts you don't see

A few more pieces worth knowing about:

- **Hundreds of microservices.** Search, playlists, the home page, ads, podcasts, audiobooks and lyrics are all separate services, owned by separate teams. The client talks to them through gateway layers built for each kind of device.
- **Google Cloud.** Spotify ran its own data centres until it moved to Google Cloud between 2016 and 2018.
- **Backstage.** With that many services, finding who owns what became its own problem. Spotify built an internal developer portal for it, then open-sourced it in 2020 as [Backstage](https://backstage.io), which is now used well beyond Spotify.
- **Squads and tribes.** Spotify's team structure became famous as "the Spotify model". Spotify's own engineers have since said it was a snapshot of how they worked at one point in time, not a framework they followed to the letter.

## Where it breaks in real life

When Spotify misbehaves, it's usually one of these:

- **The song takes a second to start.** It wasn't cached or prefetched, so the client had to do every step from scratch. Usually a random song from search, on a weak connection.
- **"This song is unavailable."** Licensing. The track exists, but not in your country, or the label pulled it. Playlists still show it greyed out because the metadata is still there.
- **Downloads stop working.** You haven't been online in 30 days, so the keys have expired.
- **Connect loses the speaker.** The speaker and your phone each talk to the backend separately. If one drops off the network, they disagree about what's playing.
- **Recommendations get stuck.** Play one kids' album on repeat for a week and your home page will remember it. The model is learning from exactly what you told it.

## The whole thing at a glance

| Piece | What it does |
| --- | --- |
| **Track and file ids** | One track, several pre-encoded files, one per quality |
| **Licensing check** | Decides what you can play, where |
| **Encrypted files + keys** | The CDN serves bytes; only your account can unlock them |
| **CDN + range requests** | Get the first chunk from nearby, start before the rest arrives |
| **Cache and prefetch** | Most plays need little or nothing from the network |
| **P2P (until 2014)** | The same idea, using other listeners' computers as the CDN |
| **Spotify Connect** | Your phone is a remote; the speaker fetches audio itself |
| **Play events** | Idempotent, 30 seconds to count, the source of royalties |
| **Collaborative filtering + text + audio** | Who listens like you, what people say, what it sounds like |
| **Explore vs exploit** | Keep showing you what you like, and sometimes try something new |

Press play and the song starts in about a quarter of a second, not because the network is fast, but because the client usually already has what it needs. The best streaming system turns out to be one that streams as little as possible.
