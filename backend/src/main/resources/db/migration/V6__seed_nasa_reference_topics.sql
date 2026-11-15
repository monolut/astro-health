CREATE TABLE IF NOT EXISTS nasa_reference_topics (
    id BIGSERIAL PRIMARY KEY,
    topic_key VARCHAR(80) NOT NULL UNIQUE,
    category VARCHAR(80) NOT NULL,
    title VARCHAR(220) NOT NULL,
    summary TEXT NOT NULL,
    relevance TEXT NOT NULL,
    limitation TEXT NOT NULL,
    source_url VARCHAR(1200) NOT NULL,
    source_label VARCHAR(180) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_nasa_reference_category ON nasa_reference_topics(category);

INSERT INTO nasa_reference_topics (topic_key, category, title, summary, relevance, limitation, source_url, source_label) VALUES
('donki-flr', 'DONKI · VREME SPAȚIALĂ', 'Erupții solare · FLR', 'DONKI consemnează observații și clasificări ale erupțiilor solare.', 'Ajută la înțelegerea contextului general al activității solare din jurul unei perioade de misiune.', 'Nu măsoară radiația primită de un astronaut și nu este o alarmă personală.', 'https://api.nasa.gov/', 'NASA Open APIs'),
('donki-cme', 'DONKI · VREME SPAȚIALĂ', 'Ejecții coronale · CME', 'Înregistrări despre ejecții de masă coronală și legăturile lor cu alte evenimente observate.', 'Oferă context pentru urmărirea fenomenelor solare și a evoluției vremii spațiale.', 'Un eveniment CME nu descrie singur condițiile locale din vehicul și nu furnizează doză individuală.', 'https://api.nasa.gov/', 'NASA Open APIs'),
('donki-gst', 'DONKI · VREME SPAȚIALĂ', 'Furtuni geomagnetice · GST', 'Observații și clasificări DONKI despre furtuni geomagnetice.', 'Util pentru contextul științific și pentru explorarea cronologiei evenimentelor solare.', 'Nu înlocuiește monitorizarea operațională a mediului navei sau instrumentele de dozimetru.', 'https://api.nasa.gov/', 'NASA Open APIs'),
('donki-sep', 'DONKI · VREME SPAȚIALĂ', 'Particule energetice · SEP', 'Înregistrări despre evenimente cu particule solare energetice.', 'Relevante pentru cercetarea vremii spațiale și contextul de planificare a misiunilor.', 'Datele catalogate nu sunt o estimare a expunerii unui membru de echipaj.', 'https://api.nasa.gov/', 'NASA Open APIs'),
('donki-ips', 'DONKI · VREME SPAȚIALĂ', 'Șocuri interplanetare · IPS', 'Evenimente asociate propagării structurilor și șocurilor în mediul interplanetar.', 'Completează cronologia fenomenelor solare din catalogul DONKI.', 'Este context heliosferic, nu măsurare biomedicală sau telemetrie personală.', 'https://api.nasa.gov/', 'NASA Open APIs'),
('osdr-human', 'OSDR · BIOLOGIE ȘI SĂNĂTATE', 'Răspunsuri umane și fiziologie', 'OSDR găzduiește date biologice și biomedicale din studii de zbor spațial și analoguri terestre.', 'Poate susține explorarea cercetării publicate despre răspunsuri fiziologice în condiții relevante pentru spațiu.', 'Rezultatele unui studiu au populație, protocol și context propriu; nu sunt valorile astronautului autentificat.', 'https://science.nasa.gov/biological-physical/data/osdr/', 'NASA OSDR'),
('osdr-musculoskeletal', 'OSDR · BIOLOGIE ȘI SĂNĂTATE', 'Oase, mușchi și sistem cardiovascular', 'Caută studii pe teme musculoscheletale și cardiovasculare în seturile multidisciplinare OSDR.', 'Ajută la găsirea literaturii și a datelor de cercetare relevante pentru contramăsuri și adaptarea la zbor.', 'Modelele animale, analogurile și cohortele umane nu sunt direct interschimbabile și nu prescriu tratament.', 'https://science.nasa.gov/biological-physical/data/osdr/', 'NASA OSDR'),
('osdr-sleep-behavior', 'OSDR · BIOLOGIE ȘI SĂNĂTATE', 'Somn, comportament și ritm circadian', 'OSDR include tipuri de date fenotipice, fiziologice și comportamentale, în funcție de studiu.', 'Este util pentru identificarea studiilor care investighează adaptarea organismului și a comportamentului la condiții de misiune.', 'Metadatele bibliografice nu indică starea curentă a echipajului și nu oferă o evaluare psihologică.', 'https://science.nasa.gov/biological-physical/data/osdr/', 'NASA OSDR'),
('osdr-radiation-microgravity', 'OSDR · BIOLOGIE ȘI SĂNĂTATE', 'Radiații, microgravitație și organisme model', 'Repository-ul reunește seturi multi-modale despre organisme umane și non-umane, cu condiții experimentale specifice.', 'Compară teme și protocoale de cercetare și deschide dataset-ul original pentru context și metode.', 'Un rezultat experimental nu estimează automat riscul sau doza personală a unui astronaut.', 'https://science.nasa.gov/reference/osdr-faq/', 'NASA OSDR · FAQ'),
('osdr-environment', 'OSDR · BIOLOGIE ȘI SĂNĂTATE', 'Telemetrie de mediu din experimente', 'Unele resurse OSDR includ informații de mediu asociate experimentelor și hardware-ului.', 'Poate oferi context pentru interpretarea condițiilor unui experiment sau dataset.', 'Nu presupune că este flux live din misiunea Artemis-IV sau mediul actual al navei.', 'https://science.nasa.gov/biological-physical/data/osdr/', 'NASA OSDR')
ON CONFLICT (topic_key) DO NOTHING;
