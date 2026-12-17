"""
Build the NOVA "Classics" catalog from Archive.org.

For every curated title, find the best public-domain item on Archive.org,
verify that it has a playable MP4 derivative, and emit a JSON catalog.
Run with:  python3 -I build_classics.py /tmp/classics_raw.json
"""

import html
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor

ARCHIVE = "https://archive.org"
UA = {"User-Agent": "NOVA-catalog-builder/1.0 (educational demo)"}

with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "loglines.json"), encoding="utf-8") as _fh:
    LOGLINES = json.load(_fh)

# (search title, expected year, [genres], kind)
CANDIDATES = [
    # --- Silent landmarks -------------------------------------------------
    ("Metropolis", 1927, ["Sci-Fi", "Drama"], "Silent"),
    ("Nosferatu", 1922, ["Horror"], "Silent"),
    ("The Cabinet of Dr. Caligari", 1920, ["Horror", "Mystery"], "Silent"),
    ("The Kid", 1921, ["Comedy", "Drama"], "Silent"),
    ("The Gold Rush", 1925, ["Comedy", "Adventure"], "Silent"),
    ("The Circus", 1928, ["Comedy", "Drama"], "Silent"),
    ("A Woman of Paris", 1923, ["Drama", "Romance"], "Silent"),
    ("The Pilgrim", 1923, ["Comedy"], "Silent"),
    ("Shoulder Arms", 1918, ["Comedy", "War"], "Silent"),
    ("A Dog's Life", 1918, ["Comedy"], "Silent"),
    ("The Immigrant", 1917, ["Comedy", "Drama"], "Silent"),
    ("Easy Street", 1917, ["Comedy", "Crime"], "Silent"),
    ("The Adventurer", 1917, ["Comedy"], "Silent"),
    ("The Vagabond", 1916, ["Comedy", "Drama"], "Silent"),
    ("One A.M.", 1916, ["Comedy"], "Silent"),
    ("The Floorwalker", 1916, ["Comedy"], "Silent"),
    ("The Rink", 1916, ["Comedy"], "Silent"),
    ("The Pawnshop", 1916, ["Comedy"], "Silent"),
    ("Behind the Screen", 1916, ["Comedy"], "Silent"),
    ("The Count", 1916, ["Comedy"], "Silent"),
    ("The Fireman", 1916, ["Comedy"], "Silent"),
    ("The Cure", 1917, ["Comedy"], "Silent"),
    ("Sunnyside", 1919, ["Comedy"], "Silent"),
    ("A Day's Pleasure", 1919, ["Comedy"], "Silent"),
    ("Pay Day", 1922, ["Comedy"], "Silent"),
    ("The Idle Class", 1921, ["Comedy"], "Silent"),
    ("Nice and Friendly", 1922, ["Comedy"], "Silent"),
    ("The General", 1926, ["Comedy", "Action"], "Silent"),
    ("Sherlock Jr.", 1924, ["Comedy", "Mystery"], "Silent"),
    ("Steamboat Bill, Jr.", 1928, ["Comedy", "Action"], "Silent"),
    ("The Navigator", 1924, ["Comedy", "Romance"], "Silent"),
    ("Seven Chances", 1925, ["Comedy", "Romance"], "Silent"),
    ("Our Hospitality", 1923, ["Comedy", "Romance"], "Silent"),
    ("Three Ages", 1923, ["Comedy", "Romance"], "Silent"),
    ("The Playhouse", 1921, ["Comedy"], "Silent"),
    ("One Week", 1920, ["Comedy"], "Silent"),
    ("Cops", 1922, ["Comedy", "Action"], "Silent"),
    ("The Haunted House", 1921, ["Comedy", "Horror"], "Silent"),
    ("The Boat", 1921, ["Comedy"], "Silent"),
    ("The Electric House", 1922, ["Comedy"], "Silent"),
    ("The Blacksmith", 1922, ["Comedy"], "Silent"),
    ("The Frozen North", 1922, ["Comedy"], "Silent"),
    ("Go West", 1925, ["Comedy", "Western"], "Silent"),
    ("College", 1927, ["Comedy"], "Silent"),
    ("The Cameraman", 1928, ["Comedy", "Romance"], "Silent"),
    ("Safety Last!", 1923, ["Comedy", "Romance"], "Silent"),
    ("The Kid Brother", 1927, ["Comedy"], "Silent"),
    ("Speedy", 1928, ["Comedy"], "Silent"),
    ("Girl Shy", 1924, ["Comedy", "Romance"], "Silent"),
    ("The Freshman", 1925, ["Comedy"], "Silent"),
    ("Grandma's Boy", 1922, ["Comedy"], "Silent"),
    ("Doctor Jekyll and Mr. Hyde", 1920, ["Horror"], "Silent"),
    ("The Mark of Zorro", 1920, ["Action", "Adventure"], "Silent"),
    ("Robin Hood", 1922, ["Action", "Adventure"], "Silent"),
    ("The Thief of Bagdad", 1924, ["Action", "Adventure", "Fantasy"], "Silent"),
    ("The Hunchback of Notre Dame", 1923, ["Drama", "Horror"], "Silent"),
    ("The Phantom of the Opera", 1925, ["Horror", "Drama"], "Silent"),
    ("The Lost World", 1925, ["Adventure", "Sci-Fi"], "Silent"),
    ("Peter Pan", 1924, ["Fantasy", "Adventure"], "Silent"),
    ("A Trip to the Moon", 1902, ["Sci-Fi", "Fantasy"], "Silent"),
    ("The Great Train Robbery", 1903, ["Western", "Action"], "Silent"),
    ("Faust", 1926, ["Fantasy", "Horror"], "Silent"),
    ("Pandora's Box", 1929, ["Drama", "Romance"], "Silent"),
    ("Diary of a Lost Girl", 1929, ["Drama"], "Silent"),
    ("The Docks of New York", 1928, ["Drama", "Romance"], "Silent"),
    ("Sunrise", 1927, ["Drama", "Romance"], "Silent"),
    ("The Crowd", 1928, ["Drama"], "Silent"),
    ("The Wind", 1928, ["Drama", "Western"], "Silent"),
    ("Show People", 1928, ["Comedy", "Romance"], "Silent"),
    ("The Lodger", 1927, ["Crime", "Thriller"], "Silent"),
    ("Blackmail", 1929, ["Crime", "Thriller"], "Hitchcock"),
    # --- Hitchcock 1930s (public domain) ----------------------------------
    ("The Man Who Knew Too Much", 1934, ["Thriller"], "Hitchcock"),
    ("The 39 Steps", 1935, ["Thriller", "Mystery"], "Hitchcock"),
    ("Secret Agent", 1936, ["Thriller"], "Hitchcock"),
    ("Sabotage", 1936, ["Thriller"], "Hitchcock"),
    ("Young and Innocent", 1937, ["Crime", "Thriller"], "Hitchcock"),
    ("The Lady Vanishes", 1938, ["Mystery", "Thriller"], "Hitchcock"),
    ("Jamaica Inn", 1939, ["Adventure"], "Hitchcock"),
    ("Murder!", 1930, ["Mystery"], "Hitchcock"),
    # --- Comedy ------------------------------------------------------------
    ("His Girl Friday", 1940, ["Comedy", "Romance"], "Comedy"),
    ("Arsenic and Old Lace", 1944, ["Comedy"], "Comedy"),
    ("Duck Soup", 1933, ["Comedy"], "Comedy"),
    ("Animal Crackers", 1930, ["Comedy"], "Comedy"),
    ("Horse Feathers", 1932, ["Comedy"], "Comedy"),
    ("Monkey Business", 1931, ["Comedy"], "Comedy"),
    ("The Cocoanuts", 1929, ["Comedy"], "Comedy"),
    ("The Bank Dick", 1940, ["Comedy"], "Comedy"),
    ("My Little Chickadee", 1940, ["Comedy", "Western"], "Comedy"),
    ("Never Give a Sucker an Even Break", 1941, ["Comedy"], "Comedy"),
    ("You Can't Cheat an Honest Man", 1939, ["Comedy"], "Comedy"),
    ("It's a Gift", 1934, ["Comedy"], "Comedy"),
    ("Sons of the Desert", 1933, ["Comedy"], "Comedy"),
    ("Way Out West", 1937, ["Comedy", "Western"], "Comedy"),
    ("The Music Box", 1932, ["Comedy"], "Comedy"),
    ("Another Fine Mess", 1930, ["Comedy"], "Comedy"),
    ("Busy Bodies", 1933, ["Comedy"], "Comedy"),
    ("Towed in a Hole", 1932, ["Comedy"], "Comedy"),
    ("Pack Up Your Troubles", 1932, ["Comedy"], "Comedy"),
    ("Helpmates", 1932, ["Comedy"], "Comedy"),
    ("Big Business", 1929, ["Comedy"], "Comedy"),
    ("Two Tars", 1928, ["Comedy"], "Comedy"),
    ("The Battle of the Century", 1927, ["Comedy"], "Comedy"),
    ("Disorder in the Court", 1936, ["Comedy"], "Comedy"),
    ("Malice in the Palace", 1949, ["Comedy"], "Comedy"),
    ("Brideless Groom", 1947, ["Comedy"], "Comedy"),
    ("Sing a Song of Six Pants", 1947, ["Comedy"], "Comedy"),
    ("My Favorite Brunette", 1947, ["Comedy", "Mystery"], "Comedy"),
    ("The Amazing Adventure", 1936, ["Comedy", "Romance"], "Comedy"),
    ("The Inspector General", 1949, ["Comedy", "Musical"], "Comedy"),
    ("Father's Little Dividend", 1951, ["Comedy"], "Comedy"),
    ("Royal Wedding", 1951, ["Comedy", "Musical", "Romance"], "Comedy"),
    ("Life with Father", 1947, ["Comedy"], "Comedy"),
    ("Nothing Sacred", 1937, ["Comedy", "Romance"], "Comedy"),
    ("The Little Shop of Horrors", 1960, ["Comedy", "Horror"], "Comedy"),
    ("The Rage of Paris", 1938, ["Comedy", "Romance"], "Comedy"),
    ("The Awful Truth", 1937, ["Comedy", "Romance"], "Comedy"),
    ("Made for Each Other", 1939, ["Drama", "Romance"], "Drama"),
    # --- Drama / Romance ---------------------------------------------------
    ("Detour", 1945, ["Drama", "Crime"], "Drama"),
    ("Scarlet Street", 1945, ["Drama", "Crime"], "Drama"),
    ("The Stranger", 1946, ["Drama", "Thriller"], "Drama"),
    ("Impact", 1949, ["Crime", "Drama"], "Drama"),
    ("Love Affair", 1939, ["Drama", "Romance"], "Drama"),
    ("A Star Is Born", 1937, ["Drama", "Romance"], "Drama"),
    ("Penny Serenade", 1941, ["Drama", "Romance"], "Drama"),
    ("Beyond Tomorrow", 1940, ["Drama", "Fantasy"], "Drama"),
    ("Till the Clouds Roll By", 1946, ["Musical", "Romance"], "Musical"),
    ("Cyrano de Bergerac", 1950, ["Drama", "Romance"], "Drama"),
    ("Alice in Wonderland", 1933, ["Fantasy", "Family"], "Family"),
    ("Little Women", 1933, ["Drama", "Family"], "Drama"),
    ("Mary of Scotland", 1936, ["Drama", "History"], "Drama"),
    ("In Name Only", 1939, ["Drama", "Romance"], "Drama"),
    ("Make Way for Tomorrow", 1937, ["Drama"], "Drama"),
    ("The Little Fugitive", 1953, ["Drama", "Family"], "Drama"),
    ("Salt of the Earth", 1954, ["Drama"], "Drama"),
    ("Of Human Bondage", 1934, ["Drama"], "Drama"),
    ("The Great Flamarion", 1945, ["Drama", "Crime"], "Drama"),
    ("The Second Woman", 1950, ["Drama", "Mystery"], "Drama"),
    ("The Red House", 1947, ["Drama", "Mystery"], "Drama"),
    ("The Strange Woman", 1946, ["Drama"], "Drama"),
    ("Strange Impersonation", 1946, ["Crime", "Drama"], "Drama"),
    ("Dishonored Lady", 1947, ["Drama", "Crime"], "Drama"),
    ("Quicksand", 1950, ["Crime", "Drama"], "Drama"),
    ("The Outlaw", 1943, ["Western", "Drama"], "Western"),
    # --- Crime / Thriller / Horror ---------------------------------------
    ("D.O.A.", 1950, ["Crime", "Mystery"], "Thriller"),
    ("Kansas City Confidential", 1952, ["Crime", "Drama"], "Thriller"),
    ("The Hitch-Hiker", 1953, ["Crime", "Thriller"], "Thriller"),
    ("Suddenly", 1954, ["Crime", "Thriller"], "Thriller"),
    ("The Fast and the Furious", 1955, ["Action", "Crime"], "Thriller"),
    ("Trapped", 1949, ["Crime", "Drama"], "Thriller"),
    ("Port of New York", 1949, ["Crime", "Drama"], "Thriller"),
    ("The Amazing Mr. X", 1948, ["Mystery", "Thriller"], "Thriller"),
    ("The Devil Bat", 1940, ["Horror"], "Horror"),
    ("Invisible Ghost", 1941, ["Horror"], "Horror"),
    ("The Corpse Vanishes", 1942, ["Horror"], "Horror"),
    ("The Ape Man", 1943, ["Horror"], "Horror"),
    ("One Body Too Many", 1944, ["Horror", "Comedy"], "Horror"),
    ("The Gorilla", 1939, ["Horror", "Comedy"], "Horror"),
    ("House on Haunted Hill", 1959, ["Horror"], "Horror"),
    ("The Terror", 1963, ["Horror"], "Horror"),
    ("Carnival of Souls", 1962, ["Horror"], "Horror"),
    ("Night of the Living Dead", 1968, ["Horror"], "Horror"),
    ("The Last Man on Earth", 1964, ["Horror", "Sci-Fi"], "Horror"),
    ("The Brain That Wouldn't Die", 1962, ["Horror", "Sci-Fi"], "Horror"),
    ("Plan 9 from Outer Space", 1959, ["Sci-Fi", "Horror"], "Horror"),
    ("Bride of the Monster", 1955, ["Horror", "Sci-Fi"], "Horror"),
    ("The Killer Shrews", 1959, ["Horror", "Sci-Fi"], "Horror"),
    ("The Giant Gila Monster", 1959, ["Horror"], "Horror"),
    ("The Beast of Yucca Flats", 1961, ["Horror", "Sci-Fi"], "Horror"),
    ("The Unearthly", 1957, ["Horror", "Sci-Fi"], "Horror"),
    ("Robot Monster", 1953, ["Sci-Fi"], "Horror"),
    ("The Atomic Brain", 1963, ["Sci-Fi"], "Horror"),
    ("The Amazing Transparent Man", 1960, ["Sci-Fi"], "Horror"),
    ("Voyage to the Prehistoric Planet", 1965, ["Sci-Fi"], "Sci-Fi"),
    ("Santa Claus Conquers the Martians", 1964, ["Sci-Fi", "Family"], "Sci-Fi"),
    # --- Western -----------------------------------------------------------
    ("Angel and the Badman", 1947, ["Western", "Romance"], "Western"),
    ("McLintock!", 1963, ["Western", "Comedy"], "Western"),
    ("One-Eyed Jacks", 1961, ["Western"], "Western"),
    ("Vengeance Valley", 1951, ["Western"], "Western"),
    ("Abilene Town", 1946, ["Western"], "Western"),
    ("The Big Trees", 1952, ["Western"], "Western"),
    ("Rage at Dawn", 1955, ["Western"], "Western"),
    ("Captain Kidd", 1945, ["Adventure"], "Adventure"),
    ("The Star Packer", 1934, ["Western"], "Western"),
    ("Blue Steel", 1934, ["Western"], "Western"),
    ("The Lucky Texan", 1934, ["Western"], "Western"),
    ("Randy Rides Alone", 1934, ["Western"], "Western"),
    ("The Trail Beyond", 1934, ["Western"], "Western"),
    ("Paradise Canyon", 1935, ["Western"], "Western"),
    ("The Desert Trail", 1935, ["Western"], "Western"),
    ("The Dawn Rider", 1935, ["Western"], "Western"),
    ("Lawless Range", 1935, ["Western"], "Western"),
    ("Winds of the Wasteland", 1936, ["Western"], "Western"),
    ("Santa Fe Stampede", 1938, ["Western"], "Western"),
    ("The Hurricane Express", 1932, ["Action", "Western"], "Western"),
    # --- Family / Animation ----------------------------------------------
    ("Gulliver's Travels", 1939, ["Animation", "Family", "Adventure"], "Animation"),
    ("The Jungle Book", 1942, ["Animation", "Adventure", "Family"], "Animation"),
    ("The Little Princess", 1939, ["Family", "Drama"], "Family"),
    ("Snow White", 1933, ["Animation", "Family"], "Animation"),
    ("Superman", 1941, ["Animation", "Action", "Sci-Fi"], "Animation"),
    ("Popeye", 1936, ["Animation", "Comedy", "Family"], "Animation"),
    ("Betty Boop", 1933, ["Animation"], "Animation"),
    ("Humpty Dumpty", 1935, ["Animation", "Family"], "Animation"),
    ("The Enchanted Square", 1947, ["Animation", "Family"], "Animation"),
    ("Bimbo's Initiation", 1931, ["Animation", "Comedy"], "Animation"),
    ("Minnie the Moocher", 1932, ["Animation", "Music"], "Animation"),
    ("Swing You Sinners", 1930, ["Animation"], "Animation"),
    # --- Documentary / War ------------------------------------------------
    ("Memphis Belle: A Story of a Flying Fortress", 1944, ["Documentary", "War"], "Documentary"),
    ("Why We Fight", 1942, ["Documentary", "War"], "Documentary"),
    ("The Plow That Broke the Plains", 1936, ["Documentary"], "Documentary"),
    ("The River", 1938, ["Documentary"], "Documentary"),
    ("The Negro Soldier", 1944, ["Documentary", "War"], "Documentary"),
    ("Duck and Cover", 1951, ["Documentary", "Family"], "Documentary"),
    ("The House I Live In", 1945, ["Drama", "Music"], "Documentary"),
    ("December 7th", 1943, ["Documentary", "War"], "Documentary"),
    # --- Misc classics ----------------------------------------------------
    ("Charade", 1963, ["Mystery", "Romance", "Thriller"], "Thriller"),
    ("The Snows of Kilimanjaro", 1952, ["Adventure", "Drama", "Romance"], "Drama"),
    ("The Great Gatsby", 1949, ["Drama"], "Drama"),
    ("The Southerner", 1945, ["Drama"], "Drama"),
    ("The Plainsman", 1936, ["Western"], "Western"),
    ("A Farewell to Arms", 1932, ["Drama", "Romance", "War"], "Drama"),
    ("The Long Day", 1961, ["Drama"], "Drama"),
    ("Second Chorus", 1940, ["Comedy", "Music"], "Comedy"),
    ("The Amazing Adventure", 1936, ["Comedy", "Romance"], "Comedy"),
    ("Something to Sing About", 1937, ["Musical", "Romance"], "Musical"),
    ("Palooka", 1934, ["Comedy"], "Comedy"),
    ("The Gorilla", 1939, ["Horror", "Comedy"], "Horror"),
]

