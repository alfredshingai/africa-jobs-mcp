// African countries: ISO 3166-1 alpha-2 code, English name, AU regional group, and the names job postings use
// in English, French, Portuguese and Arabic. Matching lower-cases and strips diacritics (see norm()), so
// "Côte d'Ivoire", "Cote dIvoire" and "cote d'ivoire" all resolve to the entry spelled "cote d'ivoire".
// region: north | west | central | east | south.
export const COUNTRIES = [
  // ---- Northern Africa ----
  { code: "DZ", name: "Algeria", region: "north", names: ["algeria", "algerie", "argelia", "الجزائر"] },
  { code: "EG", name: "Egypt", region: "north", names: ["egypt", "egypte", "egito", "مصر"] },
  { code: "LY", name: "Libya", region: "north", names: ["libya", "libia", "libye", "ليبيا"] },
  { code: "MA", name: "Morocco", region: "north", names: ["morocco", "maroc", "marrocos", "المغرب"] },
  { code: "SD", name: "Sudan", region: "north", names: ["sudan", "soudan", "sudao", "السودان"] },
  { code: "TN", name: "Tunisia", region: "north", names: ["tunisia", "tunisie", "tunisia", "تونس"] },
  { code: "EH", name: "Western Sahara", region: "north", names: ["western sahara", "sahara occidental", "sahara ocidental", "الصحراء الغربية"] },

  // ---- Western Africa ----
  { code: "BJ", name: "Benin", region: "west", names: ["benin"] },
  { code: "BF", name: "Burkina Faso", region: "west", names: ["burkina faso", "burkina"] },
  { code: "CV", name: "Cabo Verde", region: "west", names: ["cabo verde", "cape verde", "cap-vert"] },
  { code: "CI", name: "Côte d'Ivoire", region: "west", names: ["cote d'ivoire", "ivory coast", "costa do marfim", "ساحل العاج", "cote divoire", "cote ivoire"] },
  { code: "GM", name: "Gambia", region: "west", names: ["gambia", "the gambia", "gambie"] },
  { code: "GH", name: "Ghana", region: "west", names: ["ghana", "gana"] },
  { code: "GN", name: "Guinea", region: "west", names: ["guinea", "guinee", "guine", "غينيا"] },
  { code: "GW", name: "Guinea-Bissau", region: "west", names: ["guinea-bissau", "guinea bissau", "guinee-bissau", "guine-bissau"] },
  { code: "LR", name: "Liberia", region: "west", names: ["liberia", "libéria"] },
  { code: "ML", name: "Mali", region: "west", names: ["mali", "mali"] },
  { code: "MR", name: "Mauritania", region: "west", names: ["mauritania", "mauritanie", "mauritânia", "موريتانيا"] },
  { code: "NE", name: "Niger", region: "west", names: ["niger"] },
  { code: "NG", name: "Nigeria", region: "west", names: ["nigeria", "nigéria", "نيجيريا"] },
  { code: "SH", name: "Saint Helena", region: "west", names: ["saint helena", "sainte-hélène", "santa helena"] },
  { code: "SN", name: "Senegal", region: "west", names: ["senegal", "sénégal", "senegál", "السنغال"] },
  { code: "SL", name: "Sierra Leone", region: "west", names: ["sierra leone", "serra leoa"] },
  { code: "TG", name: "Togo", region: "west", names: ["togo"] },

  // ---- Central Africa ----
  { code: "AO", name: "Angola", region: "central", names: ["angola"] },
  { code: "CM", name: "Cameroon", region: "central", names: ["cameroon", "cameroun", "camaroes", "الكاميرون"] },
  { code: "CD", name: "DR Congo", region: "central", names: ["drc", "democratic republic of the congo", "dr congo", "congo kinshasa", "rdc", "republique democratique du congo", "congo democratic", "democratic republic of congo", "d.r. congo", "rd congo", "d.r.c"] },
  { code: "CF", name: "Central African Republic", region: "central", names: ["central african republic", "republique centrafricaine", "republica centro-africana"] },
  { code: "CG", name: "Congo", region: "central", names: ["republic of the congo", "congo-brazzaville", "republique du congo", "congo brazzaville", "congo"] },
  { code: "GQ", name: "Equatorial Guinea", region: "central", names: ["equatorial guinea", "guinee equatoriale", "guine equatorial", "guine ecuatorial"] },
  { code: "GA", name: "Gabon", region: "central", names: ["gabon", "gabão", "gabao"] },
  { code: "TD", name: "Chad", region: "central", names: ["chad", "tchad", "chade", "تشاد"] },
  { code: "ST", name: "São Tomé and Príncipe", region: "central", names: ["sao tome and principe", "sao tome", "são tome", "sao tome e principe"] },

  // ---- Eastern Africa ----
  { code: "BI", name: "Burundi", region: "east", names: ["burundi", "بوروندي"] },
  { code: "DJ", name: "Djibouti", region: "east", names: ["djibouti", "جيبوتي"] },
  { code: "ER", name: "Eritrea", region: "east", names: ["eritrea", "érythrée", "eritreia", "إريتريا"] },
  { code: "ET", name: "Ethiopia", region: "east", names: ["ethiopia", "ethiopie", "etiópia", "إثيوبيا"] },
  { code: "KE", name: "Kenya", region: "east", names: ["kenya", "quénia", "كينيا"] },
  { code: "KM", name: "Comoros", region: "east", names: ["comoros", "comores", "comores"] },
  { code: "RW", name: "Rwanda", region: "east", names: ["rwanda", "ruanda", "رواندا"] },
  { code: "SO", name: "Somalia", region: "east", names: ["somalia", "somalie", "somália", "الصومال", "somaliland"] },
  { code: "SS", name: "South Sudan", region: "east", names: ["south sudan", "soudan du sud", "sudao do sul", "جنوب السودان"] },
  { code: "TZ", name: "Tanzania", region: "east", names: ["tanzania", "tanzanie", "tanzânia", "تنزانيا"] },
  { code: "UG", name: "Uganda", region: "east", names: ["uganda", "ouganda", "أوغندا"] },

  // ---- Southern Africa ----
  { code: "BW", name: "Botswana", region: "south", names: ["botswana", "botsuana", "بوتسوانا"] },
  { code: "LS", name: "Lesotho", region: "south", names: ["lesotho", "lesoto", "ليسوتو"] },
  { code: "MG", name: "Madagascar", region: "south", names: ["madagascar", "madagáscar"] },
  { code: "MW", name: "Malawi", region: "south", names: ["malawi", "malaui", "مالاوي"] },
  { code: "MU", name: "Mauritius", region: "south", names: ["mauritius", "ile maurice", "île maurice", "maurício", "موريشيوس"] },
  { code: "MZ", name: "Mozambique", region: "south", names: ["mozambique", "moçambique", "موزمبيق"] },
  { code: "NA", name: "Namibia", region: "south", names: ["namibia", "namíbia", "ناميبيا"] },
  { code: "SC", name: "Seychelles", region: "south", names: ["seychelles", "seicheles", "سيشل"] },
  { code: "SZ", name: "Eswatini", region: "south", names: ["eswatini", "swaziland", "suazilandia", "إسواتيني"] },
  { code: "ZA", name: "South Africa", region: "south", names: ["south africa", "afrique du sud", "africa do sul", "áfrica do sul", "south african", "جنوب أفريقيا"] },
  { code: "ZM", name: "Zambia", region: "south", names: ["zambia", "zâmbia", "زامبيا"] },
  { code: "ZW", name: "Zimbabwe", region: "south", names: ["zimbabwe", "zimbábue", "زمبابوي"] },
];

