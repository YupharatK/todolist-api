// 导入必要的库
const express = require('express'); // Express framework
const router = express.Router(); // สร้าง router สำหรับ API
const bcrypt = require('bcryptjs'); // ใช้ hash รหัสผ่าน
const jwt = require('jsonwebtoken'); // ใช้สร้าง token
const { User } = require('../models'); // ดึงข้อมูล User model
const upload = require('../middleware/upload'); // middleware สำหรับ upload รูปภาพ
require('dotenv').config(); // โหลดตัวแปร environment

// ════════════════════════════════════════════════════════════════
// POST /api/auth/register
// ฟังก์ชัน: สมัครสมาชิกใหม่ (พร้อมอัปโหลดรูปโปรไฟล์)
// ════════════════════════════════════════════════════════════════
router.post('/register', (req, res, next) => {
  // ขั้นที่ 1: อัปโหลดรูปภาพ (optional)
  upload.single('profileImage')(req, res, (err) => {
    // ตรวจสอบข้อผิดพลาดจากการอัปโหลด
    if (err) {
      return res.status(400).json({
        message: err.message || 'File upload failed.',
      });
    }
    // ไปยังขั้นตอนถัดไป
    next();
  });
}, async (req, res) => {
  try {
    // ขั้นที่ 2: ดึงข้อมูลที่ส่งมาจาก request
    const { name, email, password } = req.body;

    // ขั้นที่ 3: ตรวจสอบว่ามีข้อมูลครบถ้วนหรือไม่
    if (!name || !email || !password) {
      // ถ้าไม่ครบให้ลบไฟล์รูปภาพ (ถ้ามีการอัปโหลด)
      if (req.file) {
        const fs = require('fs');
        fs.unlinkSync(req.file.path);
      }
      return res.status(400).json({ message: 'name, email and password are required.' });
    }

    // ขั้นที่ 4: ตรวจสอบความยาวรหัสผ่าน (6-8 ตัวอักษร)
    if (password.length < 6 || password.length > 8) {
      // ถ้าไม่ตรงตามเงื่อนไขให้ลบไฟล์รูปภาพ
      if (req.file) {
        const fs = require('fs');
        fs.unlinkSync(req.file.path);
      }
      return res.status(400).json({ message: 'Password must be between 6-8 characters.' });
    }

    // ขั้นที่ 5: ตรวจสอบว่าอีเมลมีในระบบแล้วหรือไม่
    const existing = await User.findOne({ where: { email } });
    if (existing) {
      // ถ้ามีอืเมลเดิมแล้วให้ลบไฟล์รูปภาพ
      if (req.file) {
        const fs = require('fs');
        fs.unlinkSync(req.file.path);
      }
      return res.status(409).json({ message: 'Email already in use.' });
    }

    // ขั้นที่ 6: เข้ารหัสรหัสผ่านด้วย bcrypt (10 rounds)
    const hashed = await bcrypt.hash(password, 10);

    // ขั้นที่ 7: สร้าง path ของรูปภาพ (ถ้ามีการอัปโหลด)
    const profileImageUrl = req.file ? `/profiles/${req.file.filename}` : null;

    // ขั้นที่ 8: สร้างบัญชีผู้ใช้ใหม่ในฐานข้อมูล
    const user = await User.create({ name, email, password: hashed, profileImageUrl });

    // ขั้นที่ 9: ส่งข้อมูลผู้ใช้กลับ (ไม่ส่งรหัสผ่าน)
    return res.status(201).json({
      message: 'Registered successfully.',
      user: { id: user.id, name: user.name, email: user.email, profileImageUrl: user.profileImageUrl },
    });
  } catch (err) {
    // ถ้าเกิดข้อผิดพลาดให้ลบไฟล์รูปภาพ
    if (req.file) {
      const fs = require('fs');
      fs.unlinkSync(req.file.path);
    }
    console.error(err);
    return res.status(500).json({ message: 'Server error.' });
  }
});

// ════════════════════════════════════════════════════════════════
// POST /api/auth/login
// ฟังก์ชัน: เข้าสู่ระบบด้วย email และ password
// ════════════════════════════════════════════════════════════════
router.post('/login', async (req, res) => {
  try {
    // ขั้นที่ 1: ดึงข้อมูล email และ password จาก request
    const { email, password } = req.body;

    // ขั้นที่ 2: ตรวจสอบว่า email และ password มีค่าหรือไม่
    if (!email || !password) {
      return res.status(400).json({ message: 'email and password are required.' });
    }

    // ขั้นที่ 3: ตรวจสอบความยาวรหัสผ่าน (6-8 ตัวอักษร)
    if (password.length < 6 || password.length > 8) {
      return res.status(400).json({ message: 'Password must be between 6-8 characters.' });
    }

    // ขั้นที่ 4: ค้นหาผู้ใช้จากฐานข้อมูล
    const user = await User.findOne({ where: { email } });
    if (!user) {
      // ถ้าไม่พบผู้ใช้ให้ส่งข้อมูลการเข้าสู่ระบบไม่ถูกต้อง
      return res.status(401).json({ message: 'Invalid credentials.' });
    }

    // ขั้นที่ 5: ตรวจสอบรหัสผ่านด้วย bcrypt
    const match = await bcrypt.compare(password, user.password);
    if (!match) {
      // ถ้ารหัสผ่านไม่ตรงกันให้ส่งข้อมูลการเข้าสู่ระบบไม่ถูกต้อง
      return res.status(401).json({ message: 'Invalid credentials.' });
    }

    // ขั้นที่ 6: สร้าง JWT token (มีอายุ 7 วัน)
    const token = jwt.sign(
      { id: user.id, name: user.name, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    // ขั้นที่ 7: ส่ง token และข้อมูลผู้ใช้กลับ
    return res.json({
      message: 'Login successful.',
      token,
      user: { id: user.id, name: user.name, email: user.email },
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Server error.' });
  }
});

module.exports = router;