VIDEO_FORMATS = ["h.264", "mpeg4", "512kb mpeg4"]

# Curated overrides after manual review of the Archive.org matches.
# key = candidate title; value = identifier to use instead of the search hit,
# an optional clean title, and an optional year override.
FIXES = {
    "Sunrise": {"identifier": "sunrise-a-song-of-two-humans-f.-w.-murnau-1927", "title": "Sunrise: A Song of Two Humans"},
    "Murder!": {"identifier": "murder-1930_202601"},
    "The Last Man on Earth": {"identifier": "the-last-man-on-earth-1964-with-vincent-price-de-oldify", "year": 1964},
    "Duck Soup": {"title": "Duck Soup (1927)", "year": 1927, "kind": "Comedy"},
    "D.O.A.": {"year": 1950},
    "The General": {"year": 1926},
    "Popeye": {"title": "Popeye the Sailor Meets Sinbad the Sailor"},
    "Why We Fight": {"title": "Why We Fight: Prelude to War"},
    "Humpty Dumpty": {"title": "The Greedy Humpty Dumpty"},
    "Alice in Wonderland": {"title": "Alice in Wonderland (1915)", "year": 1915},
    "The Kid": {"identifier": "Brzdac1921"},
    "Shoulder Arms": {"identifier": "shoulder-arms-1918-charlie-chaplin-short"},
    "Sunnyside": {"identifier": "videoplayback-2_202009"},
    "The Idle Class": {"identifier": "charlot-et-le-masque-de-fer-1932-en-francais-hd-the-idle-class"},
    "Doctor Jekyll and Mr. Hyde": {"identifier": "Dr.JekyllAndMr.Hyde1920DirectorJohnS.Robertson"},
    "Robin Hood": {"identifier": "RobinHood1922_201406"},
    "The Man Who Knew Too Much": {"identifier": "themanwhoknewtoomuch"},
    "The Lady Vanishes": {"identifier": "the-lady-vanishes-1938"},
    "Arsenic and Old Lace": {"identifier": "arsenic.and.-old.-lace.-1944."},
    "Horse Feathers": {"identifier": "19FreeDownloadAmpStreamingInternetArchive"},
    "The Music Box": {"identifier": "laurel-and-hardy-the-music-box-color-version-with-mgm-lion-logo-and-ending-fanfare"},
    "Another Fine Mess": {"identifier": "another-fine-mess_1930"},
    "Busy Bodies": {"identifier": "laurel-and-hardy-busy-bodies"},
    "Towed in a Hole": {"identifier": "LaurelAndHardyTowedInAHole1932Colorized1991"},
}

