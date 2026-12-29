# acopitch

A small Duolingo-style game that trains your ear, mostly by humming. Works on the web and on phones, offline, without an account.

## Pitch memory

1. One, two or three notes play, depending on the stage. Each one rings for 4 seconds, and 2 quiet seconds follow.
2. You wait 10 silent seconds, or 5 if you change the waiting time. Turn on the waiting melody to make it harder: a playful tune then gets in the way.
3. You hum the notes back, in any order and any octave, with a breath in between. Within three quarters of a semitone is right.

A round counts when every note is right on the first try.

Between two rounds, in every trainer, a 5 second tune cleans the last notes out of your ears. It leaves those notes out where it can.

## Relative pitch

It plays DO in a random key, and you hum the RE, MI, FA, SO, LA, SI or high DO.

1. DO plays, and you are asked for a note.
2. You hum it and hold it steady for 3 seconds. Any octave counts, except for high DO.
3. Within three quarters of a semitone is right.
4. If it is off, you hear your note and the right one, and guess whether yours was higher or lower. Then you see how far off it was.

The voice picked on the front page keeps every note in range: G2 to G4 for male, F3 to E5 for female. The limits are in `VOICES` in `src/core/music.ts`.

The light bulb turns the helper on: an arrow shows where the hum is on the scale right now, and a button plays the whole scale of the key.

"I can't talk now" swaps humming for picking from a few sounds, in the trainers that hum.

## Perfect pitch

You hear a note and name it. No humming, so it never uses the microphone.

1. A note plays, and you tap its name out of the 12 on screen. Notes that are not in the level are greyed out.
2. Every fourth question is the other way around: "Find the D" gives you up to four sounds to choose from.
3. The answer shows on the same screen. Tap any note there to hear it and compare.

C is the home note, and "Hear C" plays it whenever you want. The 33 levels add one note at a time around middle C, then the black keys, the low octave (C3 to B3), the high octave (C5 to B5), and in the end all of them together. The levels are in `src/core/guess.ts`.

## Run it

Needs Node 24 and pnpm.

| | |
| --- | --- |
| `pnpm install` | once |
| `pnpm web` | website with live reload |
| `pnpm build:web` | website in `dist/`, works offline after the first visit |
| `pnpm preview:web` | serves `dist/` on port 14330 |
| `pnpm deploy:web` | builds the website and puts it on https://pitch.marcho.xyz (Cloudflare Workers) |
| `pnpm android` | runs on a connected Android phone or emulator |
| `pnpm build:android` | `dist-android/acopitch.apk`, needs `JAVA_HOME` (JDK 17) and `ANDROID_HOME` |
| `pnpm check` | types and tests |

Browsers only allow the microphone on https pages and on localhost. A web host has to send every address to `index.html`.

### New APK for the website

On Android, the front page shows a banner that downloads `acopitch.apk` from the newest GitHub release. To put a new one there, raise `version` and `versionCode` in `app.json`, build it, then run `gh release create v<version> dist-android/acopitch.apk`. Keep the file name, because the link depends on it.

The APK is signed with the debug key. That is fine for trying it out, not for the Play Store.

## Where things are

- `src/core`: plain functions. Notes, levels, pitch reading and hold tracking. No Effect services, no React.
- `src/services`: everything that can fail or takes time, written in [Effect](https://effect.website). `Lesson.ts` is one lesson of relative pitch from start to finish, `MemoryLesson.ts` one stage of pitch memory, and `GuessLesson.ts` one level of perfect pitch. `Session.ts` holds what they share. The microphone, speaker and storage are services, so the tests swap in fake ones.
- `src/components`, `src/app`: screens. They show the state of the lesson and send it events.

The microphone is the only service with two versions: `MicrophoneLive.web.ts` and `MicrophoneLive.ts` (phones). `AppBanner` and `useStepFocus` are split the same way, so no other file asks which system it runs on.

## The piano

`assets/piano` holds 15 notes, one every 3 semitones. The app plays the closest one a little faster or slower to get the notes in between. `scripts/make-piano.py` made them from the [Salamander Grand Piano](https://github.com/sfzinstruments/SalamanderGrandPiano) by Alexander Holm, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). They were tuned, shortened, and given an even fade, so a note never seems to sink while it rings.

## The fonts

`assets/fonts` holds [Fredoka](https://github.com/hafontia/Fredoka-One) and [Nunito](https://github.com/googlefonts/nunito) with only the Latin letters, so the website opens sooner. `scripts/make-fonts.py` made them. Both are under the SIL Open Font License, which is next to them.
