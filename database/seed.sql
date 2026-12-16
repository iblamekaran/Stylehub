-- ============================================================================
-- StyleHub — Static Seed Data (Locations, Categories, Fabrics, Fits,
-- 16 Products, Product Images, Variants with Stock, Newsletter Subscribers)
-- Note: Users (with bcrypt hashes), Wishlists, Cart, Orders, Transactions,
-- and Verified Reviews are seeded by database/seed.js.
-- ============================================================================

USE stylehub;

-- 1. LOCATIONS (Indian Pincodes -> City, State)
INSERT INTO locations (pincode, city, state, estimated_days, is_serviceable, cod_available) VALUES
  ('140401', 'Rajpura', 'Punjab', 2, TRUE, TRUE),
  ('160017', 'Chandigarh', 'Chandigarh', 2, TRUE, TRUE),
  ('141001', 'Ludhiana', 'Punjab', 3, TRUE, TRUE),
  ('110001', 'New Delhi', 'Delhi', 2, TRUE, TRUE),
  ('122001', 'Gurugram', 'Haryana', 2, TRUE, TRUE),
  ('400001', 'Mumbai', 'Maharashtra', 3, TRUE, TRUE),
  ('411001', 'Pune', 'Maharashtra', 3, TRUE, TRUE),
  ('560038', 'Bengaluru', 'Karnataka', 3, TRUE, TRUE),
  ('500081', 'Hyderabad', 'Telangana', 3, TRUE, TRUE),
  ('600001', 'Chennai', 'Tamil Nadu', 4, TRUE, TRUE),
  ('700001', 'Kolkata', 'West Bengal', 4, TRUE, TRUE),
  ('302001', 'Jaipur', 'Rajasthan', 3, TRUE, TRUE),
  ('380009', 'Ahmedabad', 'Gujarat', 3, TRUE, TRUE),
  ('226001', 'Lucknow', 'Uttar Pradesh', 4, TRUE, TRUE),
  ('682001', 'Kochi', 'Kerala', 5, TRUE, FALSE)
ON DUPLICATE KEY UPDATE
  city = VALUES(city),
  state = VALUES(state),
  estimated_days = VALUES(estimated_days);

-- 2. CATEGORIES
INSERT INTO categories (name, slug, description, image_url, display_order) VALUES
  ('Jackets & Outerwear', 'jackets-outerwear', 'Heavyweight twill, waxed cotton, corduroy & cropped bombers built for multi-season wear.', '/images/p1-1.jpg', 1),
  ('Shirts & Tops', 'shirts-tops', 'Crisp cotton poplin wrap shirts, boxy overshirts and organic jersey tees.', '/images/p2-1.jpg', 2),
  ('Trousers & Bottoms', 'trousers-bottoms', 'Tailored straight-leg gabardine trousers and relaxed pleated silhouettes.', '/images/p3-1.jpg', 3),
  ('Ethnic & Kurtas', 'ethnic-kurtas', 'Breathable European flax linen kurtas tailored for warm Indian days.', '/images/p4-1.jpg', 4),
  ('Dresses & Layers', 'dresses-layers', 'Fluid EcoVero midi dresses and fine Merino knit layers.', '/images/p6-1.jpg', 5)
ON DUPLICATE KEY UPDATE
  description = VALUES(description),
  image_url = VALUES(image_url),
  display_order = VALUES(display_order);

-- 3. PRODUCT_FABRIC
INSERT INTO product_fabric (fabric_name, composition, care_instructions) VALUES
  ('Cotton Twill', '100% Combed Cotton Twill (310 GSM)', 'Cold gentle wash, hang dry in shade'),
  ('Dry-Waxed Cotton', 'Dry-waxed Scottish cotton shell with check lining', 'Sponge clean with cold water; reproof annually'),
  ('Vegan Micro-Suede', 'Brushed vegan micro-suede with breathable viscose lining', 'Soft brush clean or dry clean only'),
  ('Matte Ripstop Nylon', 'Recycled matte ripstop shell with light poly-fill', 'Machine wash cold gentle cycle, tumble dry low'),
  ('8-Wale Corduroy', '100% Cotton 8-wale corduroy (380 GSM)', 'Wash inside out cold, air dry flat'),
  ('Rigid Selvedge Denim', '13.5 oz 100% Cotton unwashed rigid denim', 'Spot clean or soak cold separately'),
  ('Compact Cotton Poplin', '100% Compact organic cotton poplin', 'Machine wash cold, warm iron'),
  ('Cotton Gabardine', '98% Cotton, 2% Elastane dense gabardine', 'Machine wash cold, line dry'),
  ('Flax Linen Blend', '55% European Flax Linen, 45% Organic Cotton', 'Hand wash or cold gentle cycle'),
  ('EcoVero Viscose Rayon', '100% EcoVero fluid viscose rayon', 'Gentle cold wash, steam while damp'),
  ('Organic Heavy Jersey', '100% Organic combed cotton jersey (260 GSM)', 'Machine wash cold with similar colors'),
  ('Merino Wool Blend', '70% Extra-fine Merino wool, 30% recycled nylon', 'Cold hand wash flat dry; do not wring')
