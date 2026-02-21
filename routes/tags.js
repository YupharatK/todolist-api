// ════════════════════════════════════════════════════════════════
// TAG ROUTES - จัดการแท็ก
// ════════════════════════════════════════════════════════════════

const express = require('express');
const router = express.Router();
const { Tag } = require('../models'); // ดึง Tag model
const auth = require('../middleware/auth'); // middleware ตรวจสอบ token

// ─── GET /api/tags ───────────────────────────────────────────
// ดึงแท็กทั้งหมดของผู้ใช้ที่ login อยู่ เรียงตามชื่อ A-Z
router.get('/', auth, async (req, res) => {
  try {
    const tags = await Tag.findAll({
      where: { userId: req.user.id }, // กรองเฉพาะแท็กของผู้ใช้คนนี้
      order: [['name', 'ASC']], // เรียงตามชื่อ A-Z
    });
    return res.json(tags);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Server error.' });
  }
});

// ─── POST /api/tags ──────────────────────────────────────────
// สร้างแท็กใหม่
router.post('/', auth, async (req, res) => {
  try {
    const { name } = req.body;

    // ตรวจสอบว่ามีชื่อแท็กหรือไม่
    if (!name) {
      return res.status(400).json({ message: 'name is required.' });
    }

    // สร้างแท็กใหม่และผูกกับผู้ใช้ที่ login อยู่
    const tag = await Tag.create({ name, userId: req.user.id });
    return res.status(201).json(tag);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Server error.' });
  }
});

// ─── PUT /api/tags/:id ───────────────────────────────────────
// แก้ไขแท็ก (เฉพาะเจ้าของเท่านั้น)
router.put('/:id', auth, async (req, res) => {
  try {
    const { name } = req.body;
    // ค้นหาแท็กจาก id ที่ส่งมา
    const tag = await Tag.findByPk(req.params.id);

    // ถ้าไม่เจอ
    if (!tag) return res.status(404).json({ message: 'Tag not found.' });
    // ถ้าไม่ใช่เจ้าของ ห้ามแก้ไข
    if (tag.userId !== req.user.id) return res.status(403).json({ message: 'Forbidden.' });

    // อัปเดตชื่อแท็ก (ถ้าไม่ส่งค่ามา ให้ใช้ค่าเดิม)
    await tag.update({
      name: name !== undefined ? name : tag.name,
    });

    return res.json(tag);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Server error.' });
  }
});

// ─── DELETE /api/tags/:id ────────────────────────────────────
// ลบแท็ก (เฉพาะเจ้าของเท่านั้น)
router.delete('/:id', auth, async (req, res) => {
  try {
    const tag = await Tag.findByPk(req.params.id);

    // ถ้าไม่เจอ
    if (!tag) return res.status(404).json({ message: 'Tag not found.' });
    // ถ้าไม่ใช่เจ้าของ ห้ามลบ
    if (tag.userId !== req.user.id) return res.status(403).json({ message: 'Forbidden.' });

    await tag.destroy(); // ลบออกจากฐานข้อมูล
    return res.json({ message: 'Tag deleted.' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Server error.' });
  }
});

module.exports = router;
