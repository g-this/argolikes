"""Static configuration: sources, municipalities, localities, categories."""

USER_AGENT = "ArgolikesBot/1.0 (+https://argolikes.gr/oroi)"  # HTTP headers must be ASCII
HTTP_TIMEOUT = 25

# How often each kind of data is refreshed (minutes). The workflow runs every 15'.
REFRESH_MINUTES = {"news": 15, "quakes": 15, "pharmacies": 60, "weather": 15, "namedays": 60,
                   "power": 60, "water_tests": 360, "push": 0,
                   "fuel": 360, "geo": 60, "venues": 360, "beaches": 60, "timetables": 360, "mountains": 60, "fire": 60, "diavgeia": 360, "posters": 180, "photos": 60, "cleanup": 1440}

# Max new articles summarised per run (keeps Gemini usage inside the free tier).
MAX_NEW_ARTICLES_PER_RUN = 10

# Google News searches cover the whole of Argolida: the main towns plus the edges
# (Κιβέρι and Αχλαδόκαμπος towards Arcadia, Ερμιόνη/Πόρτο Χέλι in the south).
GNEWS_PLACES = ["Αργολίδα", "Αργολίδας", "Άργος", "Ναύπλιο", "Ερμιονίδα", "Επίδαυρος", "Κρανίδι",
                "Λυγουριό", "Πόρτο Χέλι", "Πορτοχέλι", "Ερμιόνη", "Τολό", "Νέα Κίος", "Κιβέρι",
                "Αχλαδόκαμπος", "Μυκήνες", "Ασίνη"]


# Roads into Argolida are named after its towns in the genitive ("Κορίνθου – Άργους") or by the Moreas
# tunnels and junctions near it.
ROAD_PLACES = GNEWS_PLACES + ["Άργους", "Ναυπλίου", "Αρτεμίσιο", "Αρτεμισίου", "Στέρνα", "Νεμέα", "Λυρκεία"]


def gnews(terms: list[str], when: str, sites: list[str] | None = None, places: list[str] | None = None) -> str:
    from urllib.parse import quote
    q = lambda xs: "(" + " OR ".join(f'"{x}"' if " " in x else x for x in xs) + ")"
    site = (" (" + " OR ".join(f"site:{s}" for s in sites) + ")") if sites else ""
    return ("https://news.google.com/rss/search?q=" + quote(f"{q(places or GNEWS_PLACES)} {q(terms)}{site} when:{when}")
            + "&hl=el&gl=GR&ceid=GR:el")


def gnews_site(site: str, terms: list[str], when: str) -> str:
    """Google News search limited to one site, any place (for official sites that block us)."""
    from urllib.parse import quote
    q = "(" + " OR ".join(f'"{x}"' if " " in x else x for x in terms) + ")"
    return ("https://news.google.com/rss/search?q=" + quote(f"site:{site} {q} when:{when}")
            + "&hl=el&gl=GR&ceid=GR:el")


def gnews_gov(terms: list[str], when: str) -> str:
    """Google News search limited to official sites (*.gov.gr), any place in Greece."""
    from urllib.parse import quote
    q = "(" + " OR ".join(f'"{x}"' if " " in x else x for x in terms) + ")"
    return ("https://news.google.com/rss/search?q=" + quote(f"site:gov.gr {q} when:{when}")
            + "&hl=el&gl=GR&ceid=GR:el")