# Search hits that were reviewed and rejected (wrong film, trailer only,
# or not actually public domain). Keyed by identifier.
REJECT = {
    "the-jungle-book_202408",     # collection of Disney VHS rips, not PD
    "16-p-536",                   # unrelated National Archives item
    "way-out-west_1930",          # unverifiable upload
}

# Candidates to skip entirely when nothing reliable could be found.
SKIP = {
    "Pack Up Your Troubles", "Big Business", "Sons of the Desert", "The Little Fugitive",
    "Betty Boop",  # duplicate of Snow White
    "Never Give a Sucker an Even Break",  # unreliable video-rip upload
    "It's a Gift",  # only a same-named silent short could be found
}

# Notable people per title, so search matches "chaplin" or "lugosi" even when
# Archive.org has no director field. Keyed by candidate title.
PEOPLE = {
    "The Kid": "Charles Chaplin", "The Gold Rush": "Charles Chaplin", "The Circus": "Charles Chaplin",
    "A Woman of Paris": "Charles Chaplin", "The Pilgrim": "Charles Chaplin", "Shoulder Arms": "Charles Chaplin",
    "A Dog's Life": "Charles Chaplin", "The Immigrant": "Charles Chaplin", "Easy Street": "Charles Chaplin",
    "The Adventurer": "Charles Chaplin", "The Vagabond": "Charles Chaplin", "One A.M.": "Charles Chaplin",
    "The Floorwalker": "Charles Chaplin", "The Rink": "Charles Chaplin", "The Pawnshop": "Charles Chaplin",
    "Behind the Screen": "Charles Chaplin", "The Count": "Charles Chaplin", "The Fireman": "Charles Chaplin",
    "The Cure": "Charles Chaplin", "Sunnyside": "Charles Chaplin", "A Day's Pleasure": "Charles Chaplin",
    "Pay Day": "Charles Chaplin", "The Idle Class": "Charles Chaplin", "Nice and Friendly": "Charles Chaplin",
    "The General": "Buster Keaton", "Sherlock Jr.": "Buster Keaton", "Steamboat Bill, Jr.": "Buster Keaton",
    "The Navigator": "Buster Keaton", "Seven Chances": "Buster Keaton", "Our Hospitality": "Buster Keaton",
    "Three Ages": "Buster Keaton", "The Playhouse": "Buster Keaton", "One Week": "Buster Keaton", "Cops": "Buster Keaton",
    "The Haunted House": "Buster Keaton", "The Boat": "Buster Keaton", "The Electric House": "Buster Keaton",
    "The Blacksmith": "Buster Keaton", "The Frozen North": "Buster Keaton", "Go West": "Buster Keaton",
    "College": "Buster Keaton", "The Cameraman": "Buster Keaton",
    "Safety Last!": "Harold Lloyd", "The Kid Brother": "Harold Lloyd", "Speedy": "Harold Lloyd",
    "Girl Shy": "Harold Lloyd", "The Freshman": "Harold Lloyd", "Grandma's Boy": "Harold Lloyd",
    "Blackmail": "Alfred Hitchcock", "The Lodger": "Alfred Hitchcock", "The Man Who Knew Too Much": "Alfred Hitchcock",
    "The 39 Steps": "Alfred Hitchcock", "Secret Agent": "Alfred Hitchcock", "Sabotage": "Alfred Hitchcock",
    "Young and Innocent": "Alfred Hitchcock", "The Lady Vanishes": "Alfred Hitchcock",
    "Jamaica Inn": "Alfred Hitchcock", "Murder!": "Alfred Hitchcock",
    "The Devil Bat": "Béla Lugosi", "Invisible Ghost": "Béla Lugosi", "The Corpse Vanishes": "Béla Lugosi",
    "The Ape Man": "Béla Lugosi", "One Body Too Many": "Béla Lugosi", "The Gorilla": "Béla Lugosi",
    "Bride of the Monster": "Béla Lugosi",
    "Angel and the Badman": "John Wayne", "McLintock!": "John Wayne", "The Star Packer": "John Wayne",
    "Blue Steel": "John Wayne", "The Lucky Texan": "John Wayne", "Randy Rides Alone": "John Wayne",
    "The Trail Beyond": "John Wayne", "Paradise Canyon": "John Wayne", "The Desert Trail": "John Wayne",
    "The Dawn Rider": "John Wayne", "Lawless Range": "John Wayne", "Winds of the Wasteland": "John Wayne",
    "The Hurricane Express": "John Wayne",
    "The Bank Dick": "W.C. Fields",
    "Animal Crackers": "Marx Brothers", "The Cocoanuts": "Marx Brothers", "Horse Feathers": "Marx Brothers",
    "Duck Soup": "Laurel and Hardy", "The Music Box": "Laurel and Hardy", "Helpmates": "Laurel and Hardy",
    "Two Tars": "Laurel and Hardy", "The Battle of the Century": "Laurel and Hardy",
    "Another Fine Mess": "Laurel and Hardy", "Busy Bodies": "Laurel and Hardy", "Towed in a Hole": "Laurel and Hardy",
    "The Stranger": "Orson Welles",
    "House on Haunted Hill": "Vincent Price", "The Last Man on Earth": "Vincent Price", "The Terror": "Vincent Price, Boris Karloff, Jack Nicholson",
    "His Girl Friday": "Cary Grant, Rosalind Russell", "Arsenic and Old Lace": "Cary Grant",
    "The Awful Truth": "Cary Grant, Irene Dunne", "The Amazing Adventure": "Cary Grant",
    "Charade": "Cary Grant, Audrey Hepburn",
    "My Favorite Brunette": "Bob Hope, Dorothy Lamour",
    "Royal Wedding": "Fred Astaire", "Second Chorus": "Fred Astaire",
    "Nothing Sacred": "Carole Lombard, Fredric March", "Made for Each Other": "Carole Lombard, James Stewart",
    "Of Human Bondage": "Leslie Howard, Bette Davis", "Scarlet Street": "Edward G. Robinson",
    "The Strange Woman": "Hedy Lamarr", "Vengeance Valley": "Burt Lancaster", "The Big Trees": "Kirk Douglas",
    "One-Eyed Jacks": "Marlon Brando", "Father's Little Dividend": "Spencer Tracy, Elizabeth Taylor",
    "The Little Princess": "Shirley Temple", "The Inspector General": "Danny Kaye",
    "Cyrano de Bergerac": "José Ferrer", "A Farewell to Arms": "Gary Cooper, Helen Hayes",
    "Captain Kidd": "Charles Laughton, Randolph Scott", "Suddenly": "Frank Sinatra",
    "Till the Clouds Roll By": "Frank Sinatra, Judy Garland", "The House I Live In": "Frank Sinatra",
    "The Unearthly": "John Carradine", "The Little Shop of Horrors": "Roger Corman, Jack Nicholson",
    "Something to Sing About": "James Cagney", "Snow White": "Betty Boop, Cab Calloway",
    "Minnie the Moocher": "Betty Boop, Cab Calloway", "Popeye": "Popeye",
    "Speedy": "Harold Lloyd, Babe Ruth", "The Man Who Knew Too Much": "Alfred Hitchcock, Peter Lorre",
    "The 39 Steps": "Alfred Hitchcock, Robert Donat",
    "Nosferatu": "F.W. Murnau, Max Schreck", "Faust": "F.W. Murnau", "Sunrise": "F.W. Murnau",
    "The Mark of Zorro": "Douglas Fairbanks", "Robin Hood": "Douglas Fairbanks", "The Thief of Bagdad": "Douglas Fairbanks",
    "The Hunchback of Notre Dame": "Lon Chaney", "The Phantom of the Opera": "Lon Chaney",
    "Doctor Jekyll and Mr. Hyde": "John Barrymore",
    "Pandora's Box": "Louise Brooks", "Diary of a Lost Girl": "Louise Brooks", "The Wind": "Lillian Gish",
    "A Trip to the Moon": "Georges Méliès", "Metropolis": "Fritz Lang",
    "Gulliver's Travels": "Max Fleischer", "The Hurricane Express": "John Wayne",
    "Memphis Belle: A Story of a Flying Fortress": "William Wyler", "Why We Fight": "Frank Capra",
    "December 7th": "John Ford", "The Hitch-Hiker": "Ida Lupino",
    "Night of the Living Dead": "George Romero", "Plan 9 from Outer Space": "Ed Wood",
    "Disorder in the Court": "Three Stooges", "Malice in the Palace": "Three Stooges",
    "Brideless Groom": "Three Stooges", "Sing a Song of Six Pants": "Three Stooges",
}


