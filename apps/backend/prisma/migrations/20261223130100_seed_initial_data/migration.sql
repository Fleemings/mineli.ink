INSERT INTO "sub_category" ("id", "name", "updated_at") VALUES
    ('9f8ad175-b467-4a80-a27f-ebf8969f7b37', 'Botanica', CURRENT_TIMESTAMP),
    ('a9f4de65-4cf9-4294-a3f1-f690f5d5af03', 'Criaturas', CURRENT_TIMESTAMP),
    ('f702dd92-ab69-48eb-bc4d-f3cb72f329a7', 'borboletas', CURRENT_TIMESTAMP),
    ('5a8d0b13-d02e-4fca-b2f5-2f7f08be564f', 'Oceano', CURRENT_TIMESTAMP);

INSERT INTO "category" ("id", "name", "updated_at") VALUES
    ('cat-00000000000000000000000000000001', 'FLASH', CURRENT_TIMESTAMP),
    ('cat-00000000000000000000000000000002', 'PRINT', CURRENT_TIMESTAMP),
    ('cat-00000000000000000000000000000003', 'BANDEIRA', CURRENT_TIMESTAMP),
    ('cat-00000000000000000000000000000004', 'MADEIRA', CURRENT_TIMESTAMP);

WITH product(id, name, description, image_path, size, price) AS (VALUES
    ('c4d3f7d1-0e5a-4d85-8db7-e8f1f7b3b3b1', 'Botânica I',
        'Flash botânico com traço leve e composição orgânica.', 'flashes/botanica_1.jpeg', '7cm', 120),
    ('ebeb4f0d-56c2-4d3f-b6f6-f2f0fdf51e2b', 'Botânica II',
        'Composição floral autoral para aplicação delicada.', 'flashes/botanica_2.jpeg', '8cm', 140),
    ('f01735b9-c2bb-4755-a39e-258f5247ce76', 'Botânica III',
        'Elemento botânico com linhas finas e detalhes naturais.', 'flashes/botanica_3.jpeg', '6cm', 110),
    ('2082ce66-8b8a-4293-bf40-a69f4f267220', 'Botânica IV',
        'Desenho botânico com foco em contraste e fluidez.', 'flashes/botanica_4.jpeg', '9cm', 150),
    ('9c5c5a2e-4cb1-474d-8687-10fcbf8e2ef6', 'Criatura I',
        'Flash inspirado em criatura fantástica com identidade forte.', 'flashes/criatura_1.jpeg', '10cm', 170),
    ('5dcbcb54-cce3-4ca1-9f55-f9c66b1a96d1', 'Oceano I',
        'Composição oceânica com movimento e leitura limpa.', 'flashes/oceano_1.jpeg', '9cm', 160)
)
INSERT INTO "product" ("id", "name", "description", "image_urls", "size", "price", "status", "category_id", "updated_at")
SELECT product.id, product.name, product.description, json_array(product.image_path), product.size,
    product.price, 'available', category.id, CURRENT_TIMESTAMP
FROM product
JOIN "category" AS category ON category."name" = 'FLASH';

INSERT INTO "product_sub_category" ("product_id", "sub_category_id") VALUES
    ('c4d3f7d1-0e5a-4d85-8db7-e8f1f7b3b3b1', '9f8ad175-b467-4a80-a27f-ebf8969f7b37'),
    ('ebeb4f0d-56c2-4d3f-b6f6-f2f0fdf51e2b', '9f8ad175-b467-4a80-a27f-ebf8969f7b37'),
    ('f01735b9-c2bb-4755-a39e-258f5247ce76', '9f8ad175-b467-4a80-a27f-ebf8969f7b37'),
    ('2082ce66-8b8a-4293-bf40-a69f4f267220', '9f8ad175-b467-4a80-a27f-ebf8969f7b37'),
    ('9c5c5a2e-4cb1-474d-8687-10fcbf8e2ef6', 'a9f4de65-4cf9-4294-a3f1-f690f5d5af03'),
    ('5dcbcb54-cce3-4ca1-9f55-f9c66b1a96d1', '5a8d0b13-d02e-4fca-b2f5-2f7f08be564f');