# News sources. Only RSS feeds; we never copy their text, only summarise and link.
SOURCES = [
    {
        "key": "argolika",
        "name": "argolika.gr",
        "feed": "https://argolika.gr/feed/",
        "full_text_in_feed": True,   # content:encoded has the article body
    },
    {
        "key": "anagnostis",
        "name": "anagnostis.org",
        "feed": "https://anagnostis.org/feed/",
        "full_text_in_feed": False,  # excerpt only -> fetch the article page
    },
    {
        "key": "argolikeseidhseis",
        "name": "argolikeseidhseis.gr",
        # Blogger feed; redirect=false avoids the FeedBurner redirect.
        "feed": "https://www.argolikeseidhseis.gr/feeds/posts/default?alt=rss&redirect=false&max-results=25",
        "full_text_in_feed": True,
    },
    # WordPress API with news categories only: no Απόψεις-Σχόλια (17), Παραπολιτικά (40),
    # Αγγελίες (20), Εκκλησιαστικά (35) or the Argosaronic islands.
    {
        "key": "argolida24",
        "name": "argolida24.gr",
        "wp_api": ["https://argolida24.gr/wp-json/wp/v2/posts?categories=6,7,8,9,10,21,29,2,34"],
        "full_text_in_feed": True,
    },
    # News categories only: no job ads, small ads, national news or live/TV posts.
    {
        "key": "argolidaplanet",
        "name": "argolidaplanet.com",
        "wp_api": ["https://argolidaplanet.com/wp-json/wp/v2/posts?categories=40,1028,1083,48,529,46"],
        "full_text_in_feed": True,
    },
    {   # Blogger feed, like argolikeseidhseis
        "key": "argonafplia",
        "name": "argonafplia.gr",
        "feed": "https://www.argonafplia.gr/feeds/posts/default?alt=rss&redirect=false&max-results=25",
        "full_text_in_feed": True,
    },
    {   # Official municipality announcements (events, closed roads, works in every village)
        "key": "ermionida-gov",
        "backfill_days": 90,  # official announcements stay valid for weeks
        "name": "Δήμος Ερμιονίδας",
        "feed": "https://www.ermionida.gr/feed/",
        "full_text_in_feed": True,
    },
    # National/regional news sites via Google News search: only Argolida water/power cuts.
    # Article pages sit behind Google redirects, so the AI works from headline + snippet.
    {
        "key": "gnews-outages",
        "name": "Google News",
        "feed": gnews(["διακοπή ρεύματος", "διακοπές ρεύματος", "διακοπή νερού", "διακοπές νερού", "διακοπή υδροδότησης", "χωρίς ρεύμα", "χωρίς νερό"], "7d"),
        "full_text_in_feed": True,
        "allow_short_text": True,
        "low_priority": True,  # local sources first, these only with what quota is left
        "only_categories": ["Διακοπές", "Έκτακτο"],
    },
    # 112 messages and fire-risk warnings for Argolida, as reported in the news. The Civil Protection
    # fire-risk map is only published as an image, so we rely on the reports that list the regions.
    {
        "key": "gnews-alerts",
        "name": "Google News",
        "feed": gnews(["112", "κίνδυνος πυρκαγιάς", "κίνδυνο πυρκαγιάς", "κατηγορία κινδύνου", "έκτακτο δελτίο", "εκκένωση"], "2d"),
        "full_text_in_feed": True,
        "allow_short_text": True,
        "only_categories": ["Έκτακτο"],
    },
    # Public hiring, ΔΥΠΑ/ΑΣΕΠ programmes and job schemes for Argolida.
    {
        "key": "gnews-jobs",
        "name": "Google News",
        "feed": gnews(["προσλήψεις", "πρόσληψη", "θέσεις εργασίας", "ΔΥΠΑ", "ΑΣΕΠ", "κοινωφελούς εργασίας", "πρόγραμμα απασχόλησης"], "7d"),
        "full_text_in_feed": True,
        "allow_short_text": True,
        "low_priority": True,
        "only_categories": ["Αιτήσεις & Προσλήψεις"],
    },
    # National public bodies: only benefits, platforms that open and deadlines for ordinary people.
    # "national": they never name Argolida, so they skip the Argolida check (see news.py).
    {
        "key": "aade",
        "name": "ΑΑΔΕ",
        # aade.gr refuses automated requests (also through our relay) and has no feed: via Google News.
        "feed": gnews_site("aade.gr", ["επίδομα", "επιδόματος", "προθεσμία", "πληρωμή", "πλατφόρμα", "δηλώσεις", "αιτήσεις"], "7d"),
        "full_text_in_feed": True,
        "allow_short_text": True,
        "national": True,
        "low_priority": True,
        "only_categories": ["Επιδόματα & Προθεσμίες"],
    },
    # Official sources through Google News, always limited to Argolida places (their own sites have no
    # usable feed or block the runners). Facts only, written neutrally; the AI still checks Argolida.
    {
        "key": "gnews-astynomia",
        "name": "Ελληνική Αστυνομία",
        "feed": gnews(["συνελήφθη", "συνελήφθησαν", "σύλληψη", "τροχαίο", "ληστεία", "κλοπή", "ανακοίνωση"], "3d",
                      sites=["astynomia.gr"]),
        "full_text_in_feed": True,
        "allow_short_text": True,
        "only_categories": ["Αστυνομικά & Ατυχήματα", "Έκτακτο"],
    },
    {
        "key": "gnews-fire",
        "name": "Πυροσβεστική",
        "feed": gnews(["πυρκαγιά", "πυρκαγιές", "φωτιά"], "2d", sites=["fireservice.gr", "civilprotection.gov.gr"]),
        "full_text_in_feed": True,
        "allow_short_text": True,
        "only_categories": ["Έκτακτο", "Αστυνομικά & Ατυχήματα"],
    },
    {
        "key": "gnews-sea",
        "name": "Google News",
        "feed": gnews(["απαγορευτικό απόπλου", "Λιμενικό", "Λιμεναρχείο", "διάσωση"], "2d"),
        "full_text_in_feed": True,
        "allow_short_text": True,
        "low_priority": True,
        "only_categories": ["Έκτακτο", "Αστυνομικά & Ατυχήματα"],
    },
    {
        "key": "gnews-roads",
        "name": "Google News",
        "feed": gnews(["κυκλοφοριακές ρυθμίσεις", "διακοπή κυκλοφορίας", "κλειστός δρόμος", "κατολίσθηση", "Μορέας"],
                      "3d", places=ROAD_PLACES),
        "full_text_in_feed": True,
        "allow_short_text": True,
        "low_priority": True,
        "only_categories": ["Έκτακτο", "Κοινωνία", "Αστυνομικά & Ατυχήματα"],
    },
    # Municipal council meetings: the invitation's date goes to the calendar, its main topics in the story.
    {
        "key": "gnews-councils",
        "name": "Google News",
        "feed": gnews(["δημοτικό συμβούλιο", "δημοτικού συμβουλίου", "ημερήσια διάταξη", "συνεδρίαση",
                       "περιφερειακό συμβούλιο"], "7d"),
        "full_text_in_feed": True,
        "allow_short_text": True,
        "low_priority": True,
        "only_categories": ["Αυτοδιοίκηση & Πολιτική"],
    },
    # Local sport: football (ΕΠΣ Αργολίδας), basketball, volleyball, athletics; results and fixtures.
    {
        "key": "gnews-sports",
        "name": "Google News",
        "feed": gnews(["ΕΠΣ Αργολίδας", "ποδόσφαιρο", "μπάσκετ", "βόλεϊ", "αγώνας", "πρωτάθλημα", "κύπελλο",
                       "Παναργειακός", "Πανναυπλιακός", "Ερμιονίδα"], "3d"),
        "full_text_in_feed": True,
        "allow_short_text": True,
        "low_priority": True,
        "only_categories": ["Αθλητικά"],
    },
    # Blood donations and volunteer actions: dated, so they reach the calendar.
    {
        "key": "gnews-volunteer",
        "name": "Google News",
        "feed": gnews(["αιμοδοσία", "εθελοντική αιμοδοσία", "εθελοντές", "εθελοντική δράση", "καθαρισμός παραλίας",
                       "δενδροφύτευση"], "7d"),
        "full_text_in_feed": True,
        "allow_short_text": True,
        "low_priority": True,
        "only_categories": ["Εκδηλώσεις", "Υγεία & Παιδεία", "Κοινωνία"],
    },
    # Concerts, plays and festivals announced months ahead (summer tours, presales, posters): they go to
    # the calendar on their own date, however far ahead.
    {
        "key": "gnews-events-ahead",
        "name": "Google News",
        "feed": gnews(["συναυλία", "συναυλίες", "παράσταση", "φεστιβάλ", "περιοδεία", "προπώληση", "εισιτήρια",
                       "καλοκαιρινή", "summer tour"], "14d"),
        "full_text_in_feed": True,
        "allow_short_text": True,
        "low_priority": True,
        "only_categories": ["Εκδηλώσεις"],
    },
    # Dates for the year calendar (elections, school closures, end of lessons): never published as news,
    # only the date and our own short label go to /imerologio, with a link to the report.
    {
        "key": "gnews-calendar",
        "name": "Google News",
        "feed": ("https://news.google.com/rss/search?q=" + __import__("urllib.parse").parse.quote(
            '("ημερομηνία εκλογών" OR "προκήρυξη εκλογών" OR "κλειστά τα σχολεία" OR "λήξη μαθημάτων" '
            'OR "έκτακτη αργία" OR "πρόγραμμα Πανελλαδικών" OR "ανοιχτά τα καταστήματα την Κυριακή") when:2d') + "&hl=el&gl=GR&ceid=GR:el"),
        "full_text_in_feed": True,
        "allow_short_text": True,
        "national": True,
        "low_priority": True,
        "calendar_only": True,
    },
    # Housing and support programmes announced by ministries and ΔΥΠΑ (Σπίτι μου, Market Pass, Ανακαινίζω...),
    # through Google News limited to *.gov.gr: ministry sites often block GitHub runners or have no RSS.
    {
        "key": "gnews-gov-programmes",
        "name": "Google News (gov.gr)",
        "feed": gnews_gov(["Σπίτι μου", "Market Pass", "Ανακαινίζω", "επίδομα", "πλατφόρμα", "αιτήσεις",
                           "πρόγραμμα", "ΔΥΠΑ", "voucher", "ενίσχυση", "πληρωμή", "πληρωμής συντάξεων",
                           "συντάξεων", "δώρο Χριστουγέννων", "δώρο Πάσχα", "προπληρωμή"], "3d"),
        "full_text_in_feed": True,
        "allow_short_text": True,
        "national": True,
        "low_priority": True,
        "only_categories": ["Επιδόματα & Προθεσμίες"],
    },
    {
        "key": "opeka",
        "name": "ΟΠΕΚΑ",
        "feed": "https://opeka.gov.gr/feed/",
        "full_text_in_feed": False,
        "national": True,
        "low_priority": True,
        "only_categories": ["Επιδόματα & Προθεσμίες"],
    },
    # Official sites (public bodies) through their WordPress API. Only news-type categories:
    # no council invitations, tenders or the mayor's opinion articles.
    {
        "key": "argos-gov",
        "backfill_days": 90,  # official announcements stay valid for weeks
        "name": "Δήμος Άργους-Μυκηνών",
        "wp_api": ["https://argos.gov.gr/wp-json/wp/v2/posts?categories=1,65,64",
                   "https://argos.gov.gr/wp-json/wp/v2/ekdiloseis"],
        "full_text_in_feed": True,
        "municipality": "argous-mykinon",
    },
    {
        "key": "nafplio-gov",
        "backfill_days": 90,  # official announcements stay valid for weeks
        "name": "Δήμος Ναυπλιέων",
        # The WordPress API answers 403 to us; the RSS feed is read instead (many items are only a PDF link).
        "feed": "https://nafplio.gr/feed/",
        "full_text_in_feed": True,
        "allow_short_text": True,
        "municipality": "nafplieon",
    },
    {
        "key": "gnews-nafplio-gov",
        "name": "Δήμος Ναυπλιέων",
        "feed": gnews(["ανακοίνωση", "πρόσκληση", "διακοπή", "εκδήλωση", "προκήρυξη", "δήμαρχος"], "7d", sites=["nafplio.gr"]),
        "full_text_in_feed": True,
        "allow_short_text": True,
        "low_priority": True,
        "municipality": "nafplieon",
    },
    {
        "key": "epidavros-gov",
        "backfill_days": 90,  # official announcements stay valid for weeks
        "name": "Δήμος Επιδαύρου",
        "wp_api": ["https://epidavros.gr/municipality/wp-json/wp/v2/posts?categories=18,20,12,70,120,123"],
        "full_text_in_feed": True,
        "municipality": "epidavrou",
    },
    {
        "key": "ppel-argolida",
        "backfill_days": 90,  # official announcements stay valid for weeks
        "name": "Περιφέρεια Πελοποννήσου — Π.Ε. Αργολίδας",
        "wp_api": ["https://www.ppel.gov.gr/wp-json/wp/v2/posts?categories=332"],
        "full_text_in_feed": True,
    },
    # Bus company: route changes, moved stops, extra and cancelled routes.
    {
        "key": "ktel-argolida",
        "backfill_days": 90,  # official announcements stay valid for weeks
        "name": "ΚΤΕΛ Αργολίδας",
        "wp_api": ["https://www.ktelargolida.gr/wp-json/wp/v2/posts?categories=94,97,100,40"],
        "full_text_in_feed": True,
        "only_categories": ["Διακοπές", "Έκτακτο", "Κοινωνία", "Εκδηλώσεις"],
    },
    # Secondary education office: school closures, hiring of substitute teachers and enrolments.
    {
        "key": "dide-argolida",
        "backfill_days": 90,  # official announcements stay valid for weeks
        "name": "Δ/νση Δευτεροβάθμιας Εκπαίδευσης Αργολίδας",
        "feed": "https://dide.arg.sch.gr/site/?feed=rss2",
        "full_text_in_feed": True,
        "low_priority": True,
        "only_categories": ["Έκτακτο", "Αιτήσεις & Προσλήψεις", "Εγγραφές & Voucher", "Υγεία & Παιδεία"],
    },
    # Primary education office (sch.gr blog): same as above.
    {
        "key": "dipe-argolida",
        "backfill_days": 90,  # official announcements stay valid for weeks
        "name": "Δ/νση Πρωτοβάθμιας Εκπαίδευσης Αργολίδας",
        "feed": "https://blogs.sch.gr/dipearg/feed/",
        "full_text_in_feed": True,
        "low_priority": True,
        "only_categories": ["Έκτακτο", "Αιτήσεις & Προσλήψεις", "Εγγραφές & Voucher", "Υγεία & Παιδεία"],
    },
    # Chamber of commerce (Strapi CMS): news, events and funding programmes for local businesses.
    # Nationwide seminars and laws are dropped by the AI's is_argolida check.
    {
        "key": "arcci",
        "backfill_days": 90,  # official announcements stay valid for weeks
        "name": "Επιμελητήριο Αργολίδας",
        "strapi_api": [
            "https://cms.arcci.gr/api/pages/?filters%5Bcategories%5D%5Bid%5D%5B%24eq%5D=" + cat
            + "&pagination%5BpageSize%5D=10&locale=el&sort%5B0%5D=published%3Adesc"
            for cat in ("1", "2", "3")  # Νέα - Ανακοινώσεις, Εκδηλώσεις, Προγράμματα
        ],
        "strapi_link": "https://www.arcci.gr/page/{id}",
        "full_text_in_feed": True,
        "low_priority": True,
    },
    # Water utilities: only outage/alert announcements are published from these.
    {   # Water cuts (3), press releases (7) and water analyses (6, for "unfit to drink" notices);
        # board-meeting notices and routine analyses get filtered out.
        "key": "deya-arm",
        "backfill_days": 90,  # official announcements stay valid for weeks
        "name": "ΔΕΥΑ Άργους-Μυκηνών",
        "wp_api": ["https://deya-arm.gr/wp-json/wp/v2/posts?categories=3,7,6"],
        "full_text_in_feed": True,
        "only_categories": ["Διακοπές", "Έκτακτο", "Κοινωνία", "Οικονομία & Αγροτικά"],
        "municipality": "argous-mykinon",
    },
    {
        "key": "deyan",
        "backfill_days": 90,  # official announcements stay valid for weeks
        "name": "ΔΕΥΑ Ναυπλιέων",
        "feed": "https://deyan.gr/feed/",
        "full_text_in_feed": False,
        "only_categories": ["Διακοπές", "Έκτακτο"],
        "outage_feed_category": "ΔΙΑΚΟΠΗ ΥΔΡΟΔΟΤΗΣΗΣ",
        "municipality": "nafplieon",
    },
    {
        "key": "deyaer",
        "backfill_days": 90,  # official announcements stay valid for weeks
        "name": "ΔΕΥΑ Ερμιονίδας",
        "feed": "https://deyaer.wordpress.com/feed/",
        "full_text_in_feed": True,
        "only_categories": ["Διακοπές", "Έκτακτο"],
        "municipality": "ermionidas",
    },
]

