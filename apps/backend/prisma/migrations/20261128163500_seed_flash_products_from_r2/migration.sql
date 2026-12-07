-- Seed initial flash products from R2 object keys
INSERT INTO "Product" (
    "id",
    "name",
    "description",
    "imagePath",
    "size",
    "price",
    "status",
    "category",
    "createdAt",
    "updatedAt"
) VALUES
    (
        'c4d3f7d1-0e5a-4d85-8db7-e8f1f7b3b3b1',
        'Botânica I',
        'Flash botânico com traço leve e composição orgânica.',
        'flashes/botanica_1.jpeg',
        '7cm',
        120,
        'available',
        'FLASH',
        CURRENT_TIMESTAMP,
        CURRENT_TIMESTAMP
    ),
    (
        'ebeb4f0d-56c2-4d3f-b6f6-f2f0fdf51e2b',
        'Botânica II',
        'Composição floral autoral para aplicação delicada.',
        'flashes/botanica_2.jpeg',
        '8cm',
        140,
        'available',
        'FLASH',
        CURRENT_TIMESTAMP,
        CURRENT_TIMESTAMP
    ),
    (
        'f01735b9-c2bb-4755-a39e-258f5247ce76',
        'Botânica III',
        'Elemento botânico com linhas finas e detalhes naturais.',
        'flashes/botanica_3.jpeg',
        '6cm',
        110,
        'available',
        'FLASH',
        CURRENT_TIMESTAMP,
        CURRENT_TIMESTAMP
    ),
    (
        '2082ce66-8b8a-4293-bf40-a69f4f267220',
        'Botânica IV',
        'Desenho botânico com foco em contraste e fluidez.',
        'flashes/botanica_4.jpeg',
        '9cm',
        150,
        'available',
        'FLASH',
        CURRENT_TIMESTAMP,
        CURRENT_TIMESTAMP
    ),
    (
        '9c5c5a2e-4cb1-474d-8687-10fcbf8e2ef6',
        'Criatura I',
        'Flash inspirado em criatura fantástica com identidade forte.',
        'flashes/criatura_1.jpeg',
        '10cm',
        170,
        'available',
        'FLASH',
        CURRENT_TIMESTAMP,
        CURRENT_TIMESTAMP
    ),
    (
        '5dcbcb54-cce3-4ca1-9f55-f9c66b1a96d1',
        'Oceano I',
        'Composição oceânica com movimento e leitura limpa.',
        'flashes/oceano_1.jpeg',
        '9cm',
        160,
        'available',
        'FLASH',
        CURRENT_TIMESTAMP,
        CURRENT_TIMESTAMP
    );

-- Link products to their tags
INSERT INTO "product_tag" ("product_id", "tag_id")
SELECT 'c4d3f7d1-0e5a-4d85-8db7-e8f1f7b3b3b1', t.id FROM "tag" t WHERE t."tag_name" = 'Botanica';

INSERT INTO "product_tag" ("product_id", "tag_id")
SELECT 'ebeb4f0d-56c2-4d3f-b6f6-f2f0fdf51e2b', t.id FROM "tag" t WHERE t."tag_name" = 'Botanica';

INSERT INTO "product_tag" ("product_id", "tag_id")
SELECT 'f01735b9-c2bb-4755-a39e-258f5247ce76', t.id FROM "tag" t WHERE t."tag_name" = 'Botanica';

INSERT INTO "product_tag" ("product_id", "tag_id")
SELECT '2082ce66-8b8a-4293-bf40-a69f4f267220', t.id FROM "tag" t WHERE t."tag_name" = 'Botanica';

INSERT INTO "product_tag" ("product_id", "tag_id")
SELECT '9c5c5a2e-4cb1-474d-8687-10fcbf8e2ef6', t.id FROM "tag" t WHERE t."tag_name" = 'Criaturas';

INSERT INTO "product_tag" ("product_id", "tag_id")
SELECT '5dcbcb54-cce3-4ca1-9f55-f9c66b1a96d1', t.id FROM "tag" t WHERE t."tag_name" = 'Oceano';
