
-- CupClub - Ürün alerjen bilgileri
-- Tahmini içerik eşleştirmesidir; doğrulanmış tarif bilgisi değildir.
-- Tedarikçi etiketleri ve gerçek tarifler bilinmemektedir.
--
-- Alerjen bilgisi belirtilmeyen ürünlerin alanlarına dokunulmaz.
-- Süt alerjeni "Süt" olarak belirtilir; "Laktoz" ile karıştırılmaz.

BEGIN;

UPDATE "Products" AS p
SET allergens = v.allergens
FROM (
    VALUES
        -- SICAK İÇECEKLER
        (63, 'Süt'),
        (67, 'Süt'),
        (68, 'Süt'),
        (69, 'Süt'),
        (70, 'Süt'),
        (75, 'Süt'),
        (76, 'Süt'),

        -- SOĞUK İÇECEKLER
        (77, 'Süt'),
        (79, 'Süt'),
        (80, 'Süt'),
        (83, 'Süt'),
        (84, 'Süt'),
        (88, 'Süt'),
        (89, 'Süt'),
        (90, 'Süt'),
        (91, 'Süt'),
        (92, 'Süt'),
        (93, 'Süt'),

        -- CHEESECAKE ÇEŞİTLERİ
        (107, 'Süt, Yumurta, Gluten'),
        (108, 'Süt, Yumurta, Gluten, Antep fıstığı'),
        (109, 'Süt, Yumurta, Gluten'),
        (110, 'Süt, Yumurta, Gluten'),

        -- KEK VE PASTALAR
        (111, 'Gluten, Süt, Yumurta'),
        (112, 'Gluten, Süt, Yumurta'),
        (113, 'Gluten, Süt, Yumurta'),
        (114, 'Gluten, Süt'),
        (115, 'Gluten, Süt, Yumurta'),
        (116, 'Gluten, Yumurta, Ceviz'),

        -- BAKLAVA ÇEŞİTLERİ
        (117, 'Gluten, Süt, Antep fıstığı'),
        (118, 'Gluten, Süt, Fındık'),
        (119, 'Gluten, Süt, Ceviz'),
        (120, 'Gluten, Süt, Antep fıstığı'),

        -- WAFFLE ÇEŞİTLERİ
        (121, 'Gluten, Süt, Yumurta'),
        (122, 'Gluten, Süt, Yumurta'),
        (123, 'Gluten, Süt, Yumurta'),
        (124, 'Gluten, Süt, Yumurta'),

        -- SÜTLÜ TATLILAR VE PUDİNGLER
        (125, 'Süt'),
        (126, 'Süt'),
        (127, 'Süt'),
        (128, 'Süt'),
        (129, 'Süt'),
        (130, 'Süt'),
        (131, 'Süt, Gluten'),

        -- KURABİYELER
        (132, 'Gluten, Süt'),
        (133, 'Gluten, Süt, Yumurta'),
        (134, 'Gluten, Süt, Yumurta'),
        (135, 'Gluten, Süt, Yumurta'),
        (136, 'Gluten, Süt, Yumurta'),
        (137, 'Gluten, Süt, Yumurta, Fındık'),
        (138, 'Gluten, Süt, Yumurta'),

        -- ATIŞTIRMALIKLAR
        (139, 'Gluten, Süt, Yumurta'),
        (140, 'Gluten, Süt, Yumurta'),
        (141, 'Gluten, Süt, Yumurta'),
        (142, 'Gluten, Süt, Yumurta'),
        (143, 'Gluten, Susam'),
        (144, 'Gluten, Süt, Yumurta'),
        (145, 'Gluten, Süt'),
        (146, 'Gluten, Süt'),
        (147, 'Gluten, Süt')
) AS v(id, allergens)
WHERE p.id = v.id;

COMMIT;
