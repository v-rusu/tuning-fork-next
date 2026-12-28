# Guitar tunings by song

This folder holds the guitar tunings of songs as the guitarist pages of [tuningfork.co](https://tuningfork.co/) give them. Each row is one song entry of one guitarist: the song, the tuning that the entry's sources give for the guitarist's part, the notes of that tuning from the lowest string to the highest, and the sources themselves. A song that two guitarists have on their pages has a row for each of them.

The same rows are in two files, `guitar-tunings.json` and `guitar-tunings.csv`.

## How an entry is sourced

An entry rests on a source that states the tuning, such as an interview, a guitar magazine's feature or lesson, the tuning line printed on a publisher's transcription, a maker's artist page, the artist's or the band's own site, or a book. Each source was opened and read on the date given with it; tab sites, forums and uncited encyclopedia sentences are not used. Where sources disagree, the entry's note says whose statement is whose, and the entry cites them all.

## Fields

- `guitarist`: the guitarist's name.
- `guitarist_url`: the guitarist's page on the site.
- `band`: the band that recorded the song, when the entry names one.
- `song`: the title.
- `song_url`: the song's page on the site, when the site has one.
- `tuning`: the tuning's name as the site gives it. A tuning that the site's tuner does not offer is named by its notes, lowest string first ("CGDGCD").
- `tuning_url`: the site's page of the guitarists and songs in that tuning, for a tuning the tuner offers.
- `strings_low_to_high`: the notes of the strings from the lowest string to the highest, separated by spaces, with the octave where it is known ("D#2 G#2 C#3 F#3 A#3 D#4"). A tuning for five or seven strings has five or seven notes.
- `note`: the entry's note in English, such as which recording a source is about, when it has one. A note on a tuning as a whole, such as a guitarist who tuned a quarter step flat, is on the guitarist's page and not in this field.
- `sources`: the sources the entry cites, in its order, each with its `url`, `title`, `publisher` and `read`, the date it was read (YYYY-MM-DD).
- `checked`: the date the guitarist's facts were last checked (YYYY-MM-DD).

A field the entry has no value for is an empty string.

`guitar-tunings.json` starts with the dataset's name, a description, its homepage, its licence and the credit line, then `updated` (the latest `checked` date of the guitarists), `guitarists` (the number of guitarists with at least one row) and `songs` (the number of rows), and ends with `rows`, each with the fields above.

`guitar-tunings.csv` has a header line and one line per row. In place of `sources` it has two columns: `source_urls`, the addresses separated by ` | `, and `source_count`. A value with a comma, a double quote or a line break is in double quotes, with its double quotes doubled (RFC 4180).

Both files are UTF-8, with a line feed at the end of every line.

## Updates

Both files are generated from the data the site is built from, with `npm run data` at the root of the repository, and are updated with it: a test fails when they differ from that data, and the site is deployed only when its tests pass.

## Licence

The files in this folder are licensed under the Creative Commons Attribution 4.0 International licence (CC BY 4.0), whose text is in the file `LICENSE` in this folder. You may copy, share and adapt them if you give credit, say whether you changed them and link to the licence; section 3 of the licence sets out these conditions. Credit them with this line:

`Guitar tunings by song, tuningfork.co (https://tuningfork.co/), CC BY 4.0`

The licence covers the files in this folder and nothing else in the repository.

## Mistakes

Every guitarist, song and band page of the site gives an email address for corrections below its list of sources. Write to it with the guitarist, the song and what is wrong.
