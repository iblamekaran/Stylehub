/**
 * StyleHub Database Seeder (Node.js + mysql2 + bcrypt)
 * - Hashes passwords securely with bcrypt for 5 customers + 1 admin
 * - Seeds wishlists, cart items, realistic orders across all 5 statuses,
 *   order_items (with MRP/discount/unit_price snapshots), transactions,
 *   and verified reviews (only for DELIVERED orders containing the product).
 */

import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, "..");
const backendNodeModules = resolve(rootDir, "backend", "package.json");
const require = createRequire(
  // Allow resolving dependencies from backend/node_modules or root/node_modules
  backendNodeModules
);

const mysql = require("mysql2/promise");
const bcrypt = require("bcrypt");
const dotenv = require("dotenv");

dotenv.config({ path: resolve(rootDir, "backend", ".env") });
dotenv.config({ path: resolve(rootDir, ".env") });

const DB_CONFIG = {
  host: process.env.DB_HOST || "127.0.0.1",
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "stylehub",
  multipleStatements: true,
};

const DEMO_USERS = [
  {
    username: "admin_stylehub",
    full_name: "StyleHub Studio Admin",
    email: "admin@stylehub.demo",
    password: "Admin@StyleHub2026",
    phone: "9876500001",
    role: "admin",
    address_line: "42 Indiranagar 100ft Rd, Studio HQ",
    pincode: "560038",
  },
  {
    username: "Arjun_Style",
    full_name: "Arjun Verma",
    email: "arjun@stylehub.demo",
    password: "StyleHub@2026",
    phone: "9876543210",
    role: "customer",
    address_line: "Hostel B, Chitkara University",
    pincode: "140401",
  },
  {
    username: "Ananya_Rao",
    full_name: "Ananya Rao",
    email: "ananya@stylehub.demo",
    password: "Customer@2026",
    phone: "9811122233",
    role: "customer",
    address_line: "18 Sector 17 Plaza Lane",
    pincode: "160017",
  },
  {
    username: "Kabir_Mehta",
    full_name: "Kabir Mehta",
    email: "kabir@stylehub.demo",
    password: "Customer@2026",
    phone: "9822233344",
    role: "customer",
    address_line: "304 Bandra West Link Road",
    pincode: "400001",
  },
  {
    username: "Meera_Nair",
    full_name: "Meera Nair",
    email: "meera@stylehub.demo",
    password: "Customer@2026",
    phone: "9833344455",
    role: "customer",
    address_line: "12 Koramangala 4th Block",
    pincode: "560038",
  },
  {
    username: "Rohan_Gill",
    full_name: "Rohan Gill",
    email: "rohan@stylehub.demo",
    password: "Customer@2026",
    phone: "9844455566",
    role: "customer",
    address_line: "77 Sarabha Nagar Main Market",
    pincode: "141001",
  },
];

function discountedPrice(mrp, discountPercent) {
  return Number((Number(mrp) * (1 - Number(discountPercent) / 100)).toFixed(2));
}

