-- Chefa – option lists (taken from the signup and feed designs) and three demo chefs.
-- Demo chefs are marked is_demo = true and are deleted before launch (ROADMAP phase 8).

insert into public.options (group_id, id, name_he, sort_order) values
  ('region', 'north',      'צפון',             1),
  ('region', 'haifa',      'חיפה והקריות',      2),
  ('region', 'sharon',     'שרון',             3),
  ('region', 'center',     'מרכז',             4),
  ('region', 'tel-aviv',   'תל אביב',          5),
  ('region', 'jerusalem',  'ירושלים',          6),
  ('region', 'shfela',     'שפלה',             7),
  ('region', 'south',      'דרום',             8),
  ('region', 'eilat',      'אילת והערבה',       9),

  ('meal', 'tasting',      'ארוחת טעימות',      1),
  ('meal', 'fine-dining',  'פיין דיינינג',      2),
  ('meal', 'buffet',       'בופה',             3),
  ('meal', 'shabbat',      'ארוחת שישי',        4),
  ('meal', 'home-style',   'אוכל ביתי',         5),
  ('meal', 'bbq',          'על האש',           6),

  ('cuisine', 'italian',   'איטלקי',           1),
  ('cuisine', 'asian',     'אסייתי',           2),
  ('cuisine', 'mediterranean', 'ים-תיכוני',    3),
  ('cuisine', 'vegan',     'טבעוני',           4),

  ('occasion', 'bachelorette',  'מסיבות רווקות',      1),
  ('occasion', 'friday-dinner', 'ארוחות שישי',        2),
  ('occasion', 'small-wedding', 'חתונות קטנות',       3),
  ('occasion', 'birthday',      'ימי הולדת',          4),
  ('occasion', 'family',        'ארוחה משפחתית קטנה', 5),
  ('occasion', 'corporate',     'אירועי חברה',        6),

  ('catering_service', 'dishes',      'כלים רגילים',            1),
  ('catering_service', 'disposables', 'כלים חד-פעמיים',         2),
  ('catering_service', 'staff',       'צוות הגשה',              3),
  ('catering_service', 'setup',       'שולחנות, מפות והקמה',    4)
on conflict (group_id, id) do nothing;

insert into public.chefs
  (slug, category, display_name, birth_date, region, kosher, food_tags, occasions, menu_flexibility,
   bio, work_history, usual_days, whatsapp, collage_layout, status, approved_at, is_demo)
values
  ('demo-amit', 'private_chef', 'עמית', date '2004-06-01', 'center', 'kosher',
   '{tasting,fine-dining,mediterranean}', '{bachelorette,birthday}', 4,
   'גדלתי במטבח של סבתא שלי, ומשם זה התחיל. היום אני מבשל מטבח ים-תיכוני עם טוויסטים, עם הרבה ירקות עונתיים ודגים טריים.',
   '[{"place":"מסעדת הנמל","role":"סו-שף"},{"place":"ביסטרו לילך","role":"טבח ראשי"}]',
   '{4,5}', '0500000000', 'grid4', 'approved', now(), true),
  ('demo-noa', 'private_chef', 'נועה', date '1995-03-15', 'sharon', 'not_kosher',
   '{shabbat,buffet,italian}', '{friday-dinner,family}', 5,
   null, '[]', '{3,4,5}', '0500000000', 'big3', 'approved', now(), true),
  ('demo-galil-catering', 'catering', 'קייטרינג הגליל', null, 'north', 'kosher_mehadrin',
   '{buffet,home-style}', '{small-wedding,corporate}', 3,
   'קייטרינג משפחתי שמבשל לאירועים בצפון כבר שנים. שולחנות בופה עשירים, אוכל ביתי וטרי מהבוקר של האירוע.',
   '[]', '{0,1,2,3,4}', '0500000000', 'tall3', 'approved', now(), true)
on conflict (slug) do nothing;

update public.chefs set guests_min = 40, guests_max = 300, catering_services = '{dishes,staff,setup}'
where slug = 'demo-galil-catering';