// Continent-wide and regional wording. Each entry resolves to a region code ("africa" for the whole continent).
export const REGIONS = [
  { region: "africa", names: ["africa", "afrique", "áfrica", "africa", "أفريقيا", "african continent", "pan-african", "pan african", "sub-saharan africa", "subsaharan africa", "afrique subsaharienne", "sub saharan"] },
  { region: "north", names: ["north africa", "northern africa", "afrique du nord", "norte da africa", "شمال أفريقيا", "maghreb", "maghrib"] },
  { region: "west", names: ["west africa", "western africa", "afrique de l'ouest", "afrique occidentale", "áfrica ocidental", "west african", "غرب أفريقيا"] },
  { region: "east", names: ["east africa", "eastern africa", "afrique de l'est", "áfrica oriental", "east african", "شرق أفريقيا", "afrique orientale"] },
  { region: "central", names: ["central africa", "afrique centrale", "áfrica central", "وسط أفريقيا", "central african"] },
  { region: "south", names: ["southern africa", "afrique australe", "sul da africa", "southern african", "افريقيا الجنوبية", "south african region"] },
];

// Regions that include Africa only partly: a candidate there may or may not be eligible. Kept distinct so the
// search can tell an agent "this needs confirming".
export const PARTIAL_REGIONS = ["emea", "europe, middle east and africa", "europe middle east and africa", "middle east and africa", "africa & middle east", "africa and middle east", "mea region", "mena", "middle east and north africa", "europe/africa", "europe and africa", "europe & africa"];

