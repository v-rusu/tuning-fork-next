# Lee Ranaldo: research note

Data: `src/data/artists/lee-ranaldo.json` (`status: sourced`). Checked 2026-12-07; every source below was opened on that date and the words quoted are the ones the fact rests on.

## How the song entries were chosen

The songs are Lee Ranaldo's parts of the eight Sonic Youth songs on Thurston Moore's page, as his file writes them (Kool Thing, 100%, Teenage Riot, Silver Rocket, Schizophrenia, Bull in the Heather, Sunday, Incinerate) and of every other song of Daydream Nation. No other song was looked at.

The tunings come from the Sonic Youth Tuning Tutorial of sonicyouth.com, through the three Internet Archive copies that Thurston Moore's file cites, with the same URL strings (sy-tunings, sy-notes, sy-tuninglist below). Each was fetched with curl as the archive's raw copy (`id_` after the timestamp) and read as HTML. The live pages answer 404, as Thurston Moore's note says.

- `tunings.html` has a table per album, a row per song and a column per guitarist. Its introduction: "Welcome to the Sonic Youth Tuning Tutorial. On this page, you'll find all of SY's major releases and the tunings used by each member, where known." and "Tunings not confirmed are in a light blue font, or a ? if I have no viable guess." A light blue cell is written `<font color="#00CCFF">`; the page has 13 of them, and none is in a row used or looked at here. Each table is headed by an image of the album's name; the image of each table used here was opened and read by eye (`dayt.gif` "DAYDREAM NATION", and the others in the "Band of each song" section).
- `notes.html` has a note per song and guitarist, headed "NOTES FOR <SONG> - <WHO> (<TUNING>)", and an `h2` note for the whole of Rather Ripped. A note was matched by its own heading, never by the link of the table: the Lee cell of Total Trash links to `notes.html#total`, an anchor the page does not have; the note headed "NOTES FOR TOTAL TRASH - LEE (GGDDGG)" carries the anchor `totaltm`, as Thurston Moore's note of the same song does.
- `tuninglist.html` gives each tuning with its "How to tune" line, read with its key: "Each tuning has a guide on how to tune from standard EADGBE. "Eu2" means to tune the E string up 2 frets, or one whole step, to F#. "Ad3" means to tune the A string down 3 frets, or one and 1/2 steps, to F#. "s" means the note stays the same." Standard is E2 A2 D3 G3 B3 E4; the notes below were worked out from it by a script, string by string, and checked by hand.

A part went in when the Lee cell gives six notes and is not light blue, and `notes.html` has a note for that song and for him (or for the album) with the same tuning that says how it was confirmed. A note that doubts the tuning, gives a likelihood or contradicts the cell leaves the part out. Where the note's basis is the list author's own ear or eyes, the entry's note says whose statement it is (Schizophrenia, the only such case).

## Octaves of the described tunings

| Tuning | "How to tune" on tuninglist.html | Notes, low to high |
| --- | --- | --- |
| GGDDGG | Eu3 Ad2 Ds Gd5 Bd4 Ed9 | G2 G2 D3 D3 G3 G3 |
| EBEEAB | Es Au2 Du2 Gd3 Bd2 Ed5 | E2 B2 E3 E3 A3 B3 |
| AAEEAA | Eu5 As Du2 Gd3 Bd2 Ed7 | A2 A2 E3 E3 A3 A3 |
| GGC#DGG | Eu3 Ad2 Dd1 Gd5 Bd4 Ed9 | G2 G2 C#3 D3 G3 G3 |
| F#F#F#F#EB | Eu2 Ad3 Du4 Gd1 Bd7 Ed5 | F#2 F#2 F#3 F#3 E3 B3 |
| EEEEF#F# | Es Ad5 Du2 Gd3 Bd5 Ed10 | E2 E2 E3 E3 F#3 F#3 |
| DDDDAA | Ed2 Ad7 Ds Gd5 Bd2 Ed7 | D2 D2 D3 D3 A3 A3 |
| GGCGCD | Eu3 Ad2 Dd2 Gs Bu1 Ed2 | G2 G2 C3 G3 C4 D4 |
| GGDAGA | Eu3 Ad2 Ds Gu2 Bd4 Ed7 | G2 G2 D3 A3 G3 A3 |
| D#D#A#D#GG | Ed1 Ad6 Dd4 Gd4 Bd4 Ed9 | D#2 D#2 A#2 D#3 G3 G3 |

F#F#F#F#EB has the label and the notes of Thurston Moore's file, so the two parts of Kool Thing and of 100% are in one tuning (`tuningKey`). The labels are the tunings as the note headings write them.

## Song entries

In the file's order. "Lee cell" is the cell as printed (`&nbsp;` dropped); none is light blue.