def get_json(url, tries=3):
    for attempt in range(tries):
        try:
            req = urllib.request.Request(url, headers=UA)
            with urllib.request.urlopen(req, timeout=40) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except Exception as exc:  # noqa: BLE001
            if attempt == tries - 1:
                print(f"  !! GET failed {url[:90]}: {exc}", file=sys.stderr)
                return None
            time.sleep(1.5 * (attempt + 1))


def norm(s):
    return re.sub(r"[^a-z0-9]+", " ", (s or "").lower()).strip()


def strip_html(s):
    if isinstance(s, (list, tuple)):
        s = " ".join(str(part) for part in s)
    s = html.unescape(re.sub(r"<[^>]+>", " ", s or ""))
    return re.sub(r"\s+", " ", s).strip()


def search(title, licensed_only=True):
    q = f'title:({title}) AND mediatype:movies'
    if licensed_only:
        q += ' AND licenseurl:(*publicdomain*)'
    url = (
        f"{ARCHIVE}/advancedsearch.php?q={urllib.parse.quote(q)}"
        "&fl[]=identifier&fl[]=title&fl[]=year&fl[]=downloads&fl[]=licenseurl&fl[]=collection"
        "&rows=20&sort[]=downloads+desc&output=json"
    )
    data = get_json(url)
    return (data or {}).get("response", {}).get("docs", [])


