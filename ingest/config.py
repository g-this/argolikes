"""Static configuration: sources, municipalities, localities, categories."""

USER_AGENT = "ArgolikesBot/1.0 (+https://argolikes.gr/oroi)"  # HTTP headers must be ASCII
HTTP_TIMEOUT = 25

# How often each kind of data is refreshed (minutes). The workflow runs every 15'.
REFRESH_MINUTES = {"news": 15, "quakes": 15, "pharmacies": 60, "weather": 15, "namedays": 60,
                   "power": 60, "water_tests": 360, "push": 0,
                   "fuel": 360, "geo": 60, "venues": 360}

# Max new articles summarised per run (keeps Gemini usage inside the free tier).
MAX_NEW_ARTICLES_PER_RUN = 10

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
        "name": "Δήμος Ερμιονίδας",
        "feed": "https://www.ermionida.gr/feed/",
        "full_text_in_feed": True,
    },
    # National/regional news sites via Google News search: only Argolida water/power cuts.
    # Article pages sit behind Google redirects, so the AI works from headline + snippet.
    {
        "key": "gnews-outages",
        "name": "Google News",
        "feed": "https://news.google.com/rss/search?q=%28%CE%91%CF%81%CE%B3%CE%BF%CE%BB%CE%AF%CE%B4%CE%B1%20OR%20%CE%86%CF%81%CE%B3%CE%BF%CF%82%20OR%20%CE%9D%CE%B1%CF%8D%CF%80%CE%BB%CE%B9%CE%BF%20OR%20%CE%95%CF%81%CE%BC%CE%B9%CE%BF%CE%BD%CE%AF%CE%B4%CE%B1%20OR%20%CE%95%CF%80%CE%AF%CE%B4%CE%B1%CF%85%CF%81%CE%BF%CF%82%20OR%20%CE%9A%CF%81%CE%B1%CE%BD%CE%AF%CE%B4%CE%B9%20OR%20%CE%9B%CF%85%CE%B3%CE%BF%CF%85%CF%81%CE%B9%CF%8C%20OR%20%22%CE%A0%CF%8C%CF%81%CF%84%CE%BF%20%CE%A7%CE%AD%CE%BB%CE%B9%22%20OR%20%CE%A4%CE%BF%CE%BB%CF%8C%20OR%20%22%CE%9D%CE%AD%CE%B1%20%CE%9A%CE%AF%CE%BF%CF%82%22%29%20%28%22%CE%B4%CE%B9%CE%B1%CE%BA%CE%BF%CF%80%CE%AE%20%CF%81%CE%B5%CF%8D%CE%BC%CE%B1%CF%84%CE%BF%CF%82%22%20OR%20%22%CE%B4%CE%B9%CE%B1%CE%BA%CE%BF%CF%80%CE%AD%CF%82%20%CF%81%CE%B5%CF%8D%CE%BC%CE%B1%CF%84%CE%BF%CF%82%22%20OR%20%22%CE%B4%CE%B9%CE%B1%CE%BA%CE%BF%CF%80%CE%AE%20%CE%BD%CE%B5%CF%81%CE%BF%CF%8D%22%20OR%20%22%CE%B4%CE%B9%CE%B1%CE%BA%CE%BF%CF%80%CE%AD%CF%82%20%CE%BD%CE%B5%CF%81%CE%BF%CF%8D%22%20OR%20%22%CE%B4%CE%B9%CE%B1%CE%BA%CE%BF%CF%80%CE%AE%20%CF%85%CE%B4%CF%81%CE%BF%CE%B4%CF%8C%CF%84%CE%B7%CF%83%CE%B7%CF%82%22%20OR%20%22%CF%87%CF%89%CF%81%CE%AF%CF%82%20%CF%81%CE%B5%CF%8D%CE%BC%CE%B1%22%20OR%20%22%CF%87%CF%89%CF%81%CE%AF%CF%82%20%CE%BD%CE%B5%CF%81%CF%8C%22%29%20when%3A7d&hl=el&gl=GR&ceid=GR:el",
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
        "feed": "https://news.google.com/rss/search?q=%28%CE%91%CF%81%CE%B3%CE%BF%CE%BB%CE%AF%CE%B4%CE%B1%20OR%20%CE%91%CF%81%CE%B3%CE%BF%CE%BB%CE%AF%CE%B4%CE%B1%CF%82%20OR%20%CE%86%CF%81%CE%B3%CE%BF%CF%82%20OR%20%CE%9D%CE%B1%CF%8D%CF%80%CE%BB%CE%B9%CE%BF%20OR%20%CE%95%CF%81%CE%BC%CE%B9%CE%BF%CE%BD%CE%AF%CE%B4%CE%B1%20OR%20%CE%95%CF%80%CE%AF%CE%B4%CE%B1%CF%85%CF%81%CE%BF%CF%82%20OR%20%CE%9A%CF%81%CE%B1%CE%BD%CE%AF%CE%B4%CE%B9%20OR%20%CE%9B%CF%85%CE%B3%CE%BF%CF%85%CF%81%CE%B9%CF%8C%29%20%28%22112%22%20OR%20%22%CE%BA%CE%AF%CE%BD%CE%B4%CF%85%CE%BD%CE%BF%CF%82%20%CF%80%CF%85%CF%81%CE%BA%CE%B1%CE%B3%CE%B9%CE%AC%CF%82%22%20OR%20%22%CE%BA%CE%AF%CE%BD%CE%B4%CF%85%CE%BD%CE%BF%20%CF%80%CF%85%CF%81%CE%BA%CE%B1%CE%B3%CE%B9%CE%AC%CF%82%22%20OR%20%22%CE%BA%CE%B1%CF%84%CE%B7%CE%B3%CE%BF%CF%81%CE%AF%CE%B1%20%CE%BA%CE%B9%CE%BD%CE%B4%CF%8D%CE%BD%CE%BF%CF%85%22%20OR%20%22%CE%AD%CE%BA%CF%84%CE%B1%CE%BA%CF%84%CE%BF%20%CE%B4%CE%B5%CE%BB%CF%84%CE%AF%CE%BF%22%20OR%20%22%CE%B5%CE%BA%CE%BA%CE%AD%CE%BD%CF%89%CF%83%CE%B7%22%29%20when%3A2d&hl=el&gl=GR&ceid=GR:el",
        "full_text_in_feed": True,
        "allow_short_text": True,
        "only_categories": ["Έκτακτο"],
    },
    # Public hiring, ΔΥΠΑ/ΑΣΕΠ programmes and job schemes for Argolida.
    {
        "key": "gnews-jobs",
        "name": "Google News",
        "feed": "https://news.google.com/rss/search?q=%28%CE%91%CF%81%CE%B3%CE%BF%CE%BB%CE%AF%CE%B4%CE%B1%20OR%20%CE%91%CF%81%CE%B3%CE%BF%CE%BB%CE%AF%CE%B4%CE%B1%CF%82%20OR%20%CE%86%CF%81%CE%B3%CE%BF%CF%82%20OR%20%CE%9D%CE%B1%CF%8D%CF%80%CE%BB%CE%B9%CE%BF%20OR%20%CE%95%CF%81%CE%BC%CE%B9%CE%BF%CE%BD%CE%AF%CE%B4%CE%B1%20OR%20%CE%95%CF%80%CE%AF%CE%B4%CE%B1%CF%85%CF%81%CE%BF%CF%82%20OR%20%CE%9A%CF%81%CE%B1%CE%BD%CE%AF%CE%B4%CE%B9%29%20%28%CF%80%CF%81%CE%BF%CF%83%CE%BB%CE%AE%CF%88%CE%B5%CE%B9%CF%82%20OR%20%CF%80%CF%81%CF%8C%CF%83%CE%BB%CE%B7%CF%88%CE%B7%20OR%20%22%CE%B8%CE%AD%CF%83%CE%B5%CE%B9%CF%82%20%CE%B5%CF%81%CE%B3%CE%B1%CF%83%CE%AF%CE%B1%CF%82%22%20OR%20%CE%94%CE%A5%CE%A0%CE%91%20OR%20%CE%91%CE%A3%CE%95%CE%A0%20OR%20%22%CE%BA%CE%BF%CE%B9%CE%BD%CF%89%CF%86%CE%B5%CE%BB%CE%BF%CF%8D%CF%82%20%CE%B5%CF%81%CE%B3%CE%B1%CF%83%CE%AF%CE%B1%CF%82%22%20OR%20%22%CF%80%CF%81%CF%8C%CE%B3%CF%81%CE%B1%CE%BC%CE%BC%CE%B1%20%CE%B1%CF%80%CE%B1%CF%83%CF%87%CF%8C%CE%BB%CE%B7%CF%83%CE%B7%CF%82%22%29%20when%3A7d&hl=el&gl=GR&ceid=GR:el",
        "full_text_in_feed": True,
        "allow_short_text": True,
        "low_priority": True,
        "only_categories": ["Αιτήσεις & Προσλήψεις"],
    },
    # Police and accident reports for Argolida.
    {
        "key": "gnews-police",
        "name": "Google News",
        "feed": "https://news.google.com/rss/search?q=%28%CE%91%CF%81%CE%B3%CE%BF%CE%BB%CE%AF%CE%B4%CE%B1%20OR%20%CE%91%CF%81%CE%B3%CE%BF%CE%BB%CE%AF%CE%B4%CE%B1%CF%82%20OR%20%CE%86%CF%81%CE%B3%CE%BF%CF%82%20OR%20%CE%9D%CE%B1%CF%8D%CF%80%CE%BB%CE%B9%CE%BF%20OR%20%CE%95%CF%81%CE%BC%CE%B9%CE%BF%CE%BD%CE%AF%CE%B4%CE%B1%20OR%20%CE%95%CF%80%CE%AF%CE%B4%CE%B1%CF%85%CF%81%CE%BF%CF%82%20OR%20%CE%9A%CF%81%CE%B1%CE%BD%CE%AF%CE%B4%CE%B9%29%20%28%CF%83%CF%85%CE%BD%CE%B5%CE%BB%CE%AE%CF%86%CE%B8%CE%B7%20OR%20%CF%83%CF%85%CE%BD%CE%B5%CE%BB%CE%AE%CF%86%CE%B8%CE%B7%CF%83%CE%B1%CE%BD%20OR%20%CF%83%CF%8D%CE%BB%CE%BB%CE%B7%CF%88%CE%B7%20OR%20%CF%84%CF%81%CE%BF%CF%87%CE%B1%CE%AF%CE%BF%20OR%20%22%CE%91%CF%83%CF%84%CF%85%CE%BD%CE%BF%CE%BC%CE%B9%CE%BA%CE%AE%CF%82%20%CE%94%CE%B9%CE%B5%CF%8D%CE%B8%CF%85%CE%BD%CF%83%CE%B7%CF%82%20%CE%91%CF%81%CE%B3%CE%BF%CE%BB%CE%AF%CE%B4%CE%B1%CF%82%22%20OR%20%CE%BB%CE%B9%CE%BC%CE%B5%CE%BD%CE%B9%CE%BA%CF%8C%29%20when%3A3d&hl=el&gl=GR&ceid=GR:el",
        "full_text_in_feed": True,
        "allow_short_text": True,
        "low_priority": True,
        "only_categories": ["Αστυνομικά & Ατυχήματα", "Έκτακτο"],
    },
    # Official sites (public bodies) through their WordPress API. Only news-type categories:
    # no council invitations, tenders or the mayor's opinion articles.
    {
        "key": "argos-gov",
        "name": "Δήμος Άργους-Μυκηνών",
        "wp_api": ["https://argos.gov.gr/wp-json/wp/v2/posts?categories=1,65,64",
                   "https://argos.gov.gr/wp-json/wp/v2/ekdiloseis"],
        "full_text_in_feed": True,
        "municipality": "argous-mykinon",
    },
    {
        "key": "nafplio-gov",
        "name": "Δήμος Ναυπλιέων",
        "wp_api": ["https://nafplio.gr/wp-json/wp/v2/posts?categories=6,7,8,31,41"],
        "full_text_in_feed": True,
        "municipality": "nafplieon",
    },
    {
        "key": "epidavros-gov",
        "name": "Δήμος Επιδαύρου",
        "wp_api": ["https://epidavros.gr/municipality/wp-json/wp/v2/posts?categories=18,20,12,70,120,123"],
        "full_text_in_feed": True,
        "municipality": "epidavrou",
    },
    {
        "key": "ppel-argolida",
        "name": "Περιφέρεια Πελοποννήσου — Π.Ε. Αργολίδας",
        "wp_api": ["https://www.ppel.gov.gr/wp-json/wp/v2/posts?categories=332"],
        "full_text_in_feed": True,
    },
    # Bus company: route changes, moved stops, extra and cancelled routes.
    {
        "key": "ktel-argolida",
        "name": "ΚΤΕΛ Αργολίδας",
        "wp_api": ["https://www.ktelargolida.gr/wp-json/wp/v2/posts?categories=94,97,100,40"],
        "full_text_in_feed": True,
        "only_categories": ["Διακοπές", "Έκτακτο", "Κοινωνία", "Εκδηλώσεις"],
    },
    # Secondary education office: mostly staff notices, so only school closures get through.
    {
        "key": "dide-argolida",
        "name": "Δ/νση Δευτεροβάθμιας Εκπαίδευσης Αργολίδας",
        "feed": "https://dide.arg.sch.gr/site/?feed=rss2",
        "full_text_in_feed": True,
        "low_priority": True,
        "only_categories": ["Έκτακτο"],
    },
    # Primary education office (sch.gr blog): same as above, only school closures.
    {
        "key": "dipe-argolida",
        "name": "Δ/νση Πρωτοβάθμιας Εκπαίδευσης Αργολίδας",
        "feed": "https://blogs.sch.gr/dipearg/feed/",
        "full_text_in_feed": True,
        "low_priority": True,
        "only_categories": ["Έκτακτο"],
    },
    # Chamber of commerce (Strapi CMS): news, events and funding programmes for local businesses.
    # Nationwide seminars and laws are dropped by the AI's is_argolida check.
    {
        "key": "arcci",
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
        "name": "ΔΕΥΑ Άργους-Μυκηνών",
        "wp_api": ["https://deya-arm.gr/wp-json/wp/v2/posts?categories=3,7,6"],
        "full_text_in_feed": True,
        "only_categories": ["Διακοπές", "Έκτακτο", "Κοινωνία", "Οικονομία & Αγροτικά"],
        "municipality": "argous-mykinon",
    },
    {
        "key": "deyan",
        "name": "ΔΕΥΑ Ναυπλιέων",
        "feed": "https://deyan.gr/feed/",
        "full_text_in_feed": False,
        "only_categories": ["Διακοπές", "Έκτακτο"],
        "outage_feed_category": "ΔΙΑΚΟΠΗ ΥΔΡΟΔΟΤΗΣΗΣ",
        "municipality": "nafplieon",
    },
    {
        "key": "deyaer",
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

# Weather points (one per municipality seat). Lat/lon for Open-Meteo.
WEATHER_PLACES = [
    {"place": "Άργος", "municipality": "argous-mykinon", "lat": 37.6333, "lon": 22.7300},
    {"place": "Ναύπλιο", "municipality": "nafplieon", "lat": 37.5675, "lon": 22.8017, "sea": (37.555, 22.80)},
    {"place": "Λυγουριό", "municipality": "epidavrou", "lat": 37.6150, "lon": 23.0350},
    {"place": "Κρανίδι", "municipality": "ermionidas", "lat": 37.3800, "lon": 23.1600, "sea": (37.31, 23.14)},  # sea: Πόρτο Χέλι
]

CATEGORIES = [
    "Κοινωνία", "Αυτοδιοίκηση & Πολιτική", "Οικονομία & Αγροτικά", "Πολιτισμός & Τουρισμός",
    "Υγεία & Παιδεία", "Καιρός & Περιβάλλον", "Αθλητικά", "Εκδηλώσεις", "Εγγραφές & Voucher",
    "Αιτήσεις & Προσλήψεις", "Έκτακτο", "Διακοπές", "Αστυνομικά & Ατυχήματα",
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
    {"key": "cinevalia", "name": "Cine Valia", "town": "Άργος", "url": "https://www.cinevalia.gr/"},
    {"key": "cine-nafplio", "name": "Cine Nafplio", "town": "Ναύπλιο", "url": "https://www.cine-nafplio.gr/"},
    {"key": "fougaro", "name": "Φουγάρο", "town": "Ναύπλιο", "url": "https://fougaro.gr/el/events"},
    # Ancient Theatre and Little Theatre of Epidaurus: the festival schedule is filled in only for the summer season.
    {"key": "aefestival", "name": "Φεστιβάλ Αθηνών Επιδαύρου", "town": "Επίδαυρος",
     "url": "https://aefestival.gr/schedule/?lang=el", "months": [5, 6, 7, 8, 9]},
]