// Placeless remote wording: "Remote", "Anywhere", "Worldwide". Eligible in principle, needs confirming.
export const PLACELESS = ["remote", "anywhere", "worldwide", "world-wide", "global", "any location", "international", "work from anywhere", "wfh", "telecommute", "virtual", "remote - global", "remote worldwide", "fully remote", "100% remote", "remote (worldwide)", "remote-friendly", "remote friendly", "remote - worldwide", "remote work", "remote anywhere", "remote global", "remote: worldwide", "remote, global", "all locations", "multiple locations", "flexible location", "remote - flexible", "remote global", "global remote", "worldwide remote", "anywhere (remote)", "remote - any", "anywhere in the world", "any location worldwide"];

// Wording that names no place at all. Left unresolved rather than guessed.
export const UNRESOLVED = ["various", "tbd", "to be determined", "negotiable", "flexible", "see description", "other", "n/a", "na", "multiple", "not specified", "unspecified", "-", "to be agreed", "field", "nationwide", "countrywide", "nation wide"];

// Places outside Africa that postings commonly name. Used only to mark a posting as not Africa-located.
// Countries and regions veto any African city a string also names ("Sofia, Bulgaria" is not Madagascar's Sofia).
export const NON_AFRICA_PLACES = [
  "united states", "usa", "u.s.a", "u.s", "us", "united states of america", "united kingdom", "uk", "u.k", "great britain", "britain", "england", "scotland", "wales", "northern ireland", "republic of ireland", "ireland", "canada", "india", "germany", "deutschland", "france", "spain", "españa", "portugal", "poland", "netherlands", "belgium", "switzerland", "austria", "sweden", "norway", "denmark", "finland", "iceland", "luxembourg", "italy", "italia", "greece", "czech republic", "czechia", "romania", "bulgaria", "hungary", "slovakia", "slovenia", "croatia", "serbia", "estonia", "latvia", "lithuania", "ukraine", "russia", "turkey", "turkiye", "israel", "united arab emirates", "uae", "u.a.e", "dubai", "abu dhabi", "saudi arabia", "qatar", "kuwait", "bahrain", "oman", "jordan", "lebanon", "iraq", "iran", "pakistan", "bangladesh", "sri lanka", "nepal", "afghanistan", "philippines", "vietnam", "viet nam", "thailand", "malaysia", "singapore", "indonesia", "japan", "south korea", "korea", "china", "hong kong", "taiwan", "australia", "new zealand", "brazil", "brasil", "mexico", "argentina", "chile", "colombia", "peru", "uruguay", "paraguay", "bolivia", "ecuador", "venezuela", "costa rica", "panama", "guatemala", "honduras", "el salvador", "nicaragua", "dominican republic", "puerto rico", "jamaica", "trinidad", "barbados", "bermuda", "cayman islands", "europe", "european union", "north america", "latin america", "south america", "central america", "caribbean", "asia", "asia-pacific", "apac", "asean", "southeast asia", "south asia", "middle east", "gulf", "pacific", "belarus", "moldova", "isle of man", "jersey", "guernsey", "gibraltar", "monaco", "liechtenstein", "andorra", "san marino", "montenegro", "albania", "north macedonia", "bosnia", "kosovo", "armenia", "azerbaijan", "kazakhstan", "uzbekistan",
];