# Drinking-water analyses. Category feeds where the provider has one; otherwise the
# main feed filtered by a category name containing 'ΑΝΑΛΥΣ'.
WATER_TEST_FEEDS = [
    {"provider": "ΔΕΥΑ Ναυπλιέων", "municipality": "nafplieon",
     "feed": "https://deyan.gr/category/%ce%b1%ce%bd%ce%b1%ce%bb%cf%85%cf%83%ce%b5%ce%b9%cf%83-%ce%bd%ce%b5%cf%81%ce%bf%cf%85/feed/"},
    {"provider": "ΔΕΥΑ Ερμιονίδας", "municipality": "ermionidas",
     "feed": "https://deyaer.wordpress.com/feed/", "category_contains": "ΑΝΑΛΥΣ"},
    {"provider": "ΔΕΥΑ Άργους-Μυκηνών", "municipality": "argous-mykinon",
     "feed": "https://deya-arm.gr/analyseis-nerou/feed/"},
]

# ΔΕΔΔΗΕ scheduled outages page (filled in the browser; we pick prefecture ΑΡΓΟΛΙΔΑΣ).
POWER_OUTAGES_URL = "https://siteapps.deddie.gr/Outages2Public/"
POWER_PREFECTURE_LABEL = "ΑΡΓΟΛΙΔΑΣ"

