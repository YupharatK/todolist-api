// ════════════════════════════════════════════════════════════════
// USER ROUTES - จัดการข้อมูลผู้ใช้
// ════════════════════════════════════════════════════════════════

const express = require('express');
const router = express.Router();
const { User } = require('../models'); // ดึง User model
const auth = require('../middleware/auth'); // middleware ตรวจสอบ token

// ─── GET /api/users ──────────────────────────────────────────
// ดึงรายชื่อผู้ใช้ทั้งหมดในระบบ (ใช้สำหรับ @ mention เมื่อ tag ผู้ใช้ในงาน)
router.get('/', auth, async (req, res) => {
  try {
    const users = await User.findAll({
      attributes: ['id', 'name', 'email', 'profileImageUrl'], // ดึงเฉพาะ field ที่จำเป็น (ไม่รวม password)
      order: [['name', 'ASC']], // เรียงตามชื่อ A-Z
    });
    return res.json(users);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Server error.' });
  }
});

module.exports = router;
