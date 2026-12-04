# Zakk Wylde: research note

Data: `src/data/artists/zakk-wylde.json` (`status: sourced`). Checked 2026-12-04; every source below was opened on that date and the sentence quoted is the one the fact rests on. Only tunings, strings, setup and published accounts of the recordings are used. He is living; nothing about his private life is on the page.

Hal Leonard sources are the publisher's page-1 preview images on Sheet Music Direct, read by eye. No More Tears and Miracle Man are sharp high-resolution renders (1276 px wide); Mama, I'm Coming Home, Stillborn and Suicide Messiah are low-resolution previews (522 px), enlarged with a canvas crop to read the tuning line. Where a row quotes the product page (the text of the Sheet Music Direct page, saved next to the image as `<id>.product.html` and `.product.txt`), it says so.

## Claims

| Fact on the page | Source id | URL | Supporting sentence |
| --- | --- | --- | --- |
| Miracle Man (Ozzy Osbourne, No Rest for the Wicked) is a half step down | hl-miracle-man | https://www.sheetmusicdirect.com/en-US/se/ID_No/159706/Product.aspx | Image, read by eye: page 1 of Hal Leonard's guitar tab transcription (preview https://s3.amazonaws.com/halleonard-pagepreviews/HL_DDS_1081353C8XA0eMQg3.png), headed "from Ozzy Osbourne - No Rest for the Wicked", tuning line: "Tune down 1/2 step: (low to high) Eb-Ab-Db-Gb-Bb-Eb". |
| Mama, I'm Coming Home (Ozzy Osbourne, No More Tears) is a half step down in Hal Leonard's transcription | hl-mama | https://www.sheetmusicdirect.com/en-US/se/ID_No/20750/Product.aspx | Image, read by eye: page 1 of Hal Leonard's guitar tab transcription (preview https://s3.amazonaws.com/halleonard-pagepreviews/HL_DDS_0000000000088055.png), headed "from Ozzy Osbourne - No More Tears", tuning line: "Tune down 1/2 step: (low to high) Eb-Ab-Db-Gb-Bb-Eb". Low resolution: the words "Tune down 1/2 step" are legible, the string names are blurred. |
| MusicRadar's interview with him on No More Tears gives Mama as tuned half a step down (the bracket is MusicRadar's insertion into his answer, so the page attributes it to the interview, not to him) | mr-nmt | https://www.musicradar.com/news/zakk-wylde-ozzy-osbourne-no-more-tears-interview | "Mama, I’m Coming Home is all E major and then the solo is in A major [tuned half a step down]." The article's title: "Zakk Wylde on stepping up for Ozzy Osbourne's No More Tears" |
| Stillborn is a half step down | hl-stillborn | https://www.sheetmusicdirect.com/en-US/se/ID_No/92304/Product.aspx | Image, read by eye: page 1 of Hal Leonard's guitar tab transcription (preview https://s3.amazonaws.com/halleonard-pagepreviews/HL_DDS_892242V06Du22tsn.png), "Written by Zachary Wylde", tuning line: "Tune down 1/2 step: (low to high) Eb-Ab-Db-Gb-Bb-Eb". |
| Stillborn is a Black Label Society song | hl-stillborn | https://www.sheetmusicdirect.com/en-US/se/ID_No/92304/Product.aspx | The product page's title: "Stillborn by Black Label Society Sheet Music for Guitar Tab (Single Guitar) at Sheet Music Direct" |
| No More Tears is in drop C# (`dropCSharp`, C# G# C# F# A# D#), with GHS Boomers .010 .013 .017 .036 .052 .060; the .060 is on the low C# string, since both lists run from the low string up | gw-nmt | https://www.guitarworld.com/features/the-secrets-behind-zakk-wyldes-guitar-tone-on-ozzy-osbournes-no-more-tears | "STRINGS/TUNING: GHS Boomers (.060, .052, .036, .017, .013, .010); C# , G# , C# , F# , A# , D#" |
| No More Tears: Hal Leonard has guitars 1 to 5 in drop D down a half step, guitars 6 and 7 a plain half step down | hl-no-more-tears | https://www.sheetmusicdirect.com/en-US/se/ID_No/197591/Product.aspx | Image, read by eye: page 1 of Hal Leonard's guitar tab transcription (preview https://s3.amazonaws.com/halleonard-pagepreviews/HL_DDS_1271498E55j3W1ah3.png), headed "from Ozzy Osbourne - No More Tears", tuning lines: "Gtrs. 1 - 5: Drop D tuning, down 1/2 step: (low to high) D♭-A♭-D♭-G♭-B♭-E♭" and "Gtrs. 6 & 7: Tune down 1/2 step: (low to high) E♭-A♭-D♭-G♭-B♭-E♭". |
| Guitar World credits heavy-gauge strings on the low E, A and D as part of his rhythm tone on No More Tears | gw-nmt | https://www.guitarworld.com/features/the-secrets-behind-zakk-wyldes-guitar-tone-on-ozzy-osbournes-no-more-tears | "Several key elements of Wylde’s rhythm tones on the song include [...] heavy-gauge strings on the low E, A and D" |
| A 2018 interview, about Black Label Society's tenth album, Grimmest Hits | gp-2018 | https://www.guitarplayer.com/players/zakk-wylde-on-developing-terrifying-technique-kick-ass-tones-and-their-own-style | The dateline "Published 7 February 2018" and "We caught up with Wylde as he was heading out on tour prior to the release of BLS’s tenth album, Grimmest Hits [eOne]." |
| On the first album he dropped the low E to A, two A strings on the bottom (described tuning AADGBE; notes given without octaves, since the source says only which strings are A) | gp-2018 | https://www.guitarplayer.com/players/zakk-wylde-on-developing-terrifying-technique-kick-ass-tones-and-their-own-style | Answering "What are the drop tunings that you use most?": "On the first album, I dropped the E string to A, so I had two A strings on the bottom." |
| On the early records he dropped only the low E, to B, the other strings unchanged, so the scale patterns stayed the same (described tuning BADGBE, notes without octaves) | gp-2018 | https://www.guitarplayer.com/players/zakk-wylde-on-developing-terrifying-technique-kick-ass-tones-and-their-own-style | "On the early records, I would drop the low E string down to B, so the rest of the strings are normal, and all the scale patterns would still be the same." |
| He tuned Grimmest Hits to C#, the Black Sabbath tuning (`cSharpStandard`), and anything involving piano is always in standard tuning | gp-2018 | https://www.guitarplayer.com/players/zakk-wylde-on-developing-terrifying-technique-kick-ass-tones-and-their-own-style | "On this new record, I tuned to C#—the Black Sabbath tuning—but on anything else that involves piano, it’s always standard tuning." |
| Suicide Messiah is in drop C (drop D down a whole step, C G C F A D) | hl-suicide-messiah | https://www.sheetmusicdirect.com/en-US/se/ID_No/92297/Product.aspx | Image, read by eye: page 1 of Hal Leonard's guitar tab transcription (preview https://s3.amazonaws.com/halleonard-pagepreviews/HL_DDS_892245jVU221J24J.png), "Written by Zachary Wylde", tuning line: "Drop D tuning, down 1 step: (low to high) C-G-C-F-A-D". |
| Suicide Messiah is a Black Label Society song | hl-suicide-messiah | https://www.sheetmusicdirect.com/en-US/se/ID_No/92297/Product.aspx | The product page's title: "Suicide Messiah by Black Label Society Sheet Music for Guitar Tab (Single Guitar) at Sheet Music Direct" |
| A 2006 interview about the album Shot to Hell | am-2006 | https://australianmusician.com.au/zakk-wylde/ | The dateline "November 24, 2006" and the first question: "How did you approach the initial songwriting process for Shot To Hell?" |
| They now always tuned everything a whole step down rather than a half step (`fullStepDown`) | am-2006 | https://australianmusician.com.au/zakk-wylde/ | "We always tune everything a whole step down now all the time as we got so used to doing it like that." and "So I definitely tune a whole step down rather than a half step." |
| Tuning down makes the songs heavier and is easier on his voice for the high parts night after night | am-2006 | https://australianmusician.com.au/zakk-wylde/ | "The whole down tuning thing usually on the guitars is just to make it heavier and everything like that." and "The lower we go it just seems more comfortable for the vocals, especially if I’m going to be belting out the high shit." and "For us to do it night in and night out, it’s easier on the pipes." |
| A song in D on the piano is played in C on the guitar live | am-2006 | https://australianmusician.com.au/zakk-wylde/ | "So if a song’s in D on the piano, then on the guitar, if we do it live, it’ll be played in C." |
| For the Pantera shows, Guitar World 2023 | gw-pantera | https://www.guitarworld.com/features/zakk-wylde-pantera-gear-list | The dateline "Published 2 July 2023" and "Here’s the gear Wylde has been using for the Pantera shows so far:" |
| His guitars for the Pantera shows: Wylde Audio, tuned to C# standard, EMG 81/85 pickups and a Floyd Rose | gw-pantera | https://www.guitarworld.com/features/zakk-wylde-pantera-gear-list | "Electric guitars: Wylde Audio models tuned to C# (low to high: C#, F#, B, E, G#, C#) with EMG 81/85 pickups and a Floyd Rose" |
| Dunlop .010 .013 .017 .032 .042 .052 for the Pantera shows | gw-pantera | https://www.guitarworld.com/features/zakk-wylde-pantera-gear-list | "Strings: Dunlop .10 -.52 (.10, .13, .17, .32, .42, .52)" |
| His guitar tech Stephen Murillo: about 95 percent of the Pantera rig is what he records and tours with | gw-pantera | https://www.guitarworld.com/features/zakk-wylde-pantera-gear-list | "“I’d say 95 percent of Zakk’s rig with Pantera is what he records and tours with all the time,” says Stephen Murillo, Zakk Wylde’s longtime guitar tech." |
| Dunlop signature strings, .010-.052 or .010-.056 depending on the tuning, in Premier Guitar's 2014 gear list | pg-2014 | https://www.premierguitar.com/gear/no-rest-for-the-wylde | Under the heading "Zakk Wylde's Gear": "Dunlop signature strings .010–.052 or .010–.056 (depending on tuning)". Dateline: "Apr 07, 2014" |
| Wylde Audio strings, .010-.046 and .010-.052, in Premier Guitar's 2016 gear list | pg-2016 | https://www.premierguitar.com/artists/zakk-wylde-still-no-rest-for-the-wicked | Under the heading "Zakk Wylde’s Gear": "Wylde Audio electric (.010–.046 and .010–.052)". Dateline: "May 05, 2016" |