# The 4 municipalities of Argolida. slug -> display data.
MUNICIPALITIES = {
    "argous-mykinon": "Δήμος Άργους-Μυκηνών",
    "nafplieon": "Δήμος Ναυπλιέων",
    "epidavrou": "Δήμος Επιδαύρου",
    "ermionidas": "Δήμος Ερμιονίδας",
}
ARGOLIDA_WIDE = "argolida"  # story concerns the whole regional unit / several municipalities

# Localities -> municipality: every town and village of each municipality (ELSTAT 2011 census
# settlements, via el.wikipedia), plus common spellings and well-known beaches. Left out on purpose:
# names found in two municipalities (Άγιος Νικόλαος, Αγία Παρασκευή, Μετόχι, Παναγία...) and
# names that are also ordinary words or common elsewhere (Πανόραμα, Γαλάτι, Στέρνα, Πηγάδια,
# Χαντάκια, Καλλιθέα, Νεοχώρι...), so news text does not get placed by mistake.
# Used to place pharmacies, to spot Argolida news and as a hint to the AI.
LOCALITIES = {
    "argous-mykinon": [
        # Άργος
        "Άργος", "Άκοβα", "Κόκλα", "Τημένιο", "Δαλαμανάρα", "Ελληνικό", "Ζόγκα", "Τουρνίκι", "Ίναχος",
        "Κεφαλάρι", "Κουρτάκι", "Λάλουκας", "Πυργέλα", "Πυργέλλα",
        # Μυκήνες
        "Μυκήνες", "Μοναστηράκι", "Μπόρσας", "Νέο Ηραίο", "Πρόσυμνα", "Φίχτι",
        # Κουτσοπόδι
        "Κουτσοπόδι", "Σταθαίικα", "Βρούστι", "Μαλαντρένι", "Σχινοχώρι", "Χέλμης",
        # Λέρνα
        "Λέρνα", "Μύλοι", "Κουγαίικα", "Ανδρίτσα", "Κιβέρι", "Σπηλιωτάκης", "Σκαφιδάκι",
        # Λυρκεία
        "Λυρκεία", "Λύρκεια", "Γυμνό", "Τσιρίστρα", "Καπαρέλλι", "Καρυά", "Αγριλίτσα", "Μποζιονελαίικα",
        "Σπαναίικα", "Στραβή Ράχη", "Χούνη", "Κεφαλόβρυσο", "Δούκα Βρύση", "Φρέγκαινα", "Μερκούρι",
        # Νέα Κίος, Αλέα, Αχλαδόκαμπος
        "Νέα Κίος", "Αλέα", "Φρουσιούνα", "Αχλαδόκαμπος",
    ],
    "nafplieon": [
        # Ναύπλιο
        "Ναύπλιο", "Πρόνοια", "Άρια", "Λευκάκια", "Πυργιώτικα", "Ασπρόβρυση", "Καραθώνα", "Αρβανιτιά",
        # Ασίνη
        "Δρέπανο", "Βιβάρι", "Μαραθέα", "Νέα Μαραθέα", "Τολό", "Ασίνη", "Παραλία Ασίνης", "Ίρια", "Κάντια",
        "Κατσιγιανναίικα", "Καρνεζαίικα", "Άνω Καρνεζαίικα", "Καναπίτσα", "Σταυροπόδι",
        # Μιδέα
        "Αγία Τριάδα", "Ανυφί", "Αραχναίο", "Αμαριανός", "Αργολικό", "Ηραίο", "Μάνεσι", "Μάνεσης",
        "Μιδέα", "Αμυγδαλίτσα", "Πανάριτη", "Παναρίτης", "Πουλλακίδα", "Πουλακίδα",
        # Νέα Τίρυνθα
        "Τίρυνθα", "Νέα Τίρυνθα", "Άγιος Αδριανός", "Νέο Ροεινό",
    ],
    "epidavrou": [
        # Ασκληπιείο
        "Λυγουριό", "Ασκληπιείο Επιδαύρου", "Αναστασοπουλαίικα", "Γιαννουλαίικα", "Κοκκινάδες", "Σπηλεία",
        "Σταματαίικα", "Χάνι Μερκούρη", "Χουταλαίικα", "Γκάτζια", "Αδάμι", "Δημοσιά", "Αρκαδικό",
        # Επίδαυρος
        "Αρχαία Επίδαυρος", "Παλαιά Επίδαυρος", "Επάνω Επίδαυρος", "Νέα Επίδαυρος", "Πλατυχέρωμα",
        "Δήμαινα", "Νέα Δήμαινα", "Τραχειά", "Βοθίκι", "Κολιάκι", "Κουτρουμπέικα", "Ματαράγκα",
    ],
    "ermionidas": [
        # Κρανίδι
        "Κρανίδι", "Πόρτο Χέλι", "Πορτοχέλι", "Δισκούρια", "Δορούφι", "Θυνί", "Λάκκες", "Πετροθάλασσα",
        "Άγιος Αιμιλιανός", "Βερβερούδα", "Κόστα", "Χινίτσα", "Δίδυμα", "Λουκαΐτι", "Πελεή", "Ράδο",
        "Σαλάντι", "Κοιλάδα", "Φούρνοι", "Παραλία Φούρνων", "Πηγαδάκια", "Μπαρδούνια",
        # Ερμιόνη
        "Ερμιόνη", "Αχλαδίτσα", "Ηλιόκαστρο", "Θερμησία", "Ακτή Ύδρας", "Πλέπι",
    ],
}

