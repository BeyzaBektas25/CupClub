BEGIN;

-- Kampanyaların şubeye bağlanabilmesi için.
ALTER TABLE "Campaigns"
ADD COLUMN IF NOT EXISTS branch_id integer NULL;

-- Mevcut kampanyaları yeniden oluşturmadan isimlerini güncelle.
UPDATE "Campaigns"
SET title = 'Hoş Geldin İndirimi',
    description = '200 TL ve üzeri siparişlerde WELCOME20 koduyla %20 indirim'
WHERE id = 1;

UPDATE "Campaigns"
SET title = 'Çay Saati',
    description = '150 TL ve üzeri siparişlerde 30 TL indirim'
WHERE id = 2;

-- Hafta sonu bonusu: 250 TL ve üzeri siparişe +10 puan.
WITH new_campaign AS (
    INSERT INTO "Campaigns"
    ("title", "description", "campaign_type", "priority",
     "can_combine", "min_cart_amount", "start_date", "end_date",
     "is_active", "branch_id")
    SELECT
     'Hafta Sonu Keyfi',
     'Cumartesi ve pazar günleri 250 TL ve üzeri siparişlerde 10 ekstra sadakat puanı',
     'LOYALTY_BONUS', 15, false, 250,
     NOW() - INTERVAL '1 day', NOW() + INTERVAL '365 days',
     true, NULL
    WHERE NOT EXISTS (
        SELECT 1 FROM "Campaigns" WHERE title = 'Hafta Sonu Keyfi'
    )
    RETURNING id
)
INSERT INTO "CampaignRules" ("campaign_id", "rule_type", "rule_value")
SELECT id, 'BONUS_POINTS', '10' FROM new_campaign;

-- Moda: 400 TL ve üzeri, kurabiyelerde %50 indirim.
WITH new_campaign AS (
    INSERT INTO "Campaigns"
    ("title", "description", "campaign_type", "priority",
     "can_combine", "min_cart_amount", "start_date", "end_date",
     "is_active", "branch_id")
    SELECT
     'Moda Keyfi',
     'CupClub Kadıköy Moda şubesinde 400 TL ve üzeri siparişlerde kurabiyelerde %50 indirim',
     'PERCENTAGE', 30, false, 400,
     NOW() - INTERVAL '1 day', NOW() + INTERVAL '365 days',
     true, 1
    WHERE NOT EXISTS (
        SELECT 1 FROM "Campaigns" WHERE title = 'Moda Keyfi'
    )
    RETURNING id
)
INSERT INTO "CampaignRules" ("campaign_id", "rule_type", "rule_value")
SELECT id, 'DISCOUNT_PERCENT', '50' FROM new_campaign
UNION ALL
SELECT id, 'CATEGORY_IDS', '18' FROM new_campaign;

-- Beşiktaş: küçük boy seçili içeceklerde %30 indirim.
WITH new_campaign AS (
    INSERT INTO "Campaigns"
    ("title", "description", "campaign_type", "priority",
     "can_combine", "min_cart_amount", "start_date", "end_date",
     "is_active", "branch_id")
    SELECT
     'Beşiktaş''ta Mola',
     'CupClub Beşiktaş Çarşı şubesinde 300 TL ve üzeri siparişlerde seçili küçük boy içeceklerde %30 indirim',
     'PERCENTAGE', 30, false, 300,
     NOW() - INTERVAL '1 day', NOW() + INTERVAL '365 days',
     true, 2
    WHERE NOT EXISTS (
        SELECT 1 FROM "Campaigns" WHERE title = 'Beşiktaş''ta Mola'
    )
    RETURNING id
)
INSERT INTO "CampaignRules" ("campaign_id", "rule_type", "rule_value")
SELECT id, 'DISCOUNT_PERCENT', '30' FROM new_campaign
UNION ALL
SELECT id, 'OPTION_IDS', '36,39,42,45,48,51,54,57,60,63,66,69,72,75'
FROM new_campaign;

-- Ataşehir: hafta içi 09.00-11.00, atıştırmalıklarda %40 indirim.
WITH new_campaign AS (
    INSERT INTO "Campaigns"
    ("title", "description", "campaign_type", "priority",
     "can_combine", "min_cart_amount", "start_date", "end_date",
     "is_active", "branch_id")
    SELECT
     'Finansın Kahve Molası',
     'CupClub Ataşehir Finans şubesinde hafta içi 09.00-11.00 saatlerinde 350 TL ve üzeri siparişlerde atıştırmalıklarda %40 indirim',
     'PERCENTAGE', 30, false, 350,
     NOW() - INTERVAL '1 day', NOW() + INTERVAL '365 days',
     true, 3
    WHERE NOT EXISTS (
        SELECT 1 FROM "Campaigns"
        WHERE title = 'Finansın Kahve Molası'
    )
    RETURNING id
)
INSERT INTO "CampaignRules" ("campaign_id", "rule_type", "rule_value")
SELECT id, 'DISCOUNT_PERCENT', '40' FROM new_campaign
UNION ALL
SELECT id, 'CATEGORY_IDS', '19' FROM new_campaign
UNION ALL
SELECT id, 'WEEKDAYS', '1,2,3,4,5' FROM new_campaign
UNION ALL
SELECT id, 'TIME_RANGE', '09:00-11:00' FROM new_campaign;

COMMIT;
