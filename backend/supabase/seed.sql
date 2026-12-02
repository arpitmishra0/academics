-- Starter data: subjects, one demo class, its timetable, and two demo tests with answer keys.
-- Run after schema.sql (SQL Editor -> paste -> Run). Edit or delete the demo rows before going live.

insert into public.subjects (name, sort) values
  ('Physics',1), ('Chemistry',2), ('Mathematics',3), ('Biology',4), ('English',5)
on conflict (name) do nothing;

insert into public.classes (id, name, session) values
  ('XII-B-2026', 'XII-B · Science', '2026-27')
on conflict (id) do nothing;

insert into public.batches (id, class_id, name) values
  ('XII26-MA', 'XII-B-2026', 'Morning A'),
  ('XII26-EB', 'XII-B-2026', 'Evening B')
on conflict (id) do nothing;

-- Timetable: period 4 is the break
insert into public.timetable (class_id, day, period, start_time, end_time, subject)
select 'XII-B-2026', d.day, p.n, p.s, p.e,
       case when p.n = 4 then 'Break' else (d.subs)[case when p.n < 4 then p.n else p.n - 1 end] end
from (values
  ('Monday',    array['Physics','Chemistry','Mathematics','English','Biology','Physics Lab','Physics Lab']),
  ('Tuesday',   array['Mathematics','Physics','Biology','Chemistry','English','Games','Library']),
  ('Wednesday', array['Chemistry','Mathematics','Physics','Biology','Mathematics','Chemistry Lab','Chemistry Lab']),
  ('Thursday',  array['Biology','English','Mathematics','Physics','Chemistry','Biology Lab','Biology Lab']),
  ('Friday',    array['Physics','Mathematics','Chemistry','English','Biology','Computer','Mathematics']),
  ('Saturday',  array['Mathematics','Chemistry','Physics','Biology','Doubt Clearing','—','—'])
) as d(day, subs)
cross join (values
  (1,'08:00','08:45'),(2,'08:45','09:30'),(3,'09:30','10:15'),(4,'10:15','10:35'),
  (5,'10:35','11:20'),(6,'11:20','12:05'),(7,'12:05','12:50'),(8,'12:50','13:35')
) as p(n, s, e)
on conflict (class_id, batch_id, day, period) do nothing;

insert into public.tests (id, class_id, name, test_date, key_published, kind) values
  ('ut3-2026', 'XII-B-2026', 'Unit Test 3', '2026-10-17', true,  'omr'),
  ('pb1-2026', 'XII-B-2026', 'Pre-Board 1', '2026-11-07', false, 'online')
on conflict (id) do nothing;

insert into public.questions (test_id, q_no, subject, question, options, answer, solution) values
  ('ut3-2026',1,'Physics','A convex lens has a focal length of +50 cm. Its power is:','["+0.5 D","+2 D","−2 D","+5 D"]',1,'["Power P = 1 / f, with f in metres.","P = 1 / 0.50 = +2 D (positive for a converging lens)."]'),
  ('ut3-2026',2,'Chemistry','The pH of a 0.001 M HCl solution is:','["1","2","3","11"]',2,'["HCl is a strong acid, so [H⁺] = 0.001 = 10⁻³ M.","pH = −log[H⁺] = 3."]'),
  ('ut3-2026',3,'Mathematics','A is a 3 × 3 matrix with |A| = 4. Then |adj A| is:','["4","8","16","64"]',2,'["For an n × n matrix, |adj A| = |A|ⁿ⁻¹.","n = 3, so |adj A| = 4² = 16."]'),
  ('ut3-2026',4,'Biology','The structural and functional unit of the kidney is the:','["Neuron","Nephron","Alveolus","Villus"]',1,'["Each kidney has about one million nephrons.","Filtration, reabsorption and secretion all happen in the nephron."]'),
  ('pb1-2026',1,'Physics','A charge of 2 µC is placed at the centre of a cube of side 10 cm. What is the electric flux through one face?','["3.77 × 10⁴ N·m²/C","2.26 × 10⁵ N·m²/C","3.77 × 10⁵ N·m²/C","1.13 × 10⁴ N·m²/C"]',0,'["Gauss''s law: total flux φ = q / ε₀ = (2 × 10⁻⁶) / (8.854 × 10⁻¹²) = 2.26 × 10⁵ N·m²/C.","The charge is at the centre, so the flux divides equally over 6 faces.","Flux through one face = 2.26 × 10⁵ / 6 = 3.77 × 10⁴ N·m²/C."]'),
  ('pb1-2026',2,'Physics','A wire of resistance R is stretched uniformly to twice its length. Its new resistance is:','["2R","4R","R/2","R/4"]',1,'["Volume stays constant, so when length doubles the cross-section area halves.","R = ρL/A → R'' = ρ(2L)/(A/2) = 4ρL/A = 4R."]'),
  ('pb1-2026',3,'Chemistry','What is the hybridisation of each carbon atom in ethyne (C₂H₂)?','["sp³","sp²","sp","dsp²"]',2,'["Each carbon forms one σ bond to H and one σ + two π bonds to the other carbon.","Two σ bonds → two hybrid orbitals → sp hybridisation, linear shape (180°)."]'),
  ('pb1-2026',4,'Chemistry','9.8 g of H₂SO₄ is dissolved in 500 g of water. The molality of the solution is:','["0.1 m","0.2 m","0.4 m","0.02 m"]',1,'["Molar mass of H₂SO₄ = 98 g/mol, so moles = 9.8 / 98 = 0.1 mol.","Molality = moles of solute / kg of solvent = 0.1 / 0.5 = 0.2 mol/kg."]'),
  ('pb1-2026',5,'Mathematics','d/dx (sin²x) equals:','["2 sin x","sin 2x","cos 2x","2 cos x"]',1,'["Chain rule: d/dx (sin²x) = 2 sin x · cos x.","2 sin x cos x = sin 2x."]'),
  ('pb1-2026',6,'Mathematics','The value of ∫₀^{π/2} sin x dx is:','["0","π/2","1","2"]',2,'["∫ sin x dx = −cos x.","[−cos x]₀^{π/2} = −cos(π/2) + cos 0 = 0 + 1 = 1."]'),
  ('pb1-2026',7,'Biology','The light reactions of photosynthesis take place in the:','["Stroma","Thylakoid membrane","Cytoplasm","Mitochondrial matrix"]',1,'["Photosystems I and II and the electron transport chain sit in the thylakoid membrane.","The stroma hosts the Calvin cycle (dark reactions), not the light reactions."]'),
  ('pb1-2026',8,'English','Choose the word closest in meaning to ''candid'':','["Secretive","Frank","Careless","Polite"]',1,'["''Candid'' means truthful and straightforward.","''Frank'' carries the same meaning; the others do not."]')
on conflict (test_id, q_no) do nothing;