# Weather points across the whole of Argolida: the 4 municipality seats first (front-page bar),
# then the edges: Κιβέρι on the coast towards Άστρος, Αχλαδόκαμπος in the mountains towards
# Τρίπολη, and the coastal resorts. Lat/lon for Open-Meteo; "sea" = point for sea temperature/waves.
WEATHER_PLACES = [
    {"place": "Άργος", "municipality": "argous-mykinon", "lat": 37.6333, "lon": 22.7300},
    {"place": "Ναύπλιο", "municipality": "nafplieon", "lat": 37.5675, "lon": 22.8017, "sea": (37.555, 22.80)},
    {"place": "Λυγουριό", "municipality": "epidavrou", "lat": 37.6150, "lon": 23.0350},
    {"place": "Κρανίδι", "municipality": "ermionidas", "lat": 37.3800, "lon": 23.1600},
    {"place": "Κιβέρι", "municipality": "argous-mykinon", "lat": 37.5190, "lon": 22.7370, "sea": (37.51, 22.75)},
    {"place": "Αχλαδόκαμπος", "municipality": "argous-mykinon", "lat": 37.5280, "lon": 22.5810},
    {"place": "Τολό", "municipality": "nafplieon", "lat": 37.5200, "lon": 22.8600, "sea": (37.51, 22.86)},
    {"place": "Αρχαία Επίδαυρος", "municipality": "epidavrou", "lat": 37.6370, "lon": 23.1580, "sea": (37.64, 23.17)},
    {"place": "Πόρτο Χέλι", "municipality": "ermionidas", "lat": 37.3220, "lon": 23.1450, "sea": (37.31, 23.14)},
    {"place": "Ερμιόνη", "municipality": "ermionidas", "lat": 37.3850, "lon": 23.2470, "sea": (37.38, 23.26)},
]

