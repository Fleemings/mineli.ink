DROP TABLE IF EXISTS "__initial_seed_rollback_guard";
CREATE TABLE "__initial_seed_rollback_guard" ("safe" INTEGER NOT NULL CONSTRAINT "seed_has_changed_or_is_referenced" CHECK ("safe" = 1));

WITH expected_product(id, name, description, image_path, size, price, sub_category_index) AS (VALUES
    ('c4d3f7d1-0e5a-4d85-8db7-e8f1f7b3b3b1', 'Botânica I', 'Flash botânico com traço leve e composição orgânica.', 'flashes/botanica_1.jpeg', '7cm', 120, 1),
    ('ebeb4f0d-56c2-4d3f-b6f6-f2f0fdf51e2b', 'Botânica II', 'Composição floral autoral para aplicação delicada.', 'flashes/botanica_2.jpeg', '8cm', 140, 1),
    ('f01735b9-c2bb-4755-a39e-258f5247ce76', 'Botânica III', 'Elemento botânico com linhas finas e detalhes naturais.', 'flashes/botanica_3.jpeg', '6cm', 110, 1),
    ('2082ce66-8b8a-4293-bf40-a69f4f267220', 'Botânica IV', 'Desenho botânico com foco em contraste e fluidez.', 'flashes/botanica_4.jpeg', '9cm', 150, 1),
    ('9c5c5a2e-4cb1-474d-8687-10fcbf8e2ef6', 'Criatura I', 'Flash inspirado em criatura fantástica com identidade forte.', 'flashes/criatura_1.jpeg', '10cm', 170, 2),
    ('5dcbcb54-cce3-4ca1-9f55-f9c66b1a96d1', 'Oceano I', 'Composição oceânica com movimento e leitura limpa.', 'flashes/oceano_1.jpeg', '9cm', 160, 4)
), expected_sub_category(sub_category_index, id, name) AS (VALUES
    (1, '9f8ad175-b467-4a80-a27f-ebf8969f7b37', 'Botanica'),
    (2, 'a9f4de65-4cf9-4294-a3f1-f690f5d5af03', 'Criaturas'),
    (3, 'f702dd92-ab69-48eb-bc4d-f3cb72f329a7', 'borboletas'),
    (4, '5a8d0b13-d02e-4fca-b2f5-2f7f08be564f', 'Oceano')
), expected_link(product_id, sub_category_id) AS (
    SELECT p.id, s.id FROM expected_product p
    JOIN expected_sub_category s ON s.sub_category_index = p.sub_category_index
), expected_category(id, name) AS (VALUES
    ('cat-00000000000000000000000000000001', 'FLASH'),
    ('cat-00000000000000000000000000000002', 'PRINT'),
    ('cat-00000000000000000000000000000003', 'BANDEIRA'),
    ('cat-00000000000000000000000000000004', 'MADEIRA')
)
INSERT INTO "__initial_seed_rollback_guard" ("safe")
SELECT
    (SELECT COUNT(*) FROM "category") = 4
    AND (SELECT COUNT(*) FROM "category" c JOIN expected_category e ON e.id = c.id AND e.name = c.name WHERE c.created_at = c.updated_at) = 4
    AND (SELECT COUNT(*) FROM "sub_category") = 4
    AND (SELECT COUNT(*) FROM "sub_category" s JOIN expected_sub_category e ON e.id = s.id AND e.name = s.name WHERE s.created_at = s.updated_at) = 4
    AND (SELECT COUNT(*) FROM "product") = 6
    AND (SELECT COUNT(*) FROM "product" p JOIN expected_product e ON e.id = p.id
        JOIN "category" c ON c.id = p.category_id
        WHERE p.name = e.name AND p.description = e.description AND p.image_urls = json_array(e.image_path)
        AND p.size = e.size AND p.price = e.price AND p.status = 'available' AND c.name = 'FLASH'
        AND p.created_at = p.updated_at) = 6
    AND (SELECT COUNT(*) FROM "product_sub_category") = 6
    AND (SELECT COUNT(*) FROM "product_sub_category" p JOIN expected_link e ON e.product_id = p.product_id AND e.sub_category_id = p.sub_category_id) = 6
    AND NOT EXISTS (SELECT 1 FROM "user")
    AND NOT EXISTS (SELECT 1 FROM "booking")
    AND NOT EXISTS (SELECT 1 FROM "product_order")
    AND NOT EXISTS (SELECT 1 FROM "password_reset_token")
    AND NOT EXISTS (SELECT 1 FROM "google_places_usage")
    AND NOT EXISTS (SELECT 1 FROM "instagram_gallery_cache")
    AND NOT EXISTS (SELECT 1 FROM "request_audit");

DROP TABLE "__initial_seed_rollback_guard";
DELETE FROM "product_sub_category" WHERE "product_id" IN (
    'c4d3f7d1-0e5a-4d85-8db7-e8f1f7b3b3b1', 'ebeb4f0d-56c2-4d3f-b6f6-f2f0fdf51e2b',
    'f01735b9-c2bb-4755-a39e-258f5247ce76', '2082ce66-8b8a-4293-bf40-a69f4f267220',
    '9c5c5a2e-4cb1-474d-8687-10fcbf8e2ef6', '5dcbcb54-cce3-4ca1-9f55-f9c66b1a96d1'
);
DELETE FROM "product" WHERE "id" IN (
    'c4d3f7d1-0e5a-4d85-8db7-e8f1f7b3b3b1', 'ebeb4f0d-56c2-4d3f-b6f6-f2f0fdf51e2b',
    'f01735b9-c2bb-4755-a39e-258f5247ce76', '2082ce66-8b8a-4293-bf40-a69f4f267220',
    '9c5c5a2e-4cb1-474d-8687-10fcbf8e2ef6', '5dcbcb54-cce3-4ca1-9f55-f9c66b1a96d1'
);
DELETE FROM "sub_category" WHERE "id" IN (
    '9f8ad175-b467-4a80-a27f-ebf8969f7b37', 'a9f4de65-4cf9-4294-a3f1-f690f5d5af03',
    'f702dd92-ab69-48eb-bc4d-f3cb72f329a7', '5a8d0b13-d02e-4fca-b2f5-2f7f08be564f'
);
DELETE FROM "category" WHERE "id" IN (
    'cat-00000000000000000000000000000001', 'cat-00000000000000000000000000000002',
    'cat-00000000000000000000000000000003', 'cat-00000000000000000000000000000004'
);