ON DUPLICATE KEY UPDATE
  composition = VALUES(composition),
  care_instructions = VALUES(care_instructions);

-- 4. FIT_STYLE
INSERT INTO fit_style (fit_name, description) VALUES
  ('Relaxed Fit', 'Easy drape with room across chest and shoulders for effortless layering.'),
  ('Tailored Regular Fit', 'Clean structured silhouette that follows natural proportions.'),
  ('Cropped Bomber Fit', 'Slightly cropped hem hitting near the hip with ribbed trim.'),
  ('Boxy Heritage Fit', 'Square workwear cut with dropped shoulders and vintage proportion.'),
  ('Straight Leg Fit', 'Mid-rise tailored waist dropping straight from thigh to ankle.'),
  ('A-Line Silhouette', 'Fitted bodice flaring gently into a fluid midi skirt.')
ON DUPLICATE KEY UPDATE
  description = VALUES(description);

-- 5. PRODUCTS (16 Products across 5 Categories, 3 Genders, varied discounts)
INSERT INTO products (
  sku, slug, name, subtitle, description,
  category_id, fabric_id, fit_id, gender,
  price, discount_percent, badge,
  is_new_arrival, is_trending, is_bestseller, is_active
) VALUES
  (
    'SH-P01', 'ochre-field-jacket', 'Ochre Field Jacket', 'Cotton twill · Unisex',
    'Cut from brushed mid-weight cotton twill with four bellows utility pockets and matte horn buttons. Built as a year-round outer layer.',
    (SELECT category_id FROM categories WHERE slug = 'jackets-outerwear'),
    (SELECT fabric_id FROM product_fabric WHERE fabric_name = 'Cotton Twill'),
    (SELECT fit_id FROM fit_style WHERE fit_name = 'Relaxed Fit'),
    'Unisex', 2499.00, 10, 'Bestseller', FALSE, TRUE, TRUE, TRUE
  ),
  (
    'SH-P02', 'olive-waxed-harrington-jacket', 'Olive Waxed Harrington Jacket', 'Waxed cotton · Tailored',
    'Water-repellent dry-waxed cotton Harrington featuring a classic two-button throat-latch collar, antique brass zip, and ribbed trim.',
    (SELECT category_id FROM categories WHERE slug = 'jackets-outerwear'),
    (SELECT fabric_id FROM product_fabric WHERE fabric_name = 'Dry-Waxed Cotton'),
    (SELECT fit_id FROM fit_style WHERE fit_name = 'Tailored Regular Fit'),
    'Men', 3499.00, 0, 'New Arrival', TRUE, TRUE, FALSE, TRUE
  ),
  (
    'SH-P03', 'espresso-suede-bomber-jacket', 'Espresso Suede Bomber Jacket', 'Brushed suede · Cropped',
    'Minimal cropped blouson jacket crafted in velvety matte espresso micro-suede with fine-knit ribbed collar, cuffs, and brushed silver zipper.',
    (SELECT category_id FROM categories WHERE slug = 'jackets-outerwear'),
    (SELECT fabric_id FROM product_fabric WHERE fabric_name = 'Vegan Micro-Suede'),
    (SELECT fit_id FROM fit_style WHERE fit_name = 'Cropped Bomber Fit'),
    'Men', 4299.00, 15, 'Trending', TRUE, TRUE, TRUE, TRUE
  ),
  (
    'SH-P04', 'stone-quilted-liner-jacket', 'Stone Quilted Liner Jacket', 'Ripstop nylon · Relaxed',
    'Featherweight onion-quilted utility jacket in warm stone with tonal matte snaps, deep patch pockets, and bound edges for easy layering.',
    (SELECT category_id FROM categories WHERE slug = 'jackets-outerwear'),
    (SELECT fabric_id FROM product_fabric WHERE fabric_name = 'Matte Ripstop Nylon'),
    (SELECT fit_id FROM fit_style WHERE fit_name = 'Relaxed Fit'),
    'Unisex', 3199.00, 10, 'New Arrival', TRUE, FALSE, FALSE, TRUE
  ),
  (
    'SH-P05', 'cocoa-corduroy-trucker-jacket', 'Cocoa Corduroy Trucker Jacket', '8-wale corduroy · Boxy',
    'Heavyweight 8-wale cotton corduroy trucker jacket with twin buttoned chest flap pockets, welt hand-warmer pockets, and boxy shoulders.',
    (SELECT category_id FROM categories WHERE slug = 'jackets-outerwear'),
    (SELECT fabric_id FROM product_fabric WHERE fabric_name = '8-Wale Corduroy'),
    (SELECT fit_id FROM fit_style WHERE fit_name = 'Boxy Heritage Fit'),
    'Men', 2999.00, 0, 'New Arrival', TRUE, TRUE, FALSE, TRUE
  ),
  (
    'SH-P06', 'ink-denim-jacket', 'Ink Denim Jacket', 'Rigid denim · Boxy',
    'Unwashed deep-indigo selvedge-inspired trucker cut with contrast stitching, metallic shank buttons, and clean boxy proportions.',
    (SELECT category_id FROM categories WHERE slug = 'jackets-outerwear'),
    (SELECT fabric_id FROM product_fabric WHERE fabric_name = 'Rigid Selvedge Denim'),
    (SELECT fit_id FROM fit_style WHERE fit_name = 'Boxy Heritage Fit'),
    'Unisex', 2899.00, 10, 'Bestseller', FALSE, FALSE, TRUE, TRUE
  ),
  (
    'SH-P07', 'maroon-wrap-shirt', 'Maroon Wrap Shirt', 'Poplin · Regular fit',
    'Crisp cotton poplin wrap-front shirt with adjustable waist tie and clean French cuffs designed for effortless transitions.',
    (SELECT category_id FROM categories WHERE slug = 'shirts-tops'),
    (SELECT fabric_id FROM product_fabric WHERE fabric_name = 'Compact Cotton Poplin'),
    (SELECT fit_id FROM fit_style WHERE fit_name = 'Tailored Regular Fit'),
    'Women', 1299.00, 0, NULL, FALSE, TRUE, FALSE, TRUE
  ),
  (
    'SH-P08', 'charcoal-straight-trouser', 'Charcoal Straight Trouser', 'Straight leg · Gabardine',
    'Everyday straight-leg trousers cut from densely woven cotton gabardine with clean front pleats and side seam pockets.',
    (SELECT category_id FROM categories WHERE slug = 'trousers-bottoms'),
    (SELECT fabric_id FROM product_fabric WHERE fabric_name = 'Cotton Gabardine'),
    (SELECT fit_id FROM fit_style WHERE fit_name = 'Straight Leg Fit'),
    'Men', 1799.00, 15, 'Bestseller', FALSE, FALSE, TRUE, TRUE
  ),
  (
    'SH-P09', 'sand-linen-kurta', 'Sand Linen Kurta', 'Linen blend · Relaxed',
    'Airy sand-toned kurta spun from flax linen and organic cotton with a neat band collar and side vents for humid days.',
    (SELECT category_id FROM categories WHERE slug = 'ethnic-kurtas'),
    (SELECT fabric_id FROM product_fabric WHERE fabric_name = 'Flax Linen Blend'),
    (SELECT fit_id FROM fit_style WHERE fit_name = 'Relaxed Fit'),
    'Unisex', 1599.00, 10, NULL, FALSE, TRUE, FALSE, TRUE
  ),
  (
    'SH-P10', 'clay-midi-dress', 'Clay A-Line Midi Dress', 'EcoVero rayon · A-line',
    'Fluid A-line midi dress in earthy clay dyed viscose-rayon with subtle waist darting and deep side-seam pockets.',
    (SELECT category_id FROM categories WHERE slug = 'dresses-layers'),
    (SELECT fabric_id FROM product_fabric WHERE fabric_name = 'EcoVero Viscose Rayon'),
    (SELECT fit_id FROM fit_style WHERE fit_name = 'A-Line Silhouette'),
    'Women', 2199.00, 20, 'Bestseller', FALSE, TRUE, TRUE, TRUE
  ),
  (
    'SH-P11', 'ivory-twill-overshirt', 'Ivory Heavyweight Overshirt', 'Cotton twill · Boxy',
    'Structured ivory twill overshirt engineered as a shirt-jacket hybrid with corozo buttons and reinforced felled seams.',
    (SELECT category_id FROM categories WHERE slug = 'shirts-tops'),
    (SELECT fabric_id FROM product_fabric WHERE fabric_name = 'Cotton Twill'),
    (SELECT fit_id FROM fit_style WHERE fit_name = 'Boxy Heritage Fit'),
    'Men', 1999.00, 10, 'New Arrival', TRUE, FALSE, FALSE, TRUE
  ),
  (
    'SH-P12', 'sage-boxy-tee', 'Sage Boxy Crewneck Tee', 'Heavy jersey · Relaxed',
    'Garment-dyed 260 GSM organic cotton tee with a thick ribbed collar and relaxed dropped shoulder.',
    (SELECT category_id FROM categories WHERE slug = 'shirts-tops'),
    (SELECT fabric_id FROM product_fabric WHERE fabric_name = 'Organic Heavy Jersey'),
    (SELECT fit_id FROM fit_style WHERE fit_name = 'Relaxed Fit'),
    'Unisex', 899.00, 0, 'Trending', FALSE, TRUE, TRUE, TRUE
  ),
  (
    'SH-P13', 'oatmeal-merino-crewneck', 'Oatmeal Merino Crewneck', 'Merino blend · Tailored',
    'Fine-gauge oatmeal knit sweater with breathable warmth, saddle shoulders and ribbed cuffs.',
    (SELECT category_id FROM categories WHERE slug = 'dresses-layers'),
    (SELECT fabric_id FROM product_fabric WHERE fabric_name = 'Merino Wool Blend'),
    (SELECT fit_id FROM fit_style WHERE fit_name = 'Tailored Regular Fit'),
    'Women', 2799.00, 15, 'New Arrival', TRUE, FALSE, FALSE, TRUE
  ),
  (
    'SH-P14', 'slate-pleated-trouser', 'Slate Pleated Wide Trouser', 'Gabardine · Relaxed',
    'High-waisted double-pleated wide-leg trouser in slate cotton gabardine with clean drape and hidden hook closure.',
    (SELECT category_id FROM categories WHERE slug = 'trousers-bottoms'),
    (SELECT fabric_id FROM product_fabric WHERE fabric_name = 'Cotton Gabardine'),
    (SELECT fit_id FROM fit_style WHERE fit_name = 'Relaxed Fit'),
    'Women', 2099.00, 10, 'Trending', TRUE, TRUE, FALSE, TRUE
  ),
  (
    'SH-P15', 'indigo-festive-kurta', 'Indigo Band-Collar Kurta', 'Linen blend · Tailored',
    'Tailored indigo flax-linen kurta with mother-of-pearl placket buttons and clean straight hem.',
    (SELECT category_id FROM categories WHERE slug = 'ethnic-kurtas'),
    (SELECT fabric_id FROM product_fabric WHERE fabric_name = 'Flax Linen Blend'),
    (SELECT fit_id FROM fit_style WHERE fit_name = 'Tailored Regular Fit'),
    'Men', 1899.00, 20, 'Bestseller', FALSE, FALSE, TRUE, TRUE
  ),
  (
    'SH-P16', 'terracotta-shirt-dress', 'Terracotta Poplin Shirt Dress', 'Poplin · A-line',
    'Crisp belted cotton poplin shirt dress in warm terracotta featuring utility chest pockets and flared midi skirt.',
    (SELECT category_id FROM categories WHERE slug = 'dresses-layers'),
    (SELECT fabric_id FROM product_fabric WHERE fabric_name = 'Compact Cotton Poplin'),
    (SELECT fit_id FROM fit_style WHERE fit_name = 'A-Line Silhouette'),
    'Women', 2399.00, 25, 'New Arrival', TRUE, TRUE, FALSE, TRUE
  )