CATEGORIES = [
    "Κοινωνία", "Αυτοδιοίκηση & Πολιτική", "Οικονομία & Αγροτικά", "Πολιτισμός & Τουρισμός",
    "Υγεία & Παιδεία", "Καιρός & Περιβάλλον", "Αθλητικά", "Εκδηλώσεις", "Εγγραφές & Voucher",
    "Αιτήσεις & Προσλήψεις", "Επιδόματα & Προθεσμίες", "Έκτακτο", "Διακοπές", "Αστυνομικά & Ατυχήματα",
]
JOBS_CATEGORY = "Αιτήσεις & Προσλήψεις"
ALERT_CATEGORY = "Έκτακτο"
OUTAGE_CATEGORY = "Διακοπές"  # water/power cuts: own page, not the main feed
# Shown in their own low-key section, not in the main feed.
QUIET_CATEGORIES = ["Αστυνομικά & Ατυχήματα"]

# Earthquake alerts (EMSC FDSN API). An event becomes an alert if it is within
# max_km of central Argolida AND at least min_mag. Athens (~90 km) needs M4.5+.
QUAKE_CENTER = (37.60, 22.85)
QUAKE_RULES = [  # (max_km, min_mag)
    (60, 3.5),
    (150, 4.5),
    (300, 5.5),
]
# Reference places for "X km south-east of ..." (name, genitive, lat, lon)
QUAKE_PLACES = [
    ("Ναύπλιο", "του Ναυπλίου", 37.5675, 22.8017), ("Άργος", "του Άργους", 37.6333, 22.7300),
    ("Κρανίδι", "του Κρανιδίου", 37.3800, 23.1600), ("Λυγουριό", "του Λυγουριού", 37.6150, 23.0350),
    ("Αθήνα", "της Αθήνας", 37.9838, 23.7275), ("Κόρινθος", "της Κορίνθου", 37.9386, 22.9322),
    ("Τρίπολη", "της Τρίπολης", 37.5089, 22.3794), ("Σπάρτη", "της Σπάρτης", 37.0739, 22.4297),
    ("Καλαμάτα", "της Καλαμάτας", 37.0389, 22.1142), ("Πάτρα", "της Πάτρας", 38.2466, 21.7346),
    ("Ύδρα", "της Ύδρας", 37.3500, 23.4667), ("Κύθηρα", "των Κυθήρων", 36.1500, 22.9900),
]

