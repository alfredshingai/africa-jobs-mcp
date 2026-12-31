// First-level divisions (states, provinces, governorates, counties, regions) as "CC|Name|Name|...".
// Listings frequently name only the division ("Delta", "Ondo State", "Edo, Nigeria"), so these are what let the
// parser assign a country. Names are normalised when the gazetteer is built; generic names such as "Central",
// "Eastern" or "Northern" are followed by the word that makes them unambiguous where one is needed.
export const DIVISIONS = [
  // Nigeria: 36 states + FCT
  "NG|Abia|Adamawa|Akwa Ibom|Anambra|Bauchi|Bayelsa|Benue|Borno|Cross River|Delta|Ebonyi|Edo|Ekiti|Enugu|Gombe|Imo|Jigawa|Kaduna|Kano|Katsina|Kebbi|Kogi|Kwara|Lagos|Nasarawa|Niger State|Ogun|Ondo|Osun|Oyo|Plateau State|Rivers State|Sokoto|Taraba|Yobe|Zamfara|FCT|Federal Capital Territory",
  // Kenya: 47 counties
  "KE|Baringo|Bomet|Bungoma|Busia|Elgeyo Marakwet|Elgeyo-Marakwet|Embu|Garissa|Homa Bay|Isiolo|Kajiado|Kakamega|Kericho|Kiambu|Kilifi|Kirinyaga|Kisii|Kisumu|Kitui|Kwale|Laikipia|Lamu|Machakos|Makueni|Mandera|Marsabit|Meru|Migori|Mombasa|Muranga|Murang'a|Nairobi|Nakuru|Nandi|Narok|Nyamira|Nyandarua|Nyeri|Samburu|Siaya|Taita Taveta|Taita-Taveta|Tana River|Tharaka Nithi|Tharaka-Nithi|Trans Nzoia|Turkana|Uasin Gishu|Vihiga|Wajir|West Pokot",
  // South Africa: 9 provinces
  "ZA|Eastern Cape|Free State|Gauteng|KwaZulu-Natal|KwaZulu Natal|Limpopo|Mpumalanga|Northern Cape|North West|Western Cape",
  // Egypt: 27 governorates
  "EG|Alexandria|Aswan|Asyut|Beheira|Beni Suef|Cairo|Dakahlia|Damietta|Faiyum|Gharbia|Giza|Ismailia|Kafr El Sheikh|Luxor|Matrouh|Minya|Monufia|New Valley|North Sinai|Port Said|Qalyubia|Qena|Red Sea|Sharqia|Sohag|South Sinai|Suez|Al Jizah|Al Qahirah|Al Ismailiyah|Al Ismailiyyah|Al Buhayrah|Al Gharbiyah|Al Minufiyah|Al Qalyubiyah|Ash Sharqiyah|Ad Daqahliyah|Janub Sina|Shamal Sina|Bur Sa id|As Suways|Al Fayyum|Al Minya|Al Uqsur|Matruh|Al Bahhr al Ahmar",
  // Ghana: 16 regions
  "GH|Ahafo|Ashanti|Bono East|Bono|Central Region|Eastern Region|Greater Accra|North East|Northern Region|Oti|Savannah Region|Upper East|Upper West|Volta|Western North|Western Region",
  // Morocco: 12 regions
  "MA|Casablanca-Settat|Draa-Tafilalet|Fes-Meknes|Fès-Meknès|Guelmim-Oued Noun|Beni Mellal-Khenifra|Béni Mellal-Khénifra|Laayoune-Sakia El Hamra|Marrakech-Safi|Rabat-Sale-Kenitra|Rabat-Salé-Kénitra|Souss-Massa|Tanger-Tetouan-Al Hoceima|Dakhla-Oued Ed-Dahab",
  // Tunisia: 24 governorates
  "TN|Tunis|Ariana|Ben Arous|Manouba|Nabeul|Zaghouan|Bizerte|Beja|Béja|Jendouba|Kef|Siliana|Kairouan|Kasserine|Sidi Bouzid|Sousse|Monastir|Mahdia|Sfax|Gabes|Gabès|Medenine|Tataouine|Gafsa|Tozeur|Kebili",
  // Algeria: 58 wilayas
  "DZ|Adrar|Chlef|Laghouat|Oum El Bouaghi|Batna|Bejaia|Béjaïa|Biskra|Bechar|Blida|Bouira|Tamanrasset|Tebessa|Tlemcen|Tiaret|Tizi Ouzou|Algiers|Djelfa|Jijel|Setif|Sétif|Saida|Saïda|Skikda|Sidi Bel Abbes|Annaba|Guelma|Constantine|Medea|Médéa|Mostaganem|M'Sila|Mascara|Ouargla|Oran|El Bayadh|Illizi|Bordj Bou Arreridj|Boumerdes|Boumerdès|El Tarf|Tindouf|Tissemsilt|El Oued|Khenchela|Souk Ahras|Tipaza|Mila|Ain Defla|Aïn Defla|Naama|Naâma|Ain Temouchent|Aïn Témouchent|Ghardaia|Ghardaïa|Relizane|Timimoun|Bordj Badji Mokhtar|Ouled Djellal|Beni Abbes|Béni Abbès|In Salah|In Guezzam|Touggourt|Djanet|El M'Ghair|El Meniaa",
  // Rwanda: 5 provinces
  "RW|Eastern Province|Northern Province|Southern Province|Western Province|City of Kigali|Kigali City|Umujyi wa Kigali",
  // Zambia: 10 provinces
  "ZM|Copperbelt|Luapula|Lusaka Province|Muchinga|North-Western|North Western|Southern Province|Western Province|Eastern Province|Northern Province|Central Province",
  // Zimbabwe: 10 provinces
  "ZW|Manicaland|Mashonaland Central|Mashonaland East|Mashonaland West|Masvingo|Matabeleland North|Matabeleland South|Midlands Province|Bulawayo|Harare",
  // Cameroon: 10 regions
  "CM|Adamawa|Adamaoua|Centre Region|East Region|Far North|Extrême-Nord|Extreme-Nord|Littoral|North-West|North West|West Region|South-West|South West|South Region|North Region|Centre",
  // Senegal: 14 regions
  "SN|Dakar|Diourbel|Fatick|Kaffrine|Kaolack|Kedougou|Kédougou|Kolda|Louga|Matam|Saint-Louis|Sedhiou|Sédhiou|Tambacounda|Thies|Thiès|Ziguinchor",
  // Côte d'Ivoire: districts and commonly named regions
  "CI|Abidjan|Yamoussoukro|Bas-Sassandra|Comoé|Comoe|Denguele|Denguélé|Goh-Djiboua|Gôh-Djiboua|Lacs|Lagunes|Montagnes|Sassandra-Marahoue|Sassandra-Marahoué|Savanes|Vallee du Bandama|Vallée du Bandama|Woroba|Zanzan|Folon|Bere|Béré|Iffou|N'Zi|Moronou|Gbokle|Gbôklè|Hambol|Guemon|Guémon|Tonkpi|Bounkani|Gontougo|Indenie-Djuablin|Indénié-Djuablin|Agneby-Tiassa|Agnéby-Tiassa|Sud-Comoe|Sud-Comoé|Grands-Ponts|La Me|La Mé|Sud-Bandama|San-Pedro|San-Pédro|Guepleu|Porho|Moronou",
  // Ethiopia: regions and chartered cities
  "ET|Addis Ababa|Afar|Amhara|Benishangul-Gumuz|Benishangul Gumuz|Central Ethiopia|Dire Dawa|Gambela|Harari|Oromia|Sidama|Somali Region|South Ethiopia|South West Ethiopia|Southwest Ethiopia|Tigray|SNNPR|Southern Nations",
  // Tanzania: regions
  "TZ|Dodoma|Arusha|Kilimanjaro|Tanga|Morogoro|Pwani|Dar es Salaam|Lindi|Mtwara|Ruvuma|Iringa|Mbeya|Singida|Tabora|Kigoma|Shinyanga|Kagera|Mwanza|Mara|Manyara|Njombe|Katavi|Simiyu|Geita|Songwe|Unguja|Pemba|Zanzibar",
  // Mozambique: 11 provinces
  "MZ|Cabo Delgado|Gaza|Inhambane|Manica|Maputo City|Maputo Province|Nampula|Niassa|Sofala|Tete|Zambezia|Zambézia|Cidade de Maputo|Maputo",
  // Angola: 18 provinces
  "AO|Bengo|Benguela|Bie|Bié|Cabinda|Cuando Cubango|Cuanza Norte|Cuanza Sul|Cunene|Huambo|Huila|Huíla|Luanda|Lunda Norte|Lunda Sul|Malanje|Moxico|Namibe|Uige|Uíge|Zaire",
  // Malawi: 3 regions
  "MW|Northern Region|Central Region|Southern Region|Northern Malawi|Central Malawi|Southern Malawi",
  // Uganda: sub-regions
  "UG|Central Region|Western Region|Eastern Region|Northern Region|Central Uganda|Western Uganda|Eastern Uganda|Northern Uganda|Buganda|Bunyoro|Ankole|Teso|Acholi|Lango|Karamoja|Busoga|Bukedi|Kigezi",
  // Burkina Faso: 13 regions
  "BF|Boucle du Mouhoun|Cascades|Centre|Centre-Est|Centre-Est|Centre-Nord|Centre-Ouest|Centre-Sud|Est|Hauts-Bassins|Nord|Plateau-Central|Sahel|Sud-Ouest",
  // Mali: regions + Bamako
  "ML|Bamako|Gao|Kayes|Kidal|Koulikoro|Mopti|Segou|Ségou|Sikasso|Tombouctou|Timbuktu|Menaka|Ménaka|Taoudeni|Taoudénit",
  // Niger: 7 regions + Niamey
  "NE|Agadez|Diffa|Dosso|Maradi|Niamey|Tahoua|Tillaberi|Tillabéri|Zinder",
  // Benin: 12 departments
  "BJ|Alibori|Atacora|Atlantique|Borgou|Collines|Couffo|Donga|Littoral|Mono|Oueme|Ouémé|Plateau|Zou",
  // Togo: 5 régions
  "TG|Kara|Centrale|Maritime|Plateaux|Savanes",
  // Guinea: 8 regions + Conakry
  "GN|Boké|Boke|Conakry|Faranah|Kankan|Kindia|Labe|Labé|Mamou|Nzerekore|N'Zérékoré|Fouta Djallon|Basse Guinee|Haute Guinee|Guinee Forestiere|Moyenne Guinee",
  // Sierra Leone: provinces + Western Area
  "SL|Eastern Province|Northern Province|Southern Province|North West Province|Western Area|Western Rural|Western Urban",
  // Liberia: counties
  "LR|Bomi|Bong|Grand Bassa|Grand Cape Mount|Grand Gedeh|Grand Kru|Lofa|Margibi|Maryland|Montserrado|Nimba|River Cess|River Gee|Sinoe|Gbarpolu",
  // Namibia: 14 regions
  "NA|Khomas|Erongo|Hardap|Karas|Kavango East|Kavango West|Kunene|Ohangwena|Omaheke|Omusati|Oshana|Oshikoto|Otjozondjupa|Zambezi",
  // Botswana: districts
  "BW|Ghanzi|Kgalagadi|Kgatleng|Kweneng|North East District|North West District|South East District|Southern District|Central District|Chobe|Ngamiland|Kgalagadi",
  // Gabon: 9 provinces
  "GA|Estuaire|Haut-Ogooue|Haut-Ogooué|Moyen-Ogooue|Moyen-Ogooué|Ngounie|Ngounié|Nyanga|Ogooue-Ivindo|Ogooué-Ivindo|Ogooue-Lolo|Ogooué-Lolo|Ogooue-Maritime|Ogooué-Maritime|Woleu-Ntem|Woleu-Ntem",
  // Eritrea: 6 regions
  "ER|Anseba|Debub|Debubawi Keyih Bahri|Gash-Barka|Maekel|Semienawi Keyih Bahri|Central Region|Southern Region|Northern Red Sea|Southern Red Sea",
  // Madagascar: 23 regions
  "MG|Analamanga|Analanjirofo|Androy|Anosy|Atsimo-Andrefana|Atsimo-Atsinanana|Atsinanana|Betsiboka|Boeny|Bongolava|Diana|Haute Matsiatra|Alaotra-Mangoro|Amoron'i Mania|Atsimo Atsinanana|Ihorombe|Itasy|Melaky|Menabe|Sava|Sofia|Vakinankaratra|Vatovavy|Fitovinany|Matsiatra Ambony|Analalanga|Alaotra Mangoro|Amoron'i Mania|Vatovavy-Fitovinany",
  // DR Congo: 26 provinces
  "CD|Kinshasa|Kongo-Central|Kongo Central|Bas-Congo|Kwango|Kwilu|Mai-Ndombe|Kasaï|Kasai|Kasaï-Central|Kasaï-Oriental|Lomami|Sankuru|Maniema|South Kivu|Sud-Kivu|North Kivu|Nord-Kivu|Ituri|Haut-Uele|Bas-Uele|Tshopo|Mongala|Nord-Ubangi|South Ubangi|Sud-Ubangi|Équateur|Equateur|Tshuapa|Haut-Lomami|Lualaba|Haut-Katanga|Tanganyika|Haut-Mongala",
  // Congo (Brazzaville): 10 departments + Brazzaville
  "CG|Brazzaville|Bouenza|Cuvette|Cuvette-Ouest|Kouilou|Lekoumou|Likouala|Niari|Plateaux|Pointe-Noire|Sangha",
  // Chad: provinces (major)
  "TD|N'Djamena|Hadjer-Lamis|Logone Occidental|Logone Oriental|Mayo-Kebbi Est|Mayo-Kebbi Ouest|Moyen-Chari|Ouaddai|Salamat|Tandjile|Wadi Fira|Batha|Borkou|Ennedi|Kanem|Sila|Tibesti",
  // CAR: prefectures (major)
  "CF|Bangui|Bamingui-Bangoran|Basse-Kotto|Haute-Kotto|Haut-Mbomou|Kemo|Mambere-Kadei|Mbomou|Nana-Grebizi|Nana-Mambere|Ombella-M'Poko|Ouaka|Ouham|Ouham-Pende|Sangha-Mbaere|Vakaga|Lobaye",
  // Gambia: divisions
  "GM|Banjul|Central River|Central River Division|Lower River|North Bank|Upper River|West Coast|Kanifing|Brikama|Basse|Janjanbureh|Kerewan|Mansa Konko|Brikama",
  // Guinea-Bissau: regions
  "GW|Bissau|Bafata|Bafatá|Biombo|Bolama|Cacheu|Gabu|Gabú|Oio|Quinara|Quínara|Tombali|Tombali",
  // Eswatini: 4 regions
  "SZ|Hhohho|Lubombo|Manzini|Shiselweni",
  // Lesotho: 10 districts
  "LS|Berea|Butha-Buthe|Leribe|Mafeteng|Mohale's Hoek|Mokhotlong|Qacha's Nek|Quthing|Thaba-Tseka|Maseru",
  // Burundi
  "BI|Bujumbura Mairie|Bujumbura Rural|Bubanza|Bururi|Cankuzo|Cibitoke|Gitega|Karuzi|Kayanza|Kirundo|Makamba|Muramvya|Muyinga|Mwaro|Ngozi|Rutana|Ruyigi",
  // South Africa neighbours' common qualifiers
  "ZA|Gauteng Province|Western Cape Province|KZN|Eastern Cape Province|Free State Province|Limpopo Province|Mpumalanga Province|North West Province|Northern Cape Province",
];

// Division names shared with non-African places ("Georgia", "Victoria") are excluded by design.
