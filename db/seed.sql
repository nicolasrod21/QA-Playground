-- seed.sql — datos semilla. Borra TODO y vuelve a un estado conocido.
-- Se usa con: npm run db:seed  |  npm run db:reset  |  POST /api/admin/reset
TRUNCATE inventory_movements, order_items, orders, cart_items, carts,
         coupons, products, categories, sessions, users, rate_limits
RESTART IDENTITY CASCADE;

-- Usuarios (contraseñas con bcrypt vía pgcrypto).
-- El admin nace con una contraseña aleatoria imposible de adivinar: la real se toma de la
-- variable de entorno ADMIN_PASSWORD (scripts/seed.mjs y POST /api/admin/reset la aplican).
INSERT INTO users (email, password_hash, full_name, role, is_locked) VALUES
  ('admin@qa.test',     crypt(gen_random_uuid()::text, gen_salt('bf', 10)), 'Admin QA',        'admin',    FALSE),
  ('ana@qa.test',       crypt('Password123!', gen_salt('bf', 10)), 'Ana Tester',      'customer', FALSE),
  ('luis@qa.test',      crypt('Password123!', gen_salt('bf', 10)), 'Luis Automation', 'customer', FALSE),
  ('bloqueado@qa.test', crypt('Password123!', gen_salt('bf', 10)), 'Usuario Bloqueado','customer', TRUE);

INSERT INTO categories (slug, name) VALUES
  ('electronica', 'Electrónica'),
  ('hogar',       'Hogar'),
  ('deportes',    'Deportes'),
  ('libros',      'Libros'),
  ('ropa',        'Ropa');

INSERT INTO products (sku, name, description, category_id, price, stock, is_active) VALUES
  ('ELEC-001', 'Auriculares Bluetooth',      'Auriculares inalámbricos con cancelación de ruido.',  1,  59.99,  25, TRUE),
  ('ELEC-002', 'Teclado Mecánico',           'Teclado mecánico switches rojos, retroiluminado.',    1,  89.90,  10, TRUE),
  ('ELEC-003', 'Mouse Inalámbrico',          'Mouse ergonómico 2.4 GHz.',                           1,  19.99,  50, TRUE),
  ('ELEC-004', 'Monitor 27"',                'Monitor IPS 27 pulgadas 144 Hz.',                     1, 249.00,   3, TRUE),
  ('ELEC-005', 'Cable USB-C',                'Cable USB-C a USB-C de 1 metro.',                     1,   0.99, 200, TRUE),
  ('ELEC-006', 'Webcam HD',                  'Webcam 1080p con micrófono.',                         1,  45.50,   0, TRUE),
  ('HOG-001',  'Cafetera Espresso',          'Cafetera espresso 15 bares.',                         2, 129.99,   8, TRUE),
  ('HOG-002',  'Juego de Sartenes',          'Set de 3 sartenes antiadherentes.',                   2,  39.95,  15, TRUE),
  ('HOG-003',  'Lámpara de Escritorio',      'Lámpara LED regulable.',                              2,  24.99,   1, TRUE),
  ('HOG-004',  'Almohada Viscoelástica',     'Almohada ergonómica de espuma viscoelástica.',        2,  29.00,  30, TRUE),
  ('HOG-005',  'Aspiradora Robot',           'Modelo descontinuado.',                               2, 199.99,   5, FALSE),
  ('DEP-001',  'Balón de Fútbol',            'Balón tamaño 5 oficial.',                             3,  25.00,  40, TRUE),
  ('DEP-002',  'Esterilla de Yoga',          'Esterilla antideslizante de 6 mm.',                   3,  18.75,  22, TRUE),
  ('DEP-003',  'Mancuernas 5 kg (par)',      'Par de mancuernas recubiertas.',                      3,  34.90,   0, TRUE),
  ('DEP-004',  'Bicicleta Estática',         'Bicicleta estática con monitor de ritmo cardíaco.',   3, 349.00,   2, TRUE),
  ('LIB-001',  'Clean Code',                 'Libro sobre buenas prácticas de programación.',       4,  37.50,  12, TRUE),
  ('LIB-002',  'Testing Ágil',               'Guía práctica de testing en equipos ágiles.',         4,  42.00,   9, TRUE),
  ('LIB-003',  'SQL para Testers',           'Consultas SQL esenciales para QA.',                   4,  27.30,  18, TRUE),
  ('LIB-004',  'El Arte del Debugging',      'Técnicas para encontrar y corregir bugs.',            4,  31.99,   6, TRUE),
  ('ROP-001',  'Camiseta Bug Hunter',        'Camiseta 100% algodón, talla M.',                     5,  15.00,  60, TRUE),
  ('ROP-002',  'Sudadera QA',                'Sudadera con capucha, talla L.',                      5,  44.99,  14, TRUE),
  ('ROP-003',  'Gorra Selenium',             'Gorra ajustable bordada.',                            5,  12.49,  35, TRUE),
  ('ROP-004',  'Calcetines Assert',          'Pack de 3 pares.',                                    5,   9.99, 100, TRUE),
  ('ROP-005',  'Chaqueta Impermeable',       'Chaqueta ligera resistente al agua.',                 5,  79.00,   4, TRUE);

INSERT INTO inventory_movements (product_id, change, reason)
SELECT id, stock, 'seed' FROM products WHERE stock > 0;

INSERT INTO coupons (code, description, discount_type, discount_value, min_total, max_discount, usage_limit, used_count, expires_at, is_active) VALUES
  ('BIENVENIDA10', '10% de descuento',                         'percent', 10,  0,   NULL, NULL, 0, NULL,                    TRUE),
  ('FIJO5',        '5.00 de descuento en compras desde 20.00', 'fixed',    5, 20,   NULL, NULL, 0, '2099-12-31T23:59:59Z',  TRUE),
  ('MEGA50',       '50% (máx. 30.00) en compras desde 100.00', 'percent', 50, 100,  30,   NULL, 0, '2099-12-31T23:59:59Z',  TRUE),
  ('VENCIDO20',    '20% — cupón vencido',                      'percent', 20,  0,   NULL, NULL, 0, '2024-01-01T00:00:00Z',  TRUE),
  ('AGOTADO15',    '15% — límite de usos alcanzado',           'percent', 15,  0,   NULL, 1,    1, NULL,                    TRUE),
  ('INACTIVO',     'Cupón desactivado',                        'percent', 30,  0,   NULL, NULL, 0, NULL,                    FALSE),
  ('UNSOLOUSO',    '20% — sólo puede usarse 1 vez',            'percent', 20,  0,   NULL, 1,    0, NULL,                    TRUE);