JUNK_ID = re.compile(r"videoplayback|upload|copy.of|^copy|^[a-z0-9]{8,}$|tmdb\d+$", re.I)


def title_score(target, doc_title, want_year, doc_year):
    """Return a relevance score, or -1 when the document is not the film."""
    t_words = set(norm(target).split(" "))
    d_norm = norm(doc_title)
    d_words = set(d_norm.split(" "))
    if not t_words or not d_words:
        return -1

    def year_delta():
        try:
            return abs(int(str(doc_year)[:4]) - want_year)
        except Exception:  # noqa: BLE001
            return None

    if d_norm == norm(target):
        score = 100
    elif t_words <= d_words:
        # Every target word appears, but the document title says more.
        delta = year_delta()
        if delta is None or delta > 2:
            return -1
        score = 40
    else:
        return -1

    delta = year_delta()
    if delta is not None:
        score += max(0, 30 - delta * 6)
    return score


def pick_video(files):
    """Prefer the small web derivative Archive.org generates (h.264 IA),
    then the 512Kb version, and only fall back to a large source file."""
    tiers = {"h.264": [], "512kb": [], "mpeg4": []}
    for f in files or []:
        name = f.get("name") or ""
        if not name.lower().endswith((".mp4", ".m4v")):
            continue
        if re.search(r"trailer|sample|preview|teaser", name, re.I):
            continue
        fmt = (f.get("format") or "").lower()
        size = int(f.get("size") or 0)
        if size < 20_000_000:
            continue
        if fmt.startswith("h.264"):
            tiers["h.264"].append((size, name))
        elif fmt.startswith("512kb"):
            tiers["512kb"].append((size, name))
        elif fmt.startswith("mpeg4"):
            tiers["mpeg4"].append((size, name))

    for tier in ("h.264", "512kb", "mpeg4"):
        if tiers[tier]:
            size, name = min(tiers[tier])
            return name, tier, size
    return None