async function seed() {
  const conn = await mysql.createConnection(DB_CONFIG);
  try {
    console.log(`Connected to MySQL (${DB_CONFIG.host}:${DB_CONFIG.port}/${DB_CONFIG.database})`);

    const [versionRows] = await conn.query("SELECT VERSION() AS version");
    console.log("MySQL Version:", versionRows[0].version);

    // Run seed.sql if products table is empty
    const [prodCountRows] = await conn.query("SELECT COUNT(*) AS cnt FROM products");
    if (prodCountRows[0].cnt === 0) {
      console.log("Products table empty — executing database/seed.sql...");
      const seedSql = readFileSync(resolve(__dirname, "seed.sql"), "utf8");
      await conn.query(seedSql);
    }

    await conn.beginTransaction();

    // 1. Seed 5 customers + 1 admin with bcrypt password hashes
    const userMap = new Map();
    for (const u of DEMO_USERS) {
      const [locRows] = await conn.execute(
        "SELECT location_id FROM locations WHERE pincode = ?",
        [u.pincode]
      );
      const locationId = locRows[0]?.location_id || null;
      const passwordHash = await bcrypt.hash(u.password, 10);

      await conn.execute(
        `INSERT INTO users (username, full_name, email, password_hash, phone, role, address_line, location_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           full_name = VALUES(full_name),
           password_hash = VALUES(password_hash),
           phone = VALUES(phone),
           role = VALUES(role),
           address_line = VALUES(address_line),
           location_id = VALUES(location_id)`,
        [u.username, u.full_name, u.email, passwordHash, u.phone, u.role, u.address_line, locationId]
      );

      const [userRows] = await conn.execute(
        "SELECT user_id, username, full_name, phone, address_line, location_id FROM users WHERE username = ?",
        [u.username]
      );
      userMap.set(u.username, userRows[0]);

      // Ensure every user has a wishlist
      await conn.execute(
        "INSERT IGNORE INTO wishlists (user_id) VALUES (?)",
        [userRows[0].user_id]
      );
    }

    // Helper lookups
    const getVariant = async (variantSku) => {
      const [rows] = await conn.execute(
        `SELECT pv.variant_id, pv.product_id, pv.size, pv.color,
                p.name, p.price, p.discount_percent
         FROM product_variants pv
         JOIN products p ON p.product_id = pv.product_id
         WHERE pv.variant_sku = ?`,
        [variantSku]
      );
      if (!rows[0]) throw new Error(`Missing variant SKU: ${variantSku}`);
      return rows[0];
    };

    const getProductId = async (sku) => {
      const [rows] = await conn.execute("SELECT product_id FROM products WHERE sku = ?", [sku]);
      if (!rows[0]) throw new Error(`Missing product SKU: ${sku}`);
      return rows[0].product_id;
    };

    // 2. Seed Wishlist Items
    const wishlistPairs = [
      ["Arjun_Style", "SH-P02"],
      ["Arjun_Style", "SH-P05"],
      ["Ananya_Rao", "SH-P10"],
      ["Ananya_Rao", "SH-P16"],
      ["Meera_Nair", "SH-P13"],
    ];
    for (const [username, sku] of wishlistPairs) {
      const uid = userMap.get(username).user_id;
      const pid = await getProductId(sku);
      const [wlRows] = await conn.execute("SELECT wishlist_id FROM wishlists WHERE user_id = ?", [uid]);
      await conn.execute(
        "INSERT IGNORE INTO wishlist_items (wishlist_id, product_id) VALUES (?, ?)",
        [wlRows[0].wishlist_id, pid]
      );
    }

    // 3. Seed Cart Items for Arjun_Style & Ananya_Rao
    const cartSeed = [
      ["Arjun_Style", "SH-P04-M-STONE", 1],
      ["Ananya_Rao", "SH-P14-M-SLATE", 1],
    ];
    for (const [username, variantSku, qty] of cartSeed) {
      const uid = userMap.get(username).user_id;
      const v = await getVariant(variantSku);
      await conn.execute(
        `INSERT INTO cart_items (user_id, variant_id, quantity)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE quantity = VALUES(quantity)`,
        [uid, v.variant_id, qty]
      );
    }

    // 4. Seed Realistic Orders across all statuses + consistent Transactions
    const existingOrders = await conn.query("SELECT COUNT(*) AS cnt FROM orders");
    if (existingOrders[0][0].cnt === 0) {
      const sampleOrders = [
        {
          order_number: "SH-104281",
          username: "Arjun_Style",
          order_status: "DELIVERED",
          placed_at: "2026-12-06 11:20:00",
          payment_method: "UPI",
          payment_reference: "TXN-SH-104281-UPI",
          payment_meta: "GPay · arjun.verma@okicici",
          payment_status: "SUCCESS",
          delivery_note: "Leave at hostel reception",
          items: [
            { variantSku: "SH-P01-M-OCHRE", qty: 1 },
            { variantSku: "SH-P09-M-SAND", qty: 1 },
          ],
        },
        {
          order_number: "SH-104282",
          username: "Ananya_Rao",
          order_status: "DELIVERED",
          placed_at: "2026-12-08 15:45:00",
          payment_method: "COD",
          payment_reference: "TXN-SH-104282-COD",
          payment_meta: "Cash collected on delivery",
          payment_status: "SUCCESS",
          delivery_note: "Call before arrival",
          items: [
            { variantSku: "SH-P07-S-MAROON", qty: 1 },
            { variantSku: "SH-P10-S-CLAY", qty: 1 },
          ],
        },
        {
          order_number: "SH-104283",
          username: "Kabir_Mehta",
          order_status: "DELIVERED",
          placed_at: "2026-12-10 18:10:00",
          payment_method: "CARD",
          payment_reference: "TXN-SH-104283-CARD",
          payment_meta: "Visa ending 4242",
          payment_status: "SUCCESS",
          delivery_note: "Security gate pass ready",
          items: [
            { variantSku: "SH-P03-M-ESPRESSO", qty: 1 },
            { variantSku: "SH-P12-M-SAGE", qty: 1 },
          ],
        },
        {
          order_number: "SH-104284",
          username: "Meera_Nair",
          order_status: "SHIPPED",
          placed_at: "2026-12-12 10:05:00",
          payment_method: "NETBANKING",
          payment_reference: "TXN-SH-104284-NB",
          payment_meta: "HDFC Bank",
          payment_status: "SUCCESS",
          delivery_note: "Afternoon delivery preferred",
          items: [{ variantSku: "SH-P16-S-TERRACOTTA", qty: 1 }],
        },
        {
          order_number: "SH-104285",
          username: "Rohan_Gill",
          order_status: "CONFIRMED",
          placed_at: "2026-12-13 14:30:00",
          payment_method: "UPI",
          payment_reference: "TXN-SH-104285-UPI",
          payment_meta: "PhonePe · rohan@ybl",
          payment_status: "SUCCESS",
          delivery_note: "",
          items: [{ variantSku: "SH-P02-M-OLIVE", qty: 1 }],
        },
        {
          order_number: "SH-104286",
          username: "Arjun_Style",
          order_status: "PENDING",
          placed_at: "2026-12-15 09:40:00",
          payment_method: "COD",
          payment_reference: "TXN-SH-104286-COD",
          payment_meta: "Pay at doorstep",
          payment_status: "PENDING",
          delivery_note: "Evening slot",
          items: [{ variantSku: "SH-P12-M-SAGE", qty: 2 }],
        },
        {
          order_number: "SH-104287",
          username: "Kabir_Mehta",
          order_status: "CANCELLED",
          placed_at: "2026-12-15 16:25:00",
          payment_method: "UPI",
          payment_reference: "TXN-SH-104287-UPI",
          payment_meta: "Refunded to GPay",
          payment_status: "REFUNDED",
          delivery_note: "Cancelled due to size change",
          items: [{ variantSku: "SH-P08-L-CHARCOAL", qty: 1 }],
        },
      ];

      for (const ord of sampleOrders) {
        const u = userMap.get(ord.username);
        let subtotalMrp = 0;
        let finalItemsTotal = 0;
        const resolved = [];

        for (const item of ord.items) {
          const v = await getVariant(item.variantSku);
          const unitMrp = Number(v.price);
          const unitPrice = discountedPrice(unitMrp, v.discount_percent);
          const lineTotal = Number((unitPrice * item.qty).toFixed(2));
          subtotalMrp += unitMrp * item.qty;
          finalItemsTotal += lineTotal;
          resolved.push({ ...v, qty: item.qty, unitMrp, unitPrice, lineTotal });
        }

        const discountAmount = Number((subtotalMrp - finalItemsTotal).toFixed(2));
        const shippingFee = finalItemsTotal >= 2500 ? 0 : 99;
        const totalAmount = Number((finalItemsTotal + shippingFee).toFixed(2));

        const [orderRes] = await conn.execute(
          `INSERT INTO orders (
            order_number, user_id, recipient_name, recipient_phone,
            shipping_address, location_id, delivery_note,
            subtotal, discount_amount, shipping_fee, total_amount, order_status, placed_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            ord.order_number,
            u.user_id,
            u.full_name,
            u.phone,
            u.address_line,
            u.location_id,
            ord.delivery_note,
            Number(subtotalMrp.toFixed(2)),
            discountAmount,
            shippingFee,
            totalAmount,
            ord.order_status,
            ord.placed_at,
          ]
        );
        const orderId = orderRes.insertId;

        for (const r of resolved) {
          await conn.execute(
            `INSERT INTO order_items (
              order_id, variant_id, product_id, product_name, size, color,
              quantity, unit_mrp, discount_percent, unit_price, line_total
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              orderId,
              r.variant_id,
              r.product_id,
              r.name,
              r.size,
              r.color,
              r.qty,
              r.unitMrp,
              r.discount_percent,
              r.unitPrice,
              r.lineTotal,
            ]
          );
        }

        await conn.execute(
          `INSERT INTO transactions (
            order_id, user_id, payment_method, payment_reference, payment_meta, amount, payment_status
          ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            orderId,
            u.user_id,
            ord.payment_method,
            ord.payment_reference,
            ord.payment_meta,
            totalAmount,
            ord.payment_status,
          ]
        );
      }
    }

    // 5. Seed Verified Reviews (ONLY from DELIVERED orders containing those products!)
    const verifiedReviews = [
      {
        username: "Arjun_Style",
        orderNumber: "SH-104281",
        sku: "SH-P01",
        rating: 5,
        title: "Structured everyday staple",
        comment: "Brushed 310 GSM twill holds its boxy drape cleanly even after two washes.",
      },
      {
        username: "Arjun_Style",
        orderNumber: "SH-104281",
        sku: "SH-P09",
        rating: 4,
        title: "Great breathable linen blend",
        comment: "Light and airy for Rajpura afternoons; band collar sits neatly.",
      },
      {
        username: "Ananya_Rao",
        orderNumber: "SH-104282",
        sku: "SH-P07",
        rating: 5,
        title: "Rich maroon & crisp poplin",
        comment: "Adjustable wrap tie flatters cleanly without gaping.",
      },
      {
        username: "Ananya_Rao",
        orderNumber: "SH-104282",
        sku: "SH-P10",
        rating: 5,
        title: "Lovely fluid drape",
        comment: "Side pockets are deep and the clay color matches studio photos accurately.",
      },
      {
        username: "Kabir_Mehta",
        orderNumber: "SH-104283",
        sku: "SH-P03",
        rating: 5,
        title: "Velvety suede finish",
        comment: "Cropped proportion hits right at the waist and pairs effortlessly with trousers.",
      },
    ];

    for (const rev of verifiedReviews) {
      const uid = userMap.get(rev.username).user_id;
      const pid = await getProductId(rev.sku);
      const [ordRows] = await conn.execute(
        `SELECT o.order_id
         FROM orders o
         JOIN order_items oi ON oi.order_id = o.order_id
         WHERE o.order_number = ? AND o.user_id = ? AND o.order_status = 'DELIVERED' AND oi.product_id = ?
         LIMIT 1`,
        [rev.orderNumber, uid, pid]
      );
      if (ordRows[0]) {
        await conn.execute(
          `INSERT IGNORE INTO reviews (user_id, product_id, order_id, rating, title, comment)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [uid, pid, ordRows[0].order_id, rev.rating, rev.title, rev.comment]
        );
      }
    }

    // Sync product avg_rating & review_count
    await conn.execute(`
      UPDATE products p
      LEFT JOIN (
        SELECT product_id, ROUND(AVG(rating), 2) AS avg_r, COUNT(*) AS cnt_r
        FROM reviews
        GROUP BY product_id
      ) r ON r.product_id = p.product_id
      SET p.avg_rating = COALESCE(r.avg_r, 0.00),
          p.review_count = COALESCE(r.cnt_r, 0)
    `);

    await conn.commit();
    console.log("Seed completed successfully: 6 users (5 customers + 1 admin), 16 products, variants, orders, transactions, and verified reviews.");
  } catch (err) {
    await conn.rollback();
    console.error("Seed failed:", err.message);
    process.exitCode = 1;
  } finally {
    await conn.end();
  }
}

seed();