| Song | Album (table) | tunings.html row: song, Lee cell | Note heading (notes.html) | Note text | Tuning, notes |
| --- | --- | --- | --- | --- | --- |
| Schizophrenia | Sister | SCHIZOPHRENIA, "D D D D A A" | NOTES FOR SCHIZOPHRENIA - LEE (DDDDAA) | "Figured out by ear at first (thanks Larse), later confirmed by my own eyes." | DDDDAA, D2 D2 D3 D3 A3 A3 |
| Teen Age Riot | Daydream Nation | TEENAGE RIOT, "G G D D G G" | NOTES FOR TEENAGE RIOT - LEE (GGDDGG) | "Confirmed in Guitar Player August 1991, Guitar Player February 1989." | GGDDGG, G2 G2 D3 D3 G3 G3 |
| Silver Rocket | Daydream Nation | SILVER ROCKET, "A A E E A A" | NOTES FOR SILVER ROCKET - LEE (AAEEAA) | "Confirmed by Confusion is Next, Guitar Player December 1992, Guitar Player February 1989." | AAEEAA, A2 A2 E3 E3 A3 A3 |
| The Sprawl | Daydream Nation | THE SPRAWL, "G G D D G G" | NOTES FOR THE SPRAWL - LEE (GGDDGG) | "Confirmed by '89 video." | GGDDGG, G2 G2 D3 D3 G3 G3 |
| 'Cross The Breeze | Daydream Nation | 'CROSS THE BREEZE, "E E E E F# F#" | NOTES FOR 'CROSS THE BREEZE - LEE (EEEEF#F#) | "Confirmed by Guitar Player February 1989." | EEEEF#F#, E2 E2 E3 E3 F#3 F#3 |
| Eric's Trip | Daydream Nation | ERIC'S TRIP, "E B E E A B" | NOTES FOR ERIC'S TRIP - LEE (EBEEAB) | "Confirmed by Guitar Player August 1991, Guitar Player February 1989." | EBEEAB, E2 B2 E3 E3 A3 B3 |
| Total Trash | Daydream Nation | TOTAL TRASH, "G G D D G G" | NOTES FOR TOTAL TRASH - LEE (GGDDGG) | "Confirmed by Sonic Techs." | GGDDGG, G2 G2 D3 D3 G3 G3 |
| Hey Joni | Daydream Nation | HEY JONI, "E B E E A B" | NOTES FOR HEY JONI - LEE (EBEEAB) | "Confirmed by Guitar Player August 1991, Guitar Player February 1989." | EBEEAB, E2 B2 E3 E3 A3 B3 |
| Candle | Daydream Nation | CANDLE, "A A E E A A" | NOTES FOR CANDLE - LEE (AAEEAA) | "Confirmed by set lists and videos." | AAEEAA, A2 A2 E3 E3 A3 A3 |
| Kissability | Daydream Nation | KISSABILITY, "E B E E A B" | NOTES FOR KISSABILITY - LEE (EBEEAB) | "Confirmed by Guitar Player August 1991, Guitar Player February 1989." | EBEEAB, E2 B2 E3 E3 A3 B3 |
| The Wonder | Daydream Nation | THE WONDER, "G G C# D G G" | NOTES FOR THE WONDER - LEE (GGC#DGG) | "Confirmed by Guitar Player August 1991, Guitar Player February 1989. Lee is using GGDDGG in 2007." | GGC#DGG, G2 G2 C#3 D3 G3 G3 |
| Hyperstation | Daydream Nation | HYPERSTATION, "G G C# D G G" | NOTES FOR HYPERSTATION - LEE (GGC#DGG) | "Confirmed by Guitar Player August 1991." | GGC#DGG, G2 G2 C#3 D3 G3 G3 |
| Eliminator Jr. | Daydream Nation | ELIMINATOR JR, "G G D D G G" | NOTES FOR ELIMINATOR JR - LEE (GGDDGG) | "Confirmed by Guitar World February 1989." | GGDDGG, G2 G2 D3 D3 G3 G3 |
| Kool Thing | Goo | KOOL THING, "F# F# F# F# E B" | NOTES FOR KOOL THING - THURSTON AND LEE (F#F#F#F#EB) | "Confirmed by Musician December 1995, Guitar Player December 1992, Guitar Player August 1991, Confusion is Next." | F#F#F#F#EB, F#2 F#2 F#3 F#3 E3 B3 |
| 100% | Dirty | 100%, "F# F# F# F# E B" | NOTES FOR 100% - THURSTON AND LEE (F#F#F#F#EB) | "Confirmed by Guitar Player December 1992. Thurston uses a slide, and claims it doesn't really matter what tuning he uses. In '95, Lee used any tuning based in F# (AF#EF#EB for example) on this song." | F#F#F#F#EB, F#2 F#2 F#3 F#3 E3 B3 |
| Bull In The Heather | Experimental Jet Set, Trash and No Star | BULL IN THE HEATHER, "G G C G C D" | NOTES FOR BULL IN THE HEATHER - LEE (GGCGCD) | "Confirmed by set lists and videos." | GGCGCD, G2 G2 C3 G3 C4 D4 |
| Sunday | A Thousand Leaves | SUNDAY, "G G D A G A" | NOTES FOR SUNDAY - LEE (GGDAGA) | "Confirmed by set lists and videos. Lee uses a slide for the outro verse." | GGDAGA, G2 G2 D3 A3 G3 A3 |
| Incinerate | Rather Ripped | INCINERATE, "D# D# A# D# G G" | RATHER RIPPED (the album's note) | "Tunings confirmed by guitar techs. Lee originally began in DD#A#D#GG like Thurston, but retuned to have unison low D#s." | D#D#A#D#GG, D#2 D#2 A#2 D#3 G3 G3 |

Notes on single rows:

- Schizophrenia: the note's basis is not a publication, the techs, a set list or a video, but working it out by ear and then the tutorial author's own eyes. The part is kept, with a note that says so in plain words ("The author of the tuning tutorial on sonicyouth.com says the tuning was first worked out by ear and that he later confirmed it with his own eyes"). The note does not say who worked it out by ear ("thanks Larse" may name that person), so the entry does not say it either. It is one of the eight songs of Thurston Moore's page, and the cell is not light blue. `tuninglist.html` lists Schizophrenia under D D D D A A, "Used by Lee on", and the note on The Eternal says "Lee is reusing the "Schizophrenia" tuning for the first time since SISTER!"; neither says more about how the tuning of the song was confirmed.
- The Wonder: "Lee is using GGDDGG in 2007" is about the 2007 shows and does not contradict the cell, which the note confirms from two magazines; it is the entry's note.
- 100%: the remark on 1995 is about the shows of that year, not the record; it is the entry's note, with `tuninglist.html` under A F# E F# E B: "He also used this for "100%" on the Washing Machine tour."
- Sunday: `tuninglist.html` does not list Sunday under G G D A G A ("Used by Lee on: Anagrama, Stil, Wildflower Soul, The Ineffable Me, Heather Angel") or under any other tuning of Lee's. An omission, not a disagreement: the cell and the note agree, and the part is kept.
- Incinerate: the album's note gives no tuning by name, but "retuned to have unison low D#s" from D D# A# D# G G is the cell's D# D# A# D# G G, and `tuninglist.html` says the same under D# D# A# D# G G: "When writing for Rather Ripped began, Lee was using the same DD#A#D#GG tuning as Thurston, but changed to unison D#s on the bottom."

## Parts left out

| Song | tunings.html row: song, Lee cell | Note heading | Note text | Reason |
| --- | --- | --- | --- | --- |
| Rain King (Daydream Nation) | RAIN KING, "E B E E A A", not light blue | NOTES FOR RAIN KING - LEE (EBEEAA) | "A variation of EBEEAB, this is what Lee has decided on using for the 2007 Daydream Nation gigs, and he's pretty sure it was the original tuning." | The note gives a likelihood ("he's pretty sure"). `tuninglist.html` under E B E E A A ("How to tune" Es Au2 Du2 Gd3 Bd2 Ed7, E2 B2 E3 E3 A3 A3) says the band "reviewed old rehearsal tapes and came up with this tuning, which Lee used on the 2007 tour". |
| Providence (Daydream Nation) | none | none | none | The Daydream Nation table has no row for it, and neither `notes.html` nor `tuninglist.html` names it. The band's track list has it as track 8 (Titles below); sonicyouth.com's album page calls it "the solemn piano/amp burnout collage "Providence"". |

## Claims

Source URLs:
- sy-tunings: https://web.archive.org/web/20241214190231/http://www.sonicyouth.com/mustang/tab/tunings.html
- sy-notes: https://web.archive.org/web/20260305115017/http://www.sonicyouth.com/mustang/tab/notes.html
- sy-tuninglist: https://web.archive.org/web/20250108182935/http://www.sonicyouth.com/mustang/tab/tuninglist.html
- pg-ranaldo: https://www.premierguitar.com/artists/fearlessly-forward-lee-ranaldo (Charles Saufley, March 9, 2012)
- gw-ranaldo: https://www.guitarworld.com/features/interview-sonic-youths-lee-ranaldo-discusses-gear-and-his-new-album-between (Damian Fanelli, April 6, 2012)
- fender-zine: https://web.archive.org/web/20230716152050/http://www.sonicyouth.com/mustang/eq/gearzine.html. The page: "When Fender released signature model Jazzmasters for Lee and Thurston in 2009, they came with a mini zine packed with fascinating info courtesy of SY's techs. Aaron Mullan, the band's soundman/engineer, interviewed the key 4 guitar/drum technicians that the band have worked with: Nic Close (1990-2009), Jim Vincent (1992-1998, 2007), Eric Baecht (1998-2011), and Matt Zivich (2009-2011)." The zine's twelve pages are images on that page (`gearzine01.jpg` to `gearzine12.jpg`), each fetched from the archive and read by eye; the quotes below are from pages 3, 4, 6, 9 and 12. Pages 10 and 11 could not be fetched (see the end of this note), and nothing rests on them.
- fender-jazzblaster: https://www.fender.com/articles/behind-the-scenes/iconic-mods-how-sonic-youth-invented-the-jazzblaster (dated August 9, 2022). curl got 403; the page was opened in headless Chromium and read as page text.
- mr-ranaldo-jazzmaster: https://www.musicradar.com/reviews/guitars/fender-lee-ranaldo-jazzmaster-288332 (Chris Vinnicombe, October 27, 2009)

| Fact on the page | Source id | Supporting words |
| --- | --- | --- |
| Summary: Teen Age Riot, The Sprawl, Total Trash and Eliminator Jr. in GGDDGG; Eric's Trip, Hey Joni and Kissability in EBEEAB | sy-tunings, sy-notes, sy-tuninglist | The rows and notes of "Song entries" above; G G D D G G from low to high is the "How to tune" line of G G D D G G |
| Summary: Thurston Moore played all of these in other tunings | sy-tunings | Thurston's cells in the same rows: TEENAGE RIOT "G A B D E G", THE SPRAWL "C C E B G D", TOTAL TRASH "G G D D D# D#", ELIMINATOR JR "G G D D D# D#", ERIC'S TRIP "B B x x F# F#", HEY JONI "G A B D E G", KISSABILITY "A C C G G# C" |
| Summary and the note of F#F#F#F#EB: on Kool Thing and 100% both were in F#F#F#F#EB | sy-tunings, sy-notes | KOOL THING and 100%: "F# F# F# F# E B" in both the Thurston and the Lee column; "NOTES FOR KOOL THING - THURSTON AND LEE (F#F#F#F#EB)", "NOTES FOR 100% - THURSTON AND LEE (F#F#F#F#EB)" |
| Summary: Premier Guitar's 2012 list of his gear gives Ernie Ball strings, in gauges that depend on the tuning | pg-ranaldo | "Strings and Picks: Ernie Ball strings (various gauges, depending on tuning), Jim Dunlop picks" (under "Lee Ranaldo's Gear") |
| Strings: Ernie Ball .013 .017 .028 .032 .044 .054, for D D A E A D on Angles, Shouts and Stranded, from Between the Times and the Tides (2012) | pg-ranaldo | "I played in D–D–A–E–A–D [string gauges .013, .017, .028, .032, .044, .054] on "Angles," Shouts," and "Stranded."" The album: "Lee Ranaldo plows ahead with Between the Times and the Tides—a solo LP" (the article is dated March 9, 2012). The brand: the gear list above. |
| Strings: Ernie Ball .017 .020 .026 .032 .047 .054, for D A# D F C A# on Xtina as I Knew Her and Off the Wall | pg-ranaldo | "On "Xtina" and "Off the Wall," I played in D–A#–D–F–C–A# [.017, .020, .026, .032, .047, .054]." The full title: ""Xtina as I Knew Her" is a very ..." |
| The note of GGC#DGG: GGDDGG with the fourth string a half step lower | sy-tuninglist | Under G G C# D G G: "Notes: Modified version of GGDDGG." The two tunings differ only on the fourth string, D3 and C#3 |
| The note of D#D#A#D#GG: first D D# A# D# G G, as Thurston Moore, then the sixth string up to D#, in unison with the fifth | sy-notes, sy-tuninglist, sy-tunings | sy-notes, under RATHER RIPPED: "Lee originally began in DD#A#D#GG like Thurston, but retuned to have unison low D#s." sy-tuninglist: "When writing for Rather Ripped began, Lee was using the same DD#A#D#GG tuning as Thurston, but changed to unison D#s on the bottom." sy-tunings: INCINERATE, Thurston "D D# A# D# G G" |
| Incinerate: the tuning tutorial says guitar techs confirmed the Rather Ripped tunings | sy-notes | "Tunings confirmed by guitar techs." (under RATHER RIPPED) |
| Schizophrenia: the tutorial's author says the tuning was first worked out by ear and that he later confirmed it with his own eyes | sy-notes | "Figured out by ear at first (thanks Larse), later confirmed by my own eyes." |
| The Wonder: GGDDGG in 2007 | sy-notes | "Lee is using GGDDGG in 2007." |
| 100%: in 1995, on the Washing Machine tour, AF#EF#EB or another tuning on F# | sy-notes, sy-tuninglist | sy-notes: "In '95, Lee used any tuning based in F# (AF#EF#EB for example) on this song." sy-tuninglist, under A F# E F# E B: "He also used this for "100%" on the Washing Machine tour." |
| Sunday: the last verse with a slide | sy-notes | "Lee uses a slide for the outro verse." |
| Setup: Nic Close, the band's guitar tech from 1990; sets of .010s tuned down; unison pairs of a .013 and a .010; gauges worked out for a more even tension and a better setup | fender-zine | Page 3, headed "NIC CLOSE INTERVIEW gtr tech stage R, drum tech. 1990-present.": "Nic: I think I'm spring of '90." and, to "How did the string gauges come about?": "The strings were just sets of 10's de-tuned. Lee had lots of guitars which had pairs of strings but there would be unison strings where it would be a 13 and a 10 or something. So eventually we worked out how to rationalize things so that strings would be at a more even tension and you could do a better setup." |
| Setup: Matt Zivich on setting up a Lee Ranaldo model for Ranaldo | fender-zine | Page 9: "Aaron: If you got one of these guitars straight from Fender, if you got the Lee model, and you were setting it up for Lee to play, what would you do to it? Matt: Well, you'd have to change the strings for whatever tuning he wanted to use the guitar in, and maybe the nut would have to be filed out to fit the strings. Maybe file the bridge too. The tremolo arm would have to be fixed in place, and the intonation set up. I guess the electronics would already be gutted, so I'd just write the tuning on the back of the headstock". Page 8 heads his interview "MATT ZIVICH INTERVIEW gtr tech stage R." |
| Setup: Jim Vincent, tech from 1992; the bridges wobbled; tape round the bridge posts; Mustang saddles with one slot per string | fender-zine, fender-jazzblaster | Page 6, headed "JIM VINCENT INTERVIEW gtr tech stage L, drum tech. 1992-1998, 2007.": "Fall of '92." and "you can't easily move back a Fender Mustang/Jazzmaster/Jaguar bridge because they've got those cylinders that plop down in, and which the bridge then wobbles around in and screws up your intonation anyway" and "And for Lee we discovered that you take those Fender bridges, which wobble, and you take out the saddle from the Jazzmaster which has all the slots for the strings, and you put in a Mustang saddle because it only has one slot per string. And before you do that you wrap a couple of winds of electrical tape around the male part of the bridge, stuff it back in and it's locked in- no wobble." fender-jazzblaster: "An additional mod was shared by another Sonic Youth guitar tech, Jim Vincent, who chose a Mustang bridge for Ranaldo's Jazzmaster in order to improve functionality." and the same words of Vincent's as the zine. |
| Setup: his 2009 Fender signature Jazzmaster has a Mustang bridge | fender-zine, mr-ranaldo-jazzmaster | Zine page 12, Fender's description of the "Lee Ranaldo Jazzmaster": "Fender Mustang Bridge". MusicRadar: "The Ranaldo model's Mustang bridge - the addition of which is a very common Jazzmaster and Jaguar mod - provides roomier string spacing" |
| Setup: he liked the humbuckers of his Telecaster Deluxe for their thickness | fender-jazzblaster | "As for the pickups, Ranaldo favored the humbucking pickups from his Tele Deluxe because of their "thickness."" |
| Setup: his Jazzmasters with Fender Wide Range humbuckers became Jazzblasters; Vincent says the name came from how loud the pickups are | pg-ranaldo, fender-zine, fender-jazzblaster | pg-ranaldo: "I played a lot of my "Jazzblasters" [Fender Jazzmasters customized with Fender Wide Range humbuckers from old Tele Thinlines]". Zine page 6: "Aaron: We were wondering about calling Lee's Jazzblaster, which is what he calls them with the humbuckers in there ... Jim: Yeah we started calling them that because those pickups are just so loud." fender-jazzblaster: "And due to the intense output of those pickups, the band began referring to Ranaldo's Jazzmaster as a "Jazzblaster."" PG names the donor guitars as Tele Thinlines and Fender as his Tele Deluxe; the page says only that he liked the Deluxe humbuckers and that the Jazzblasters have Wide Range humbuckers, which both sources support. |
| Setup: Fender based the 2009 signature model on them, with reissue Wide Range humbuckers voiced to his specifications | fender-zine, fender-jazzblaster, mr-ranaldo-jazzmaster | Zine page 12: "Lee Ranaldo Jazzmaster – Based upon Lee's iconic 'Jazzblasters'" and "2 Newly revoiced and improved Fender wide range Humbucker reissue pickups (voiced to Lee's specs)". MusicRadar: "Ranaldo's 'Jazzblaster' echoes not only his genuine Fenders - modded with Seth Lover-designed Wide Range humbuckers". fender-jazzblaster: "In 2009 Fender released two Sonic Youth Signature Series guitars – one specced out by Moore and the other by Ranaldo (above). Both were offered as Jazzmasters and fitted with two wide range Humbuckers" |
| Setup: in 2012, five or six guitars on tour for ten songs, as with Sonic Youth | gw-ranaldo | "Actually, to my chagrin at this point, there are too many tunings. Going out live, I need to bring a whole bunch of guitars, so it's kind of back in the same situation as Sonic Youth — lugging around five or six guitars to do 10 songs." |

## Titles

A song's title is the album's track list on sonicyouth.com, the band's site, as the Internet Archive kept it (the `mustang/lp/` pages, opened as raw copies). The live sonicyouth.com lists the albums only as links to streaming services (its Daydream Nation link, https://sonicyouth.lnk.to/DaydreamNation, has no track list), and the band's Bandcamp page could not be opened (see the end of this note). The titles are plain ASCII, as printed.

Each page is headed with the album's name in capitals and then "TRACK LIST:"; a track is a table row of three cells, its number, its title and its length, quoted here without the length. The title cell of track 12 has four lines, quoted here as one. The three parts of "Trilogy" are entries of their own, as `tunings.html` and `notes.html` give each its own row and note; each is titled as the track list names it.

| Song entry | Page that prints it | Words as printed | `thurston-moore.json` |
| --- | --- | --- | --- |
| Schizophrenia | Sister: https://web.archive.org/web/20021204034936/http://www.sonicyouth.com:80/mustang/lp/lp5.html | "SISTER", "TRACK LIST:", "1. Schizophrenia" | Same: "Schizophrenia" |
| Teen Age Riot | Daydream Nation: https://web.archive.org/web/20021204035101/http://www.sonicyouth.com:80/mustang/lp/lp6.html | "DAYDREAM NATION", "TRACK LIST:", "1. Teen Age Riot" | Differs: "Teenage Riot". The same page's notes write "Teenage Riot" ("It kicks off with the anthemic "Teenage Riot""), its track list "Teen Age Riot". |
| Silver Rocket | Daydream Nation: https://web.archive.org/web/20021204035101/http://www.sonicyouth.com:80/mustang/lp/lp6.html | "DAYDREAM NATION", "TRACK LIST:", "2. Silver Rocket" | Same: "Silver Rocket" |
| The Sprawl | Daydream Nation: https://web.archive.org/web/20021204035101/http://www.sonicyouth.com:80/mustang/lp/lp6.html | "DAYDREAM NATION", "TRACK LIST:", "3. The Sprawl" | Not in that file |
| 'Cross The Breeze | Daydream Nation: https://web.archive.org/web/20021204035101/http://www.sonicyouth.com:80/mustang/lp/lp6.html | "DAYDREAM NATION", "TRACK LIST:", "4. 'Cross The Breeze" | Not in that file |
| Eric's Trip | Daydream Nation: https://web.archive.org/web/20021204035101/http://www.sonicyouth.com:80/mustang/lp/lp6.html | "DAYDREAM NATION", "TRACK LIST:", "5. Eric's Trip" | Not in that file |
| Total Trash | Daydream Nation: https://web.archive.org/web/20021204035101/http://www.sonicyouth.com:80/mustang/lp/lp6.html | "DAYDREAM NATION", "TRACK LIST:", "6. Total Trash" | Not in that file |
| Hey Joni | Daydream Nation: https://web.archive.org/web/20021204035101/http://www.sonicyouth.com:80/mustang/lp/lp6.html | "DAYDREAM NATION", "TRACK LIST:", "7. Hey Joni" | Not in that file |
| Candle | Daydream Nation: https://web.archive.org/web/20021204035101/http://www.sonicyouth.com:80/mustang/lp/lp6.html | "DAYDREAM NATION", "TRACK LIST:", "9. Candle" | Not in that file |
| Kissability | Daydream Nation: https://web.archive.org/web/20021204035101/http://www.sonicyouth.com:80/mustang/lp/lp6.html | "DAYDREAM NATION", "TRACK LIST:", "11. Kissability" | Not in that file |
| The Wonder | Daydream Nation: https://web.archive.org/web/20021204035101/http://www.sonicyouth.com:80/mustang/lp/lp6.html | "DAYDREAM NATION", "TRACK LIST:", "12. Trilogy: a) The Wonder b) Hyperstation z) Eliminator Jr." | Not in that file |
| Hyperstation | Daydream Nation: https://web.archive.org/web/20021204035101/http://www.sonicyouth.com:80/mustang/lp/lp6.html | "DAYDREAM NATION", "TRACK LIST:", "12. Trilogy: a) The Wonder b) Hyperstation z) Eliminator Jr." | Not in that file |
| Eliminator Jr. | Daydream Nation: https://web.archive.org/web/20021204035101/http://www.sonicyouth.com:80/mustang/lp/lp6.html | "DAYDREAM NATION", "TRACK LIST:", "12. Trilogy: a) The Wonder b) Hyperstation z) Eliminator Jr." | Not in that file |
| Kool Thing | Goo: https://web.archive.org/web/20020824132335/http://www.sonicyouth.com:80/mustang/lp/lp8.html | "GOO", "TRACK LIST:", "4. Kool Thing" | Same: "Kool Thing" |
| 100% | Dirty: https://web.archive.org/web/20020824132606/http://www.sonicyouth.com:80/mustang/lp/lp9.html | "DIRTY", "TRACK LIST:", "1. 100%" | Same: "100%" |
| Bull In The Heather | Experimental Jet Set, Trash and No Star: https://web.archive.org/web/20021204041649/http://www.sonicyouth.com:80/mustang/lp/lp10.html | "EXPERIMENTAL JET SET, TRASH AND NO STAR", "TRACK LIST:", "2. Bull In The Heather" | Differs: "Bull in the Heather". The same page's notes write "Bull in the Heather" (""Skink" "Bull in the Heather" and "Starfield Road""), its track list "Bull In The Heather". |
| Sunday | A Thousand Leaves: https://web.archive.org/web/20021128183659/http://www.sonicyouth.com:80/mustang/lp/lp14.html | "A THOUSAND LEAVES", "TRACK LIST:", "2. Sunday" | Same: "Sunday" |
| Incinerate | Rather Ripped: https://web.archive.org/web/20080410215700/http://sonicyouth.com:80/mustang/lp/lp19.html | "RATHER RIPPED", "TRACK LIST:", "2. Incinerate" | Same: "Incinerate" |

Providence and Rain King, the two Daydream Nation songs without a part here, are track 8 ("8. Providence") and track 10 ("10. Rain King") of the same page.

Two titles differ from `thurston-moore.json`: "Teen Age Riot" (his "Teenage Riot") and "Bull In The Heather" (his "Bull in the Heather"). That file was not edited. A song is the entries with the same `band` and the same `title`, exact strings, so the band page will put the two guitarists' parts of these songs together only once the two files write the titles the same way.

## Band of each song

Each song entry's `band`, with the words of a source the entry cites that show the song is the band's recording. The sources were opened on 2026-12-07 and read as HTML; the image that heads each album's table on `tunings.html` was opened and read by eye. Every entry cites sy-tunings, the Tuning Tutorial on sonicyouth.com: its introduction says it gives "all of SY's major releases", a table per album, and the entry's song is a row of the album's table.

| Song | Band | Source id | Words that show the band |
| --- | --- | --- | --- |
| Schizophrenia | Sonic Youth | sy-tunings | The introduction, "Welcome to the Sonic Youth Tuning Tutorial. On this page, you'll find all of SY's major releases and the tunings used by each member, where known.", and the row "SCHIZOPHRENIA" of the table headed by the image `sist.gif`, which reads "SISTER" |
| Teen Age Riot | Sonic Youth | sy-tunings | The introduction, "Welcome to the Sonic Youth Tuning Tutorial. On this page, you'll find all of SY's major releases and the tunings used by each member, where known.", and the row "TEENAGE RIOT" of the table headed by the image `dayt.gif`, which reads "DAYDREAM NATION" |
| Silver Rocket | Sonic Youth | sy-tunings | The introduction, "Welcome to the Sonic Youth Tuning Tutorial. On this page, you'll find all of SY's major releases and the tunings used by each member, where known.", and the row "SILVER ROCKET" of the table headed by the image `dayt.gif`, which reads "DAYDREAM NATION" |
| The Sprawl | Sonic Youth | sy-tunings | The introduction, "Welcome to the Sonic Youth Tuning Tutorial. On this page, you'll find all of SY's major releases and the tunings used by each member, where known.", and the row "THE SPRAWL" of the table headed by the image `dayt.gif`, which reads "DAYDREAM NATION" |
| 'Cross The Breeze | Sonic Youth | sy-tunings | The introduction, "Welcome to the Sonic Youth Tuning Tutorial. On this page, you'll find all of SY's major releases and the tunings used by each member, where known.", and the row "'CROSS THE BREEZE" of the table headed by the image `dayt.gif`, which reads "DAYDREAM NATION" |
| Eric's Trip | Sonic Youth | sy-tunings | The introduction, "Welcome to the Sonic Youth Tuning Tutorial. On this page, you'll find all of SY's major releases and the tunings used by each member, where known.", and the row "ERIC'S TRIP" of the table headed by the image `dayt.gif`, which reads "DAYDREAM NATION" |
| Total Trash | Sonic Youth | sy-tunings | The introduction, "Welcome to the Sonic Youth Tuning Tutorial. On this page, you'll find all of SY's major releases and the tunings used by each member, where known.", and the row "TOTAL TRASH" of the table headed by the image `dayt.gif`, which reads "DAYDREAM NATION" |
| Hey Joni | Sonic Youth | sy-tunings | The introduction, "Welcome to the Sonic Youth Tuning Tutorial. On this page, you'll find all of SY's major releases and the tunings used by each member, where known.", and the row "HEY JONI" of the table headed by the image `dayt.gif`, which reads "DAYDREAM NATION" |
| Candle | Sonic Youth | sy-tunings | The introduction, "Welcome to the Sonic Youth Tuning Tutorial. On this page, you'll find all of SY's major releases and the tunings used by each member, where known.", and the row "CANDLE" of the table headed by the image `dayt.gif`, which reads "DAYDREAM NATION" |
| Kissability | Sonic Youth | sy-tunings | The introduction, "Welcome to the Sonic Youth Tuning Tutorial. On this page, you'll find all of SY's major releases and the tunings used by each member, where known.", and the row "KISSABILITY" of the table headed by the image `dayt.gif`, which reads "DAYDREAM NATION" |
| The Wonder | Sonic Youth | sy-tunings | The introduction, "Welcome to the Sonic Youth Tuning Tutorial. On this page, you'll find all of SY's major releases and the tunings used by each member, where known.", and the row "THE WONDER" of the table headed by the image `dayt.gif`, which reads "DAYDREAM NATION" |
| Hyperstation | Sonic Youth | sy-tunings | The introduction, "Welcome to the Sonic Youth Tuning Tutorial. On this page, you'll find all of SY's major releases and the tunings used by each member, where known.", and the row "HYPERSTATION" of the table headed by the image `dayt.gif`, which reads "DAYDREAM NATION" |
| Eliminator Jr. | Sonic Youth | sy-tunings | The introduction, "Welcome to the Sonic Youth Tuning Tutorial. On this page, you'll find all of SY's major releases and the tunings used by each member, where known.", and the row "ELIMINATOR JR" of the table headed by the image `dayt.gif`, which reads "DAYDREAM NATION" |
| Kool Thing | Sonic Youth | sy-tunings | The introduction, "Welcome to the Sonic Youth Tuning Tutorial. On this page, you'll find all of SY's major releases and the tunings used by each member, where known.", and the row "KOOL THING" of the table headed by the image `goot.gif`, which reads "GOO" |
| 100% | Sonic Youth | sy-tunings | The introduction, "Welcome to the Sonic Youth Tuning Tutorial. On this page, you'll find all of SY's major releases and the tunings used by each member, where known.", and the row "100%" of the table headed by the image `dirt.gif`, which reads "DIRTY" |
| Bull In The Heather | Sonic Youth | sy-tunings | The introduction, "Welcome to the Sonic Youth Tuning Tutorial. On this page, you'll find all of SY's major releases and the tunings used by each member, where known.", and the row "BULL IN THE HEATHER" of the table headed by the image `jett.gif`, which reads "EXPERIMENTAL JET SET, TRASH AND NO STAR." |
| Sunday | Sonic Youth | sy-tunings | The introduction, "Welcome to the Sonic Youth Tuning Tutorial. On this page, you'll find all of SY's major releases and the tunings used by each member, where known.", and the row "SUNDAY" of the table headed by the image `atlt.gif`, which reads "A THOUSAND LEAVES" |
| Incinerate | Sonic Youth | sy-tunings | The introduction, "Welcome to the Sonic Youth Tuning Tutorial. On this page, you'll find all of SY's major releases and the tunings used by each member, where known.", and the row "INCINERATE" of the table headed by the image `rr.gif`, which reads "RATHER RIPPED" |

No entry is unassigned.

## Sources tried that did not count

- https://sonicyouth.bandcamp.com/music, the band's Bandcamp page: curl got a page titled "Client Challenge" and headless Chromium a CAPTCHA ("Enter the characters seen in the image below"). The page was not read, and nothing rests on it.
- https://www.sonicyouth.com/, the band's site today: its discography is 15 links to https://sonicyouth.lnk.to/, a page of streaming services per album. The Daydream Nation one, https://sonicyouth.lnk.to/DaydreamNation, has the album's name and no track list. The titles come from the band's older pages instead (Titles above).
- https://www.guitarworld.com/artists/sonic-youths-lee-ranaldo-discusses-fenders-lee-ranaldo-and-thurston-moore-jazzmasters (Guitar World, 2012): opened and read. Ranaldo on the signature models: "With mine, the deal with my Jazzblasters, as we call them, is the old vintage wide-range Fender humbucker pickups." Nothing on the page needed it beyond what the cited sources say, so it is not cited.
- The zine as a PDF on the same archived page: fetched, but no PDF renderer was at hand, so the page images (`gearzine01.jpg` to `gearzine12.jpg`) were read instead.
- Equipboard and chordu.com came up in web searches (a gear list, and a transcript of a Fender video). Neither was opened or used.