UPLOADER_CHATTER = re.compile(
    r"\b(I|I've|I'm|me|my|myself|opinions|wankers|uploaded|subscribe|donate|disclaimer|my channel)\b",
    re.I,
)


def clean_description(desc, title, year):
    curated = LOGLINES.get(title)
    if curated:
        return curated
    if isinstance(desc, (list, tuple)):
        desc = " ".join(str(part) for part in desc)
    desc = strip_html(desc)
    desc = re.sub(r"^(taken from imdb\s*:?\s*)", "", desc, flags=re.I)
    desc = re.sub(r"★+", "", desc)
    desc = re.sub(r"\bCC\s*:", "", desc)
    desc = re.sub(r"\[\d{1,2}:\d{2}(?::\d{2})?\]", "", desc)
    desc = re.sub(r"\s+", " ", desc).strip(" -|")
    if len(desc) < 40 or UPLOADER_CHATTER.search(desc) or "http" in desc:
        return f"A public-domain classic from {year}, streamed courtesy of the Internet Archive."
    return desc[:600]


def build_entry(candidate, identifier, downloads, licenseurl):
    title, year, genres, kind = candidate
    meta = get_json(f"{ARCHIVE}/metadata/{identifier}")
    if not meta or meta.get("is_dark"):
        return None
    m = meta.get("metadata") or {}
    video = pick_video(meta.get("files"))
    if not video:
        return None
    fix = FIXES.get(title, {})
    clean_title = fix.get("title") or title
    final_year = fix.get("year") or year
    director = m.get("director") or ""
    if isinstance(director, (list, tuple)):
        director = ", ".join(str(d) for d in director)
    return {
        "id": identifier,
        "title": clean_title,
        "year": final_year,
        "runtime": m.get("runtime") or "",
        "director": director,
        "people": [p.strip() for p in PEOPLE.get(title, "").split(",") if p.strip()],
        "description": clean_description(m.get("description"), title, final_year),
        "genres": genres,
        "kind": fix.get("kind") or kind,
        "file": video[0],
        "format": video[1],
        "size": video[2],
        "downloads": downloads or 0,
        "license": m.get("licenseurl") or licenseurl or "",
    }


