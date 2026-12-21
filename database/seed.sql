-- Kala & Quill Seed Data (MySQL 8.0+ · INR Paise Pricing)
USE kala_and_quill;

INSERT INTO categories (id, slug, name, description, sort_order) VALUES
  ('cat_stationery', 'stationery', 'Stationery', 'Archival cotton journals, machined brass pens, and heirloom correspondence tools.', 1),
  ('cat_jewellery', 'jewellery', 'Jewellery', 'Anti-tarnish 18k gold-plated artificial jewellery and contemporary kundan heirlooms.', 2)
ON DUPLICATE KEY UPDATE name = VALUES(name), description = VALUES(description);

INSERT INTO promo_codes (code, discount_percent, min_subtotal_cents, active) VALUES
  ('KALA10', 10, 150000, 1),
  ('UTSAV15', 15, 400000, 1)
ON DUPLICATE KEY UPDATE discount_percent = VALUES(discount_percent);

INSERT INTO products (id, sku, slug, name, category_id, subtitle, description, materials, dimensions, price_cents, compare_at_cents, image_url, badge_text, active) VALUES
  ('prod_linen_journal', 'KQ-ST-001', 'archival-linen-journal', 'Archival Linen Journal', 'cat_stationery', 'Deckle-edge 120 gsm cotton paper', 'Hand-bound in tightly woven bookcloth with lay-flat Smyth-sewn signatures, a woven forest silk ribbon, and fountain-pen-friendly cotton pages that resist feathering and bleed-through.', 'European linen cloth, 120 gsm cotton rag paper, satin ribbon', '14.5 × 21 cm · 192 pages (A5)', 129900, NULL, '/src/assets/images/prod_linen_notebook_1797762563396.jpg', 'Bestseller', 1),
  ('prod_brass_pen', 'KQ-ST-002', 'brushed-brass-fountain-pen', 'Brushed Brass Fountain Pen', 'cat_stationery', 'Balanced solid brass with steel nib', 'Precision-turned from solid raw brass that develops a rich personal patina over time. Paired with a smooth fine two-tone steel nib and our faceted 30 ml obsidian pigment inkwell.', 'Solid brushed brass, stainless steel nib, flint glass bottle', '13.8 cm capped · 42 g', 249900, 299900, '/src/assets/images/prod_brass_pen_1797762562783.jpg', 'Gift Set', 1),
  ('prod_wax_seal_kit', 'KQ-ST-003', 'botanical-wax-seal-kit', 'Botanical Wax Seal Kit', 'cat_stationery', 'Turned walnut handle & olive wax', 'Bring quiet ceremony to letters, wedding suites, and gift wrapping. Includes an engraved botanical brass die, walnut-handled melting spoon, and two slow-burning sealing wax sticks.', 'American walnut, engraved solid brass, supple resin wax', '30 mm die · 18–24 seals per stick', 169900, NULL, '/src/assets/images/prod_wax_seal_set_1797762564901.jpg', NULL, 1),
  ('prod_pearl_earrings', 'KQ-JW-001', 'baroque-pearl-arc-earrings', 'Baroque Pearl Arc Earrings', 'cat_jewellery', 'Brushed 18k gold-plated drop silhouette', 'Lightweight sculptural arcs finished in matte anti-tarnish 18k gold plating over hypoallergenic brass, suspending individually matched organic faux-baroque pearls with gentle lustre.', '18k gold-plated brass, high-lustre pearl drops, nickel-free posts', '3.4 cm drop · 4.8 g per earring', 189900, NULL, '/src/assets/images/prod_pearl_earrings_1797762562516.jpg', 'New Arrival', 1),
  ('prod_gold_cuff', 'KQ-JW-002', 'hammered-gold-cuff-set', 'Hammered Cuff & Ring Trio', 'cat_jewellery', 'Open sculptural cuff with two bands', 'Hand-textured facets catch daylight softly from every angle. Designed as an effortless daily stack with a gently adjustable open cuff and two complementary slim band rings.', '18k gold vermeil finish over brass, anti-tarnish lacquer', '6.2 cm inner diameter · adjustable', 219900, 259900, '/src/assets/images/prod_gold_cuff_1797762563163.jpg', 'Limited Run', 1),
  ('prod_kundan_necklace', 'KQ-JW-003', 'antique-kundan-collar-set', 'Antique Kundan Collar Set', 'cat_jewellery', 'Seed-pearl choker with matching studs', 'Contemporary artificial kundan glass stones framed in matte antique gold finish and edged with delicate seed pearls. Includes an extendable clasp chain and coordinating floral stud earrings.', 'Antique gold-plated alloy, uncut-style glass kundan, seed pearls', 'Adjustable 34–46 cm collar', 349900, 429900, '/src/assets/images/prod_kundan_necklace_1797762563607.jpg', 'Signature', 1)
ON DUPLICATE KEY UPDATE name = VALUES(name), price_cents = VALUES(price_cents);

INSERT INTO product_variants (id, product_id, sku, label, swatch_hex, price_delta_cents, stock_qty, low_stock_threshold) VALUES
  ('var_linen_charcoal', 'prod_linen_journal', 'KQ-ST-001-CH', 'Charcoal Linen / Blank', '#2C3035', 0, 28, 6),
  ('var_linen_pine', 'prod_linen_journal', 'KQ-ST-001-PN', 'Forest Pine / Dot Grid', '#1B4332', 0, 14, 6),
  ('var_linen_stone', 'prod_linen_journal', 'KQ-ST-001-ST', 'Warm Slate / Ruled', '#6B7280', 10000, 4, 6),
  ('var_pen_fine', 'prod_brass_pen', 'KQ-ST-002-FN', 'Fine Nib (0.4 mm)', '#9A7B3E', 0, 19, 5),
  ('var_pen_med', 'prod_brass_pen', 'KQ-ST-002-MD', 'Medium Nib (0.6 mm)', '#7E632E', 0, 7, 5),
  ('var_wax_olive', 'prod_wax_seal_kit', 'KQ-ST-003-OL', 'Olive & Ivory Wax', '#526345', 0, 22, 5),
  ('var_wax_charcoal', 'prod_wax_seal_kit', 'KQ-ST-003-CH', 'Obsidian & Gold Wax', '#27272A', 15000, 3, 5),
  ('var_pearl_gold', 'prod_pearl_earrings', 'KQ-JW-001-GD', 'Brushed Gold / Ivory Pearl', '#C2A15D', 0, 16, 5),
  ('var_pearl_rose', 'prod_pearl_earrings', 'KQ-JW-001-RG', 'Soft Rose / Pearl', '#C6998C', 0, 9, 5),
  ('var_cuff_sm', 'prod_gold_cuff', 'KQ-JW-002-SM', 'Small–Medium', '#B89548', 0, 11, 4),
  ('var_cuff_ml', 'prod_gold_cuff', 'KQ-JW-002-ML', 'Medium–Large', '#B89548', 0, 2, 4),
  ('var_kundan_pearl', 'prod_kundan_necklace', 'KQ-JW-003-PR', 'Antique Gold / Ivory Pearl', '#9A7B3E', 0, 8, 3),
  ('var_kundan_emerald', 'prod_kundan_necklace', 'KQ-JW-003-EM', 'Antique Gold / Emerald Drop', '#1B4332', 30000, 0, 3)
ON DUPLICATE KEY UPDATE label = VALUES(label), stock_qty = VALUES(stock_qty);