ON DUPLICATE KEY UPDATE
  price = VALUES(price),
  discount_percent = VALUES(discount_percent);

-- 6. PRODUCT_IMAGES (Multiple local images per product)
INSERT INTO product_images (product_id, image_url, alt_text, is_primary, sort_order) VALUES
  ((SELECT product_id FROM products WHERE sku='SH-P01'), '/images/p1-1.jpg', 'Ochre Field Jacket front view', TRUE, 1),
  ((SELECT product_id FROM products WHERE sku='SH-P01'), '/images/p1-2.jpg', 'Ochre Field Jacket side detail', FALSE, 2),
  ((SELECT product_id FROM products WHERE sku='SH-P01'), '/images/p1-3.jpg', 'Ochre Field Jacket pocket detail', FALSE, 3),
  ((SELECT product_id FROM products WHERE sku='SH-P01'), '/images/p1-4.jpg', 'Ochre Field Jacket studio look', FALSE, 4),
  ((SELECT product_id FROM products WHERE sku='SH-P02'), '/images/p7-1.jpg', 'Olive Waxed Harrington Jacket front', TRUE, 1),
  ((SELECT product_id FROM products WHERE sku='SH-P02'), '/images/p7-2.jpg', 'Olive Waxed Harrington Jacket collar detail', FALSE, 2),
  ((SELECT product_id FROM products WHERE sku='SH-P03'), '/images/p8-1.jpg', 'Espresso Suede Bomber Jacket front', TRUE, 1),
  ((SELECT product_id FROM products WHERE sku='SH-P03'), '/images/p8-2.jpg', 'Espresso Suede Bomber Jacket close-up', FALSE, 2),
  ((SELECT product_id FROM products WHERE sku='SH-P04'), '/images/p9-1.jpg', 'Stone Quilted Liner Jacket front', TRUE, 1),
  ((SELECT product_id FROM products WHERE sku='SH-P04'), '/images/p9-2.jpg', 'Stone Quilted Liner Jacket detail', FALSE, 2),
  ((SELECT product_id FROM products WHERE sku='SH-P05'), '/images/p10-1.jpg', 'Cocoa Corduroy Trucker Jacket front', TRUE, 1),
  ((SELECT product_id FROM products WHERE sku='SH-P05'), '/images/p10-2.jpg', 'Cocoa Corduroy Trucker Jacket texture', FALSE, 2),
  ((SELECT product_id FROM products WHERE sku='SH-P06'), '/images/p5-1.jpg', 'Ink Denim Jacket front', TRUE, 1),
  ((SELECT product_id FROM products WHERE sku='SH-P06'), '/images/p5-2.jpg', 'Ink Denim Jacket side', FALSE, 2),
  ((SELECT product_id FROM products WHERE sku='SH-P06'), '/images/p5-3.jpg', 'Ink Denim Jacket hardware', FALSE, 3),
  ((SELECT product_id FROM products WHERE sku='SH-P07'), '/images/p2-1.jpg', 'Maroon Wrap Shirt front', TRUE, 1),
  ((SELECT product_id FROM products WHERE sku='SH-P07'), '/images/p2-2.jpg', 'Maroon Wrap Shirt waist tie', FALSE, 2),
  ((SELECT product_id FROM products WHERE sku='SH-P07'), '/images/p2-3.jpg', 'Maroon Wrap Shirt cuff', FALSE, 3),
  ((SELECT product_id FROM products WHERE sku='SH-P08'), '/images/p3-1.jpg', 'Charcoal Straight Trouser front', TRUE, 1),
  ((SELECT product_id FROM products WHERE sku='SH-P08'), '/images/p3-2.jpg', 'Charcoal Straight Trouser drape', FALSE, 2),
  ((SELECT product_id FROM products WHERE sku='SH-P08'), '/images/p3-3.jpg', 'Charcoal Straight Trouser pleat', FALSE, 3),
  ((SELECT product_id FROM products WHERE sku='SH-P09'), '/images/p4-1.jpg', 'Sand Linen Kurta front', TRUE, 1),
  ((SELECT product_id FROM products WHERE sku='SH-P09'), '/images/p4-2.jpg', 'Sand Linen Kurta collar', FALSE, 2),
  ((SELECT product_id FROM products WHERE sku='SH-P09'), '/images/p4-3.jpg', 'Sand Linen Kurta linen weave', FALSE, 3),
  ((SELECT product_id FROM products WHERE sku='SH-P10'), '/images/p6-1.jpg', 'Clay A-Line Midi Dress front', TRUE, 1),
  ((SELECT product_id FROM products WHERE sku='SH-P10'), '/images/p6-2.jpg', 'Clay A-Line Midi Dress movement', FALSE, 2),
  ((SELECT product_id FROM products WHERE sku='SH-P10'), '/images/p6-3.jpg', 'Clay A-Line Midi Dress back', FALSE, 3),
  ((SELECT product_id FROM products WHERE sku='SH-P11'), '/images/p11-1.png', 'Ivory Heavyweight Overshirt front', TRUE, 1),
  ((SELECT product_id FROM products WHERE sku='SH-P11'), '/images/p11-2.png', 'Ivory Heavyweight Overshirt detail', FALSE, 2),
  ((SELECT product_id FROM products WHERE sku='SH-P12'), '/images/p12-1.png', 'Sage Boxy Crewneck Tee front', TRUE, 1),
  ((SELECT product_id FROM products WHERE sku='SH-P12'), '/images/p12-2.png', 'Sage Boxy Crewneck Tee texture', FALSE, 2),
  ((SELECT product_id FROM products WHERE sku='SH-P13'), '/images/p13-1.png', 'Oatmeal Merino Crewneck front', TRUE, 1),
  ((SELECT product_id FROM products WHERE sku='SH-P13'), '/images/p13-2.png', 'Oatmeal Merino Crewneck knit', FALSE, 2),
  ((SELECT product_id FROM products WHERE sku='SH-P14'), '/images/p14-1.png', 'Slate Pleated Wide Trouser front', TRUE, 1),
  ((SELECT product_id FROM products WHERE sku='SH-P14'), '/images/p14-2.png', 'Slate Pleated Wide Trouser pleat', FALSE, 2),
  ((SELECT product_id FROM products WHERE sku='SH-P15'), '/images/p15-1.png', 'Indigo Band-Collar Kurta front', TRUE, 1),
  ((SELECT product_id FROM products WHERE sku='SH-P15'), '/images/p15-2.png', 'Indigo Band-Collar Kurta detail', FALSE, 2),
  ((SELECT product_id FROM products WHERE sku='SH-P16'), '/images/p16-1.png', 'Terracotta Poplin Shirt Dress front', TRUE, 1),
  ((SELECT product_id FROM products WHERE sku='SH-P16'), '/images/p16-2.png', 'Terracotta Poplin Shirt Dress belt', FALSE, 2)
