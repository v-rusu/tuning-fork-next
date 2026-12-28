# TuningFork

This repository is the source of [tuningfork.co](https://tuningfork.co/), a music site in English, Spanish, German and French. Its tools:

- [Tuner](https://tuningfork.co/tools/tuner/): shows the note you play into the microphone and how far sharp or flat it is, with pages for guitar, bass, five-string bass, ukulele, banjo, violin and mandolin.
- [Tuning fork](https://tuningfork.co/tools/tuning-fork/): plays A at 440 Hz or another reference pitch.
- [Metronome](https://tuningfork.co/tools/metronome/): keeps time, with a pendulum that shows when the next click lands.
- [Tone generator](https://tuningfork.co/tools/tone-generator/): plays the frequency you type in or set with the slider.
- [Chord charts](https://tuningfork.co/tools/chords/): fingering charts for guitar and ukulele chords.
- [Note frequencies](https://tuningfork.co/notes/): the frequency of single notes, and where to play each one on guitar, bass and ukulele.

It also has pages on [guitarists](https://tuningfork.co/artists/), [bands](https://tuningfork.co/bands/) and [songs](https://tuningfork.co/songs/) that give their guitar tunings and the sources for them.

## Open data

The guitar tuning of each song on the guitarist pages is also published as a dataset in [`data/`](data/), in two files, `guitar-tunings.json` and `guitar-tunings.csv`, under the Creative Commons Attribution 4.0 licence (CC BY 4.0). Credit it with this line:

`Guitar tunings by song, tuningfork.co (https://tuningfork.co/), CC BY 4.0`

[`data/README.md`](data/README.md) describes the fields and how each entry is sourced.

## What is here

- `src/`: the site, Astro pages with React islands for the parts that run in the browser, such as the tuner.
- `src/data/`: the data the guitarist, band and song pages are built from, one JSON file per guitarist and one per band that has a page.
- `research/`: the research note of each guitarist, with the sources that were opened and the sentences the facts rest on.
- `tests/`: the tests, run with Vitest.
- `scripts/`: the scripts the build and the deployment use, and the one that writes the dataset (`npm run data`).
- `agents.md`: the handbook for whoever changes the site, people or coding agents.

## Build and check

Use Node 22, the version the deployment runs on:

```bash
npm ci
npm test
npm run build
```

`npm run build` writes the site to `dist/`. A push to `main` runs the same three steps on GitHub Actions and, when they pass, publishes `dist/` on GitHub Pages.

## Privacy

The site sets no cookies, the sound the tuner hears never leaves your device, and visits are counted with Umami, which keeps no names, email addresses or IP addresses in its statistics (see the [privacy policy](https://tuningfork.co/privacy/)).

## Mistakes

Every guitarist, song and band page of the site gives an email address for corrections below its list of sources.

## Licence

The files under `data/` are licensed under CC BY 4.0, whose text is in [`data/LICENSE`](data/LICENSE). No licence is granted for the rest of the repository.
