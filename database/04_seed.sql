insert into public.categories (name, slug) values
  ('Classic','classic'), ('Chocolate','chocolate'), ('Nut','nut'), ('Savory','savory'), ('Fruit','fruit');

insert into public.store_settings (key, value) values
  ('free_delivery_threshold', 500),
  ('delivery_fee', 50);

insert into public.products (id, category_id, name, description, price, image, gallery, ingredients, allergens, best_seller) values
('classic-butter', (select id from public.categories where slug='classic'), 'Classic Butter Croissant',
 'Golden, delicate layers with rich cultured butter and a tender honeycomb centre.', 150, 'classic-butter.jpg', '{}',
 array['Wheat flour','Cultured butter','Milk','Yeast','Sea salt'], 'gluten (wheat) and milk', true),
('chocolate', (select id from public.categories where slug='chocolate'), 'Chocolate Croissant',
 'Our flaky signature pastry wrapped around silky dark chocolate.', 180, 'chocolate.jpg', '{}',
 array['Wheat flour','Butter','Dark chocolate','Milk','Yeast'], 'gluten (wheat) and milk', true),
('almond', (select id from public.categories where slug='nut'), 'Almond Croissant',
 'Twice-baked with fragrant almond cream and toasted almond flakes.', 200, 'almond.jpg', '{}',
 array['Wheat flour','Butter','Almond','Egg','Sugar'], 'gluten (wheat), milk, eggs and tree nuts (almond)', true),
('pistachio', (select id from public.categories where slug='nut'), 'Pistachio Croissant',
 'A generous pistachio cream filling in crisp, buttery layers.', 220, 'pistachio.jpg', '{}',
 array['Wheat flour','Butter','Pistachio','Milk','Sugar'], 'gluten (wheat), milk and tree nuts (pistachio)', true),
('cheese', (select id from public.categories where slug='savory'), 'Three Cheese Croissant',
 'A savoury, golden croissant filled with a mellow blend of cheeses.', 190, 'cheese.jpg', '{}',
 array['Wheat flour','Butter','Cheddar','Mozzarella','Thyme'], 'gluten (wheat) and milk', false),
('zaatar', (select id from public.categories where slug='savory'), 'Zaatar Croissant',
 'A fragrant Levantine zaatar and olive oil twist on a French classic.', 170, 'zaatar.webp', '{}',
 array['Wheat flour','Butter','Zaatar','Olive oil','Sesame'], 'gluten (wheat), milk and sesame', false),
('hazelnut', (select id from public.categories where slug='chocolate'), 'Hazelnut Praline Croissant',
 'Roasted hazelnut praline and chocolate nestled in flaky pastry.', 210, 'hazelnut.jpg', '{}',
 array['Wheat flour','Butter','Hazelnut','Chocolate','Milk'], 'gluten (wheat), milk and tree nuts (hazelnut)', false),
('strawberry', (select id from public.categories where slug='fruit'), 'Strawberry Cream Croissant',
 'Filled with vanilla cream and bright strawberry preserve.', 195, 'strawberry.jpg', '{}',
 array['Wheat flour','Butter','Strawberry','Cream','Vanilla'], 'gluten (wheat) and milk', false),
('mini-box', (select id from public.categories where slug='classic'), 'Mini Croissant Box (6)',
 'Six bite-sized butter croissants, made for sharing.', 360, 'mini-box.jpg', '{}',
 array['Wheat flour','Butter','Milk','Yeast','Sea salt'], 'gluten (wheat) and milk', false),
('cinnamon', (select id from public.categories where slug='classic'), 'Cinnamon Sugar Croissant',
 'A crisp, fragrant croissant finished with cinnamon sugar.', 165, 'cinnamon.webp', '{}',
 array['Wheat flour','Butter','Cinnamon','Sugar','Milk'], 'gluten (wheat) and milk', false),
('plain', (select id from public.categories where slug='classic'), 'Plain Croissant',
 'Our simplest croissant: crisp, golden outside and soft, buttery layers inside. Baked fresh every morning.', 50,
 '../croissants/croissant-3.webp',
 array['../croissants/croissant-3.webp','../croissants/croissant-2.webp','../croissants/croissant-1.webp'],
 array['Wheat flour','Butter','Milk','Sugar','Yeast','Salt'], 'gluten (wheat) and milk', false);