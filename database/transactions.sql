-- ============================================================================
-- StyleHub — Transaction Management Demos (START TRANSACTION, SAVEPOINT,
-- ROLLBACK TO SAVEPOINT, ROLLBACK, COMMIT)
-- NOTE: Executed strictly against scratch copy tables (scratch_variants,
-- scratch_ledger) so live store tables are never corrupted.
-- ============================================================================

USE stylehub;

DROP TABLE IF EXISTS scratch_ledger;
DROP TABLE IF EXISTS scratch_variants;

CREATE TABLE scratch_variants AS
SELECT variant_id, variant_sku, size, color, stock_qty
FROM product_variants
LIMIT 5;

CREATE TABLE scratch_ledger (
  entry_id   INT AUTO_INCREMENT PRIMARY KEY,
  note       VARCHAR(120) NOT NULL,
  amount     DECIMAL(10, 2) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- DEMO 1: Partial Rollback with SAVEPOINT + COMMIT
-- ============================================================================
SELECT '--- BEFORE SAVEPOINT DEMO ---' AS stage;
SELECT variant_sku, stock_qty FROM scratch_variants;

START TRANSACTION;

  -- Step A: Valid deduction on first item
  UPDATE scratch_variants
  SET stock_qty = stock_qty - 1
  WHERE variant_id = (SELECT min_id FROM (SELECT MIN(variant_id) AS min_id FROM scratch_variants) t)
    AND stock_qty >= 1;

  INSERT INTO scratch_ledger (note, amount)
  VALUES ('Step A: Reserved first jacket unit', 2249.10);

  SAVEPOINT sp_after_first_item;

  -- Step B: Mistaken deduction / unwanted promotional credit that we undo
  UPDATE scratch_variants
  SET stock_qty = 0;

  INSERT INTO scratch_ledger (note, amount)
  VALUES ('Step B: Mistaken bulk zeroing (will roll back)', 9999.00);

  -- Undo ONLY Step B back to sp_after_first_item
  ROLLBACK TO SAVEPOINT sp_after_first_item;

  INSERT INTO scratch_ledger (note, amount)
  VALUES ('Step C: Confirmed single-item order after SAVEPOINT rollback', 2249.10);

COMMIT;

SELECT '--- AFTER SAVEPOINT DEMO (Step A preserved, Step B rolled back) ---' AS stage;
SELECT variant_sku, stock_qty FROM scratch_variants;
SELECT entry_id, note, amount FROM scratch_ledger;

-- ============================================================================
-- DEMO 2: Full ROLLBACK on Failure (Atomicity)
-- ============================================================================
START TRANSACTION;
  INSERT INTO scratch_ledger (note, amount)
  VALUES ('Transient entry before full ROLLBACK', 500.00);
ROLLBACK;

SELECT '--- AFTER FULL ROLLBACK (Transient entry absent) ---' AS stage;
SELECT entry_id, note, amount FROM scratch_ledger;

-- Cleanup scratch tables
DROP TABLE IF EXISTS scratch_ledger;
DROP TABLE IF EXISTS scratch_variants;
