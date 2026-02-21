// ════════════════════════════════════════════════════════════════
// CATEGORY ROUTES - จัดการหมวดหมู่งาน
// ════════════════════════════════════════════════════════════════

const express = require('express');
const router = express.Router();
const { Category } = require('../models'); // ดึง Category model
const auth = require('../middleware/auth'); // middleware ตรวจสอบ token

// ─── GET /api/categories ─────────────────────────────────────
// ดึงหมวดหมู่ทั้งหมดของผู้ใช้ที่ login อยู่ เรียงตามชื่อ A-Z
router.get('/', auth, async (req, res) => {
  try {
    const categories = await Category.findAll({
      where: { userId: req.user.id }, // กรองเฉพาะของผู้ใช้คนนี้
      order: [['name', 'ASC']], // เรียงตามชื่อ A-Z
    });
    return res.json(categories);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Server error.' });
  }
});

// ─── POST /api/categories ────────────────────────────────────
// สร้างหมวดหมู่ใหม่
router.post('/', auth, async (req, res) => {
  try {
    const { name, color } = req.body;

    // ตรวจสอบว่ามีชื่อหมวดหมู่หรือไม่
    if (!name) {
      return res.status(400).json({ message: 'name is required.' });
    }

    const category = await Category.create({
      name,
      color: color || '#6366f1', // ถ้าไม่ระบุสี ใช้สีม่วงเป็นค่าเริ่มต้น
      userId: req.user.id, // ผูกกับผู้ใช้ที่ login อยู่
    });

    return res.status(201).json(category);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Server error.' });
  }
});

// ─── PUT /api/categories/:id ─────────────────────────────────
// แก้ไขหมวดหมู่ (เฉพาะเจ้าของเท่านั้น)
router.put('/:id', auth, async (req, res) => {
  try {
    const { name, color } = req.body;
    // ค้นหาหมวดหมู่จาก id ที่ส่งมา
    const category = await Category.findByPk(req.params.id);

    // ถ้าไม่พบหมวดหมู่
    if (!category) return res.status(404).json({ message: 'Category not found.' });
    // ถ้าไม่ใช่เจ้าของ ห้ามแก้ไข
    if (category.userId !== req.user.id) return res.status(403).json({ message: 'Forbidden.' });

    // อัปเดตข้อมูล (ถ้าไม่ส่งค่ามา ให้ใช้ค่าเดิม)
    await category.update({
      name: name !== undefined ? name : category.name,
      color: color !== undefined ? color : category.color,
    });

    return res.json(category);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Server error.' });
  }
});

// ─── DELETE /api/categories/:id ──────────────────────────────
// ลบหมวดหมู่ (เฉพาะเจ้าของเท่านั้น)
router.delete('/:id', auth, async (req, res) => {
  try {
    const category = await Category.findByPk(req.params.id);

    // ถ้าไม่พบหมวดหมู่
    if (!category) return res.status(404).json({ message: 'Category not found.' });
    // ถ้าไม่ใช่เจ้าของ ห้ามลบ
    if (category.userId !== req.user.id) return res.status(403).json({ message: 'Forbidden.' });

    await category.destroy(); // ลบออกจากฐานข้อมูล
    return res.json({ message: 'Category deleted.' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Server error.' });
  }
});

module.exports = router;