ON DUPLICATE KEY UPDATE
  sort_order = VALUES(sort_order);

-- 7. PRODUCT_VARIANTS (Size + Color + Stock_Qty)
-- Includes varied stock levels (including low-stock 1..3 and out-of-stock 0 for testing)
INSERT INTO product_variants (product_id, variant_sku, size, color, color_hex, swatch_image_url, stock_qty) VALUES
  -- SH-P01 Ochre Field Jacket
  ((SELECT product_id FROM products WHERE sku='SH-P01'), 'SH-P01-S-OCHRE',  'S',  'OCHRE',  '#b68443', '/images/p1-1.jpg', 8),
  ((SELECT product_id FROM products WHERE sku='SH-P01'), 'SH-P01-M-OCHRE',  'M',  'OCHRE',  '#b68443', '/images/p1-1.jpg', 12),
  ((SELECT product_id FROM products WHERE sku='SH-P01'), 'SH-P01-L-OCHRE',  'L',  'OCHRE',  '#b68443', '/images/p1-1.jpg', 6),
  ((SELECT product_id FROM products WHERE sku='SH-P01'), 'SH-P01-XL-OCHRE', 'XL', 'OCHRE',  '#b68443', '/images/p1-1.jpg', 3),
  ((SELECT product_id FROM products WHERE sku='SH-P01'), 'SH-P01-M-OLIVE',  'M',  'OLIVE',  '#566147', '/images/p7-1.jpg', 5),
  ((SELECT product_id FROM products WHERE sku='SH-P01'), 'SH-P01-L-SMOKE',  'L',  'SMOKE',  '#4b4f56', '/images/p5-1.jpg', 0),

  -- SH-P02 Olive Waxed Harrington Jacket
  ((SELECT product_id FROM products WHERE sku='SH-P02'), 'SH-P02-S-OLIVE',    'S',  'OLIVE',    '#566147', '/images/p7-1.jpg', 4),
  ((SELECT product_id FROM products WHERE sku='SH-P02'), 'SH-P02-M-OLIVE',    'M',  'OLIVE',    '#566147', '/images/p7-1.jpg', 10),
  ((SELECT product_id FROM products WHERE sku='SH-P02'), 'SH-P02-L-OLIVE',    'L',  'OLIVE',    '#566147', '/images/p7-1.jpg', 7),
  ((SELECT product_id FROM products WHERE sku='SH-P02'), 'SH-P02-M-ESPRESSO', 'M',  'ESPRESSO', '#3c2b23', '/images/p8-1.jpg', 2),

  -- SH-P03 Espresso Suede Bomber Jacket
  ((SELECT product_id FROM products WHERE sku='SH-P03'), 'SH-P03-S-ESPRESSO',  'S',  'ESPRESSO', '#3c2b23', '/images/p8-1.jpg', 5),
  ((SELECT product_id FROM products WHERE sku='SH-P03'), 'SH-P03-M-ESPRESSO',  'M',  'ESPRESSO', '#3c2b23', '/images/p8-1.jpg', 9),
  ((SELECT product_id FROM products WHERE sku='SH-P03'), 'SH-P03-L-ESPRESSO',  'L',  'ESPRESSO', '#3c2b23', '/images/p8-1.jpg', 1),
  ((SELECT product_id FROM products WHERE sku='SH-P03'), 'SH-P03-XL-COCOA',    'XL', 'COCOA',    '#6b4832', '/images/p10-1.jpg', 6),

  -- SH-P04 Stone Quilted Liner Jacket
  ((SELECT product_id FROM products WHERE sku='SH-P04'), 'SH-P04-S-STONE',  'S',  'STONE', '#d2cabd', '/images/p9-1.jpg', 7),
  ((SELECT product_id FROM products WHERE sku='SH-P04'), 'SH-P04-M-STONE',  'M',  'STONE', '#d2cabd', '/images/p9-1.jpg', 11),
  ((SELECT product_id FROM products WHERE sku='SH-P04'), 'SH-P04-L-STONE',  'L',  'STONE', '#d2cabd', '/images/p9-1.jpg', 4),
  ((SELECT product_id FROM products WHERE sku='SH-P04'), 'SH-P04-M-OLIVE',  'M',  'OLIVE', '#566147', '/images/p7-1.jpg', 3),

  -- SH-P05 Cocoa Corduroy Trucker Jacket
  ((SELECT product_id FROM products WHERE sku='SH-P05'), 'SH-P05-S-COCOA',    'S',  'COCOA',    '#6b4832', '/images/p10-1.jpg', 6),
  ((SELECT product_id FROM products WHERE sku='SH-P05'), 'SH-P05-M-COCOA',    'M',  'COCOA',    '#6b4832', '/images/p10-1.jpg', 14),
  ((SELECT product_id FROM products WHERE sku='SH-P05'), 'SH-P05-L-COCOA',    'L',  'COCOA',    '#6b4832', '/images/p10-1.jpg', 5),
  ((SELECT product_id FROM products WHERE sku='SH-P05'), 'SH-P05-XL-COCOA',   'XL', 'COCOA',    '#6b4832', '/images/p10-1.jpg', 2),

  -- SH-P06 Ink Denim Jacket
  ((SELECT product_id FROM products WHERE sku='SH-P06'), 'SH-P06-S-INDIGO',  'S',  'INDIGO', '#26344b', '/images/p5-1.jpg', 8),
  ((SELECT product_id FROM products WHERE sku='SH-P06'), 'SH-P06-M-INDIGO',  'M',  'INDIGO', '#26344b', '/images/p5-1.jpg', 10),
  ((SELECT product_id FROM products WHERE sku='SH-P06'), 'SH-P06-L-INDIGO',  'L',  'INDIGO', '#26344b', '/images/p5-1.jpg', 7),
  ((SELECT product_id FROM products WHERE sku='SH-P06'), 'SH-P06-XL-INDIGO', 'XL', 'INDIGO', '#26344b', '/images/p5-1.jpg', 4),

  -- SH-P07 Maroon Wrap Shirt
  ((SELECT product_id FROM products WHERE sku='SH-P07'), 'SH-P07-XS-MAROON', 'XS', 'MAROON', '#6a262f', '/images/p2-1.jpg', 6),
  ((SELECT product_id FROM products WHERE sku='SH-P07'), 'SH-P07-S-MAROON',  'S',  'MAROON', '#6a262f', '/images/p2-1.jpg', 15),
  ((SELECT product_id FROM products WHERE sku='SH-P07'), 'SH-P07-M-MAROON',  'M',  'MAROON', '#6a262f', '/images/p2-1.jpg', 12),
  ((SELECT product_id FROM products WHERE sku='SH-P07'), 'SH-P07-L-SAND',    'L',  'SAND',   '#d9cbb8', '/images/p4-1.jpg', 3),

  -- SH-P08 Charcoal Straight Trouser
  ((SELECT product_id FROM products WHERE sku='SH-P08'), 'SH-P08-S-CHARCOAL',  'S',  'CHARCOAL', '#36383b', '/images/p3-1.jpg', 9),
  ((SELECT product_id FROM products WHERE sku='SH-P08'), 'SH-P08-M-CHARCOAL',  'M',  'CHARCOAL', '#36383b', '/images/p3-1.jpg', 14),
  ((SELECT product_id FROM products WHERE sku='SH-P08'), 'SH-P08-L-CHARCOAL',  'L',  'CHARCOAL', '#36383b', '/images/p3-1.jpg', 8),
  ((SELECT product_id FROM products WHERE sku='SH-P08'), 'SH-P08-XL-CHARCOAL', 'XL', 'CHARCOAL', '#36383b', '/images/p3-1.jpg', 5),

  -- SH-P09 Sand Linen Kurta
  ((SELECT product_id FROM products WHERE sku='SH-P09'), 'SH-P09-S-SAND',   'S',  'SAND',   '#d9cbb8', '/images/p4-1.jpg', 10),
  ((SELECT product_id FROM products WHERE sku='SH-P09'), 'SH-P09-M-SAND',   'M',  'SAND',   '#d9cbb8', '/images/p4-1.jpg', 16),
  ((SELECT product_id FROM products WHERE sku='SH-P09'), 'SH-P09-L-SAND',   'L',  'SAND',   '#d9cbb8', '/images/p4-1.jpg', 11),
  ((SELECT product_id FROM products WHERE sku='SH-P09'), 'SH-P09-M-MAROON', 'M',  'MAROON', '#6a262f', '/images/p2-1.jpg', 4),

  -- SH-P10 Clay A-Line Midi Dress
  ((SELECT product_id FROM products WHERE sku='SH-P10'), 'SH-P10-XS-CLAY', 'XS', 'CLAY', '#b4654a', '/images/p6-1.jpg', 5),
  ((SELECT product_id FROM products WHERE sku='SH-P10'), 'SH-P10-S-CLAY',  'S',  'CLAY', '#b4654a', '/images/p6-1.jpg', 11),
  ((SELECT product_id FROM products WHERE sku='SH-P10'), 'SH-P10-M-CLAY',  'M',  'CLAY', '#b4654a', '/images/p6-1.jpg', 9),
  ((SELECT product_id FROM products WHERE sku='SH-P10'), 'SH-P10-L-CLAY',  'L',  'CLAY', '#b4654a', '/images/p6-1.jpg', 2),

  -- SH-P11 Ivory Heavyweight Overshirt
  ((SELECT product_id FROM products WHERE sku='SH-P11'), 'SH-P11-S-IVORY',  'S',  'IVORY', '#ede8dd', '/images/p11-1.png', 7),
  ((SELECT product_id FROM products WHERE sku='SH-P11'), 'SH-P11-M-IVORY',  'M',  'IVORY', '#ede8dd', '/images/p11-1.png', 12),
  ((SELECT product_id FROM products WHERE sku='SH-P11'), 'SH-P11-L-IVORY',  'L',  'IVORY', '#ede8dd', '/images/p11-1.png', 9),

  -- SH-P12 Sage Boxy Crewneck Tee
  ((SELECT product_id FROM products WHERE sku='SH-P12'), 'SH-P12-S-SAGE',  'S',  'SAGE', '#7d8c75', '/images/p12-1.png', 18),
  ((SELECT product_id FROM products WHERE sku='SH-P12'), 'SH-P12-M-SAGE',  'M',  'SAGE', '#7d8c75', '/images/p12-1.png', 24),
  ((SELECT product_id FROM products WHERE sku='SH-P12'), 'SH-P12-L-SAGE',  'L',  'SAGE', '#7d8c75', '/images/p12-1.png', 15),
  ((SELECT product_id FROM products WHERE sku='SH-P12'), 'SH-P12-XL-SAGE', 'XL', 'SAGE', '#7d8c75', '/images/p12-1.png', 3),

  -- SH-P13 Oatmeal Merino Crewneck
  ((SELECT product_id FROM products WHERE sku='SH-P13'), 'SH-P13-XS-OATMEAL', 'XS', 'OATMEAL', '#d8cfbe', '/images/p13-1.png', 4),
  ((SELECT product_id FROM products WHERE sku='SH-P13'), 'SH-P13-S-OATMEAL',  'S',  'OATMEAL', '#d8cfbe', '/images/p13-1.png', 9),
  ((SELECT product_id FROM products WHERE sku='SH-P13'), 'SH-P13-M-OATMEAL',  'M',  'OATMEAL', '#d8cfbe', '/images/p13-1.png', 7),

  -- SH-P14 Slate Pleated Wide Trouser
  ((SELECT product_id FROM products WHERE sku='SH-P14'), 'SH-P14-S-SLATE', 'S', 'SLATE', '#515a66', '/images/p14-1.png', 8),
  ((SELECT product_id FROM products WHERE sku='SH-P14'), 'SH-P14-M-SLATE', 'M', 'SLATE', '#515a66', '/images/p14-1.png', 11),
  ((SELECT product_id FROM products WHERE sku='SH-P14'), 'SH-P14-L-SLATE', 'L', 'SLATE', '#515a66', '/images/p14-1.png', 6),

  -- SH-P15 Indigo Band-Collar Kurta
  ((SELECT product_id FROM products WHERE sku='SH-P15'), 'SH-P15-M-INDIGO',  'M',  'INDIGO', '#26344b', '/images/p15-1.png', 10),
  ((SELECT product_id FROM products WHERE sku='SH-P15'), 'SH-P15-L-INDIGO',  'L',  'INDIGO', '#26344b', '/images/p15-1.png', 8),
  ((SELECT product_id FROM products WHERE sku='SH-P15'), 'SH-P15-XL-INDIGO', 'XL', 'INDIGO', '#26344b', '/images/p15-1.png', 2),

  -- SH-P16 Terracotta Poplin Shirt Dress
  ((SELECT product_id FROM products WHERE sku='SH-P16'), 'SH-P16-XS-TERRACOTTA', 'XS', 'TERRACOTTA', '#b85c42', '/images/p16-1.png', 5),
  ((SELECT product_id FROM products WHERE sku='SH-P16'), 'SH-P16-S-TERRACOTTA',  'S',  'TERRACOTTA', '#b85c42', '/images/p16-1.png', 9),
  ((SELECT product_id FROM products WHERE sku='SH-P16'), 'SH-P16-M-TERRACOTTA',  'M',  'TERRACOTTA', '#b85c42', '/images/p16-1.png', 7)
ON DUPLICATE KEY UPDATE
  stock_qty = VALUES(stock_qty);

-- 8. NEWSLETTER SUBSCRIBERS
INSERT INTO newsletter_subscribers (email, is_active) VALUES
  ('arjun@stylehub.demo', TRUE),
  ('ananya@stylehub.demo', TRUE),
  ('meera@stylehub.demo', TRUE)
ON DUPLICATE KEY UPDATE
  is_active = VALUES(is_active);