# Namedays (eortologio.gr RSS, once a day).
NAMEDAY_FEED = "https://www.eortologio.gr/rss/si_el.xml"

# ΦΣΑ (Pharmacists' Association of Argolida) duty pages. Rendered with a real browser.
PHARMACY_PAGES = [
    "https://fsargolidas.gr/efimeries-argos/",
    "https://fsargolidas.gr/efimeries-nafplio/",
    "https://fsargolidas.gr/efimeries-loipes-perioxes/",
]


# Word stems (accent-free, lowercase) that show a text is about Argolida. Used to skip
# articles before spending an AI request on them. Localities above are checked too.
ARGOLIDA_STEMS = ["αργολ", "αργουσ", "ναυπλ", "ερμιον", "επιδαυρ", "μυκην", "κρανιδ", "λυγουρ",
                  "πορτοχελ", "πορτο χελ", "ασκληπιει", "τιρυνθ", "μπουρτζ", "παλαμηδ"]


def mentions_argolida(text: str) -> bool:
    t = _norm(text)
    return any(s in t for s in ARGOLIDA_STEMS) or find_locality(text) is not None


def municipality_of(locality: str) -> str | None:
    """Return the municipality slug for a locality name, or None."""
    norm = _norm(locality)
    for slug, names in LOCALITIES.items():
        for n in names:
            if _norm(n) == norm:
                return slug
    return None


def find_locality(text: str) -> str | None:
    """Return the first known locality mentioned in text (longest names first)."""
    import re
    t = _norm(text)
    all_names = sorted((n for names in LOCALITIES.values() for n in names), key=len, reverse=True)
    for n in all_names:
        if re.search(r"(?<!\w)" + re.escape(_norm(n)) + r"(?!\w)", t):
            return n
    return None


def _norm(s: str) -> str:
    """Lowercase and strip Greek accents so 'ΝΑΥΠΛΙΟ' matches 'Ναύπλιο'."""
    import unicodedata
    s = unicodedata.normalize("NFD", s or "")
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    return s.lower().replace("ς", "σ").strip()


# Cinemas, theatres and cultural venues. Their programme pages are read by venues.py (AI extraction).
# Keep "key" in sync with VENUES in src/config.js.
VENUES = [
    # Cine Valia: the weekly programme page lists every screening as text; the home page adds shows further ahead.
    {"key": "cinevalia", "name": "Cine Valia", "town": "Άργος",
     "url": "https://cinevalia.gr/%cf%80%cf%81%cf%8c%ce%b3%cf%81%ce%b1%ce%bc%ce%bc%ce%b1-%ce%b5%ce%b2%ce%b4%ce%bf%ce%bc%ce%b1%ce%b4%ce%b1%cf%82/",
     "extra_urls": ["https://cinevalia.gr/"]},
    {"key": "cine-nafplio", "name": "Cine Nafplio", "town": "Ναύπλιο", "url": "https://www.cine-nafplio.gr/"},
    {"key": "fougaro", "name": "Φουγάρο", "town": "Ναύπλιο", "url": "https://fougaro.gr/el/events"},
    # Ancient Theatre and Little Theatre of Epidaurus: read all year, so the summer programme shows up in the
    # calendar as soon as it is announced (past dates are dropped).
    {"key": "aefestival", "name": "Φεστιβάλ Αθηνών Επιδαύρου", "town": "Επίδαυρος",
     "url": "https://aefestival.gr/schedule/?lang=el"},
    {"key": "nafplionfestival", "name": "Φεστιβάλ Ναυπλίου", "town": "Ναύπλιο",
     "url": "https://www.nafplionfestival.gr/"},
]