How the tunings are listed. Every tuning is the one a source names: the site tunings `halfStepDown`, `dropCSharp`, `dropC`, `fullStepDown` and `cSharpStandard`, and two tunings the site has no tuner for, written by their notes as he describes them (low E dropped to A, low E dropped to B, the other strings unchanged). None is called his main tuning. The summary names the two songs with Ozzy Osbourne that are a half step down, Miracle Man and Mama, I'm Coming Home, rather than claiming one tuning for all his work with Ozzy, since the sources cover single songs. The strings are listed most recent first (Guitar World 2023, Premier Guitar 2016 and 2014, then the GHS Boomers set Guitar World gives for No More Tears), so the page description carries the gauges of his most recent set, .010-.052.

## Old data that was wrong

- No More Tears as D standard: Guitar World's gear list for the song gives C# G# C# F# A# D# (gw-nmt) and Hal Leonard has the main guitars in drop D down a half step (hl-no-more-tears). Listed as drop C#.
- Mama, I'm Coming Home as E standard: Hal Leonard has it a half step down (hl-mama), and MusicRadar's interview notes "[tuned half a step down]" (mr-nmt).
- Stillborn as Drop Db: Hal Leonard has it a plain half step down (hl-stillborn).
- Suicide Messiah as Drop Db: Hal Leonard has it in drop D down a whole step, which is drop C (hl-suicide-messiah).
- Strings ".011-.070 (extra heavy for extreme drop tunings)": no source opened gives it.
- The old biography paragraph is gone; the page has no biography.