// Cities outside Africa. A segment that matches one of these and an African city at once is left unresolved.
export const NON_AFRICA_CITIES = [
  "london", "new york", "san francisco", "bay area", "seattle", "boston", "austin", "chicago", "los angeles", "toronto", "vancouver", "dublin", "amsterdam", "berlin", "munich", "paris", "madrid", "barcelona", "lisbon", "lisboa", "porto", "warsaw", "krakow", "wroclaw", "bucharest", "sofia", "tallinn", "riga", "vilnius", "kyiv", "kiev", "moscow", "tel aviv", "herzliya", "sydney", "melbourne", "brisbane", "auckland", "tokyo", "bangalore", "bengaluru", "mumbai", "delhi", "new delhi", "hyderabad", "pune", "chennai", "manila", "jakarta", "sao paulo", "mexico city", "bogota", "lima", "santiago", "buenos aires", "zurich", "geneva", "milan", "stockholm", "copenhagen", "helsinki", "oslo", "brussels", "vienna", "prague", "budapest", "athens", "dallas", "houston", "miami", "atlanta", "denver", "phoenix", "detroit", "minneapolis", "washington", "washington dc", "washington d.c", "maryland", "virginia", "texas", "california", "new york city", "nyc", "silicon valley", "palo alto", "mountain view", "redmond", "bellevue", "cambridge", "oxford", "manchester", "edinburgh", "glasgow", "leeds", "bristol", "doha", "riyadh", "jeddah", "kuwait city", "manama", "muscat", "amman", "beirut", "baghdad", "tehran", "karachi", "lahore", "islamabad", "dhaka", "colombo", "kathmandu", "kabul", "cebu", "ho chi minh", "hanoi", "bangkok", "kuala lumpur", "seoul", "shanghai", "beijing", "shenzhen", "hangzhou", "taipei", "perth", "adelaide", "canberra", "wellington", "rio de janeiro", "belo horizonte", "monterrey", "guadalajara", "medellin", "caracas", "quito", "la paz", "montevideo", "asuncion", "san jose", "panama city", "guatemala city", "san salvador", "santo domingo", "kingston", "port of spain", "havana", "americas", "us only", "us & canada", "us and canada", "us/canada", "uk & ireland", "uk/ireland", "uk and ireland", "us remote", "us based", "based in the us", "united states based",
];

// ISO codes safe to trust when an adapter gives them as a structured field (any African code),
// and the subset safe to read from free text as a trailing ", XX" segment. Codes such as MA (Massachusetts),
// GA (Georgia), SD (South Dakota), LA (Louisiana) and MS (Mississippi) collide with US states and are only
// accepted from structured fields.
export const AFRICA_CODES = ["NG", "KE", "ZA", "GH", "EG", "MA", "TN", "DZ", "SN", "CI", "CM", "UG", "RW", "TZ", "ET", "ZM", "ZW", "BW", "NA", "MZ", "AO", "CD", "CG", "ML", "BF", "BJ", "TG", "GN", "SL", "LR", "MU", "MG", "MW", "GA", "LY", "SD", "SS", "SO", "DJ", "ER", "LS", "SZ", "BI", "TD", "CF", "GM", "GW", "GQ", "CV", "ST", "KM", "SC", "MR", "EH", "SH"];
export const TEXT_SAFE_CODES = ["NG", "KE", "ZA", "GH", "EG", "TN", "DZ", "SN", "CI", "CM", "UG", "RW", "TZ", "ET", "ZM", "ZW", "BW", "NA", "MZ", "AO", "CD", "CG", "ML", "BF", "BJ", "TG", "GN", "SL", "LR", "MU", "MG", "MW", "GA", "LY", "SS", "DJ", "ER", "LS", "SZ", "BI", "TD", "CF", "GM", "GW", "GQ", "CV", "SC", "MR", "EH", "SD", "SO", "KM", "ST", "SH"];