def resolve(candidate):
    title, year, genres, kind = candidate
    if title in SKIP:
        return None
    fix = FIXES.get(title, {})
    if fix.get("identifier"):
        entry = build_entry(candidate, fix["identifier"], 0, "")
        if entry:
            entry["score"] = 100
        return entry

    docs = [d for d in search(title, True) if d.get("identifier") not in REJECT]
    if not docs:
        docs = [d for d in search(title, False) if d.get("identifier") not in REJECT]
    target = norm(title)

    def score(doc):
        s = title_score(target, doc.get("title"), year, doc.get("year"))
        if s < 0:
            return -1
        if str(doc.get("licenseurl") or "").lower().find("publicdomain") >= 0:
            s += 25
        colls = doc.get("collection") or []
        if isinstance(colls, str):
            colls = [colls]
        if "feature_films" in colls:
            s += 10
        if JUNK_ID.search(doc.get("identifier") or ""):
            s -= 15
        s += min(20, (doc.get("downloads") or 0) / 200000)
        return s

    ranked = sorted(((score(d), d) for d in docs), key=lambda x: -x[0])
    for sc, doc in ranked:
        if sc < 0:
            continue
        entry = build_entry(candidate, doc["identifier"], doc.get("downloads"), doc.get("licenseurl"))
        if entry:
            entry["score"] = round(sc, 1)
            return entry
    return None


def main():
    out_path = sys.argv[1] if len(sys.argv) > 1 else "/tmp/classics_raw.json"
    seen_titles = set()
    cands = []
    for c in CANDIDATES:
        key = (norm(c[0]), c[1])
        if key in seen_titles:
            continue
        seen_titles.add(key)
        cands.append(c)

    print(f"Resolving {len(cands)} titles...", file=sys.stderr)
    results = []
    with ThreadPoolExecutor(max_workers=6) as pool:
        for cand, res in zip(cands, pool.map(resolve, cands)):
            if res:
                results.append(res)
                print(f"  ok   {cand[0]} ({cand[1]}) -> {res['title']} [{res['year']}] <{res['id']}> [{res['format']}]", file=sys.stderr)
            else:
                print(f"  MISS {cand[0]} ({cand[1]})", file=sys.stderr)

    # Stable, presentation-friendly order: by kind then year.
    results.sort(key=lambda r: (r["kind"], str(r["year"] or ""), r["title"]))
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(results, fh, indent=2, ensure_ascii=False)
    print(f"\nWrote {len(results)} items to {out_path}", file=sys.stderr)


if __name__ == "__main__":
    main()