## Old data that was right

- Miracle Man a half step down (hl-miracle-man).
- Half step down, drop C# and whole step down among his tunings (hl-miracle-man, gw-nmt, am-2006).
- The old "Drop A": in substance right, since he says he dropped the low E to A on the first album (gp-2018). It is now written by its notes (AADGBE) instead of an unresolved label.
- Strings ".010-.060" and the brands GHS Boomers and Dunlop: GHS Boomers .010-.060 on No More Tears (gw-nmt), Dunlop on later gear lists (pg-2014, gw-pantera).
- `bands` stays an empty list, as it was. The sources show him playing with Ozzy Osbourne, in Black Label Society and with Pantera, but the rule is to keep the band list as it is unless a source shows it wrong, and an empty list is not shown wrong.

## Left out and why

Songs:
- Fire It Up and Concrete Jungle (old data: Drop Db): no source opened this session states their tuning.
- In This River (old data: E standard): Hal Leonard's preview of product 65018 has no tuning line on page 1, and no other source opened states the tuning.
- Last Goodbye: named in the 2006 interview as a piano song, but the sentence about its key does not state a guitar tuning. Not used.
- Songs in standard tuning: he says anything involving piano is always in standard tuning (gp-2018), but names no song, and in 2006 he said piano songs are played a whole step lower live (am-2006). The statement is in the note of C# standard; `standard` is not listed as a separate tuning without a song or a clearer statement.

Facts:
- The Dunlop Zakk Wylde String Lab 10-60 set (https://www.jimdunlop.com/zakk-wylde-string-lab-electric-guitar-strings-10-60/, the old source s2, opened this session): a maker's product page that gives the gauges 10, 13, 17, 36, 52, 60 and says the set was developed with him, but not when or in which tuning he used it. Not used.
- His amps, effects and pickups: outside the page's scope, except the pickups and vibrato named with the tuning of the Pantera guitars.
- Which album he means by "the first album" and "the early records": the interview does not say. The page repeats his words and says so.

Sources tried that did not count:
- https://www.premierguitar.com/gear/rig-rundown-zakk-wylde: the saved page has no gear text, only the video.
- https://www.guitarworld.com/features/zakk-wylde-ozzy-osbourne-no-more-tears, https://www.guitarplayer.com/player/zakk-wylde-on-ozzys-no-more-tears, the Guitar World Pride and Glory interview and MusicRadar's Book of Shadows II interview: opened, no statement about his tuning or strings.

Sources that could not be opened:
- An Australian Musician page on Black Label Society's 20th anniversary: Cloudflare challenge page.
- An AllMusic interview page on Black Label Society: HTTP 403.
- Sheet Music Direct search pages (HTTP 403 to curl and in headless Chromium). Product pages were found through web search and the related-product links on product pages.
- The old sources s1 (https://stringjoy.com/zakk-wyldes-guitar-string-gauges/, a string seller's blog post) and s3 (https://www.ghsstrings.com/products/10914-zakk-wylde-signature, a maker's product page) were not opened; a maker's or seller's page would not be used for the same reason as the Dunlop page.