# Official bathing waters (Ministry of Environment, bathingwaterprofiles.gr): sampling point code,
# beach name, municipality, lat/lon and the site's node id (for the yearly rating page).
BATHING_SITE = "https://bathingwaterprofiles.gr"
BEACHES = [
    # code, name, municipality, lat, lon, nid
    ("GRBW039233003101", "Μύλοι", "argous-mykinon", 37.5569, 22.7178, 3064),
    ("GRBW039233002101", "Κιβέρι", "argous-mykinon", 37.5255, 22.7309, 3065),
    ("GRBW039233001101", "Αλμυρός – Τημένιο", "argous-mykinon", 37.5791, 22.7365, 3040),
    ("GRBW039236079101", "Αρβανιτιά", "nafplieon", 37.5631, 22.7992, 3036),
    ("GRBW039236075101", "Μπανιέρες", "nafplieon", 37.5654, 22.7931, 3038),
    ("GRBW039236077101", "Ναυτικός Όμιλος", "nafplieon", 37.5651, 22.7932, 3039),
    ("GRBW039236076101", "Καραθώνας", "nafplieon", 37.5425, 22.8224, 3037),
    ("GRBW039236082101", "Τολό 1", "nafplieon", 37.5268, 22.8670, 3769),
    ("GRBW039236072101", "Τολό 2", "nafplieon", 37.5179, 22.8587, 3768),
    ("GRBW039236073101", "Πλάκα - Γλυφός - Μελισσινού - Καστράκι", "nafplieon", 37.5319, 22.8920, 3043),
    ("GRBW039236080101", "Βιβάρι", "nafplieon", 37.5366, 22.9192, 3041),
    ("GRBW039236078101", "Κονδύλι", "nafplieon", 37.5287, 22.9373, 3042),
    ("GRBW039236074101", "Κάντια 1", "nafplieon", 37.5180, 22.9674, 3767),
    ("GRBW039236083101", "Κάντια 2", "nafplieon", 37.5154, 22.9781, 3755),
    ("GRBW039236081101", "Ίρια", "nafplieon", 37.5048, 22.9858, 3044),
    ("GRBW039234033101", "Νέα Επίδαυρος", "epidavrou", 37.6730, 23.1513, 3051),
    ("GRBW039234028101", "Πολεμάρχα", "epidavrou", 37.6555, 23.1639, 3050),
    ("GRBW039234031101", "Καλαμάκι", "epidavrou", 37.6416, 23.1617, 3048),
    ("GRBW039234029101", "Βαγιωνιά", "epidavrou", 37.6411, 23.1592, 3045),
    ("GRBW039234032101", "Νησί", "epidavrou", 37.6364, 23.1614, 3049),
    ("GRBW039234030101", "Γιαλάσι", "epidavrou", 37.6197, 23.1571, 3046),
    ("GRBW039235036101", "Λεπίτσα", "ermionidas", 37.4108, 23.1131, 3057),
    ("GRBW039235035101", "Παναγίτσα", "ermionidas", 37.3902, 23.1006, 3060),
    ("GRBW039235039101", "Κορακιά", "ermionidas", 37.3645, 23.0750, 3933),
    ("GRBW039235045101", "Πόρτο Χέλι", "ermionidas", 37.3269, 23.1509, 3062),
    ("GRBW039235043101", "Ντρασίζα", "ermionidas", 37.3235, 23.1557, 3059),
    ("GRBW039235128101", "Τζέμι", "ermionidas", 37.3227, 23.1796, 4141),
    ("GRBW039235129101", "Κουνούπι", "ermionidas", 37.3091, 23.1952, 4142),
    ("GRBW039235040101", "Χινίτσα", "ermionidas", 37.3051, 23.1448, 3061),
    ("GRBW039235041101", "Κόστα", "ermionidas", 37.2954, 23.1593, 3058),
    ("GRBW039235047101", "Πόρτο Χέλι-Λιμανάκια", "ermionidas", 37.2953, 23.1842, 3063),
    ("GRBW039235037101", "Λεύκες", "ermionidas", 37.3768, 23.2245, 3054),
    ("GRBW039235044101", "Μπίστι", "ermionidas", 37.3841, 23.2539, 3055),
    ("GRBW039235038101", "Δάρδεζα", "ermionidas", 37.4068, 23.2706, 3052),
    ("GRBW039235034101", "Κουβέρτα", "ermionidas", 37.3539, 23.2482, 3053),
    ("GRBW039235042101", "Πλέπι - Porto Hydra", "ermionidas", 37.4132, 23.3536, 3056),
]
# Blue Flags (ΕΕΠΦ, announced every May): year -> sampling point codes. Update each May.
BLUE_FLAGS = {
    2026: ["GRBW039236078101", "GRBW039236073101"],  # Κονδύλι, Πλάκα (Δήμος Ναυπλιέων)
}
BEACH_SEASON = range(3, 11)  # March–October: page linked from the front page, sea weather kept fresh


# Mountains with snow near Argolida, shown November–April. Coordinates/altitudes: the ski centres'
# published GPS points and base altitudes. Open-Meteo forecasts snow for that altitude.
MOUNTAINS = [
    {"key": "mainalo", "name": "Χιονοδρομικό Κέντρο Μαινάλου (Οστρακίνα)", "area": "Αρκαδία",
     "lat": 37.65129, "lon": 22.26646, "elevation": 1600},
    {"key": "ziria", "name": "Χιονοδρομικό Κέντρο Ζήρειας", "area": "Κορινθία",
     "lat": 37.94633, "lon": 22.431, "elevation": 1500},
    {"key": "kalavryta", "name": "Χιονοδρομικό Κέντρο Καλαβρύτων", "area": "Αχαΐα",
     "lat": 38.00608, "lon": 22.19678, "elevation": 1700},
    {"key": "vytina", "name": "Βυτίνα", "area": "Αρκαδία", "lat": 37.6667, "lon": 22.1967, "elevation": 1000},
    {"key": "dimitsana", "name": "Δημητσάνα", "area": "Αρκαδία", "lat": 37.5961, "lon": 22.0405, "elevation": 950},
    # High mountains without a ski centre: weather at a mid-slope height, not at the summit.
    {"key": "taygetos", "name": "Ταΰγετος", "area": "Λακωνία/Μεσσηνία", "lat": 36.95389, "lon": 22.35222, "elevation": 1600},
    {"key": "parnonas", "name": "Πάρνωνας", "area": "Αρκαδία/Λακωνία", "lat": 37.106, "lon": 22.73, "elevation": 1400},
    {"key": "erymanthos", "name": "Ερύμανθος", "area": "Αχαΐα/Ηλεία", "lat": 37.988197, "lon": 21.83422, "elevation": 1700},
]
MOUNTAIN_SEASON = (11, 12, 1, 2, 3, 4)  # November–April
