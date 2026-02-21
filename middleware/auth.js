// ════════════════════════════════════════════════════════════════
// AUTH MIDDLEWARE - ตรวจสอบ JWT Token
// ════════════════════════════════════════════════════════════════

const jwt = require('jsonwebtoken'); // ใช้ตรวจสอบและถอดรหัส JWT token
require('dotenv').config(); // โหลดค่าจากไฟล์ .env

// middleware ที่ใช้ป้องกัน route ที่ต้องการ login
const auth = (req, res, next) => {
  // ดึง Authorization header จาก request (รูปแบบ: "Bearer <token>")
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // ตัดเอาเฉพาะส่วน token ออกมา

  // ถ้าไม่มี token ให้ปฏิเสธการเข้าถึง
  if (!token) {
    return res.status(401).json({ message: 'Access denied. No token provided.' });
  }

  try {
    // ถอดรหัส token และตรวจสอบความถูกต้องด้วย JWT_SECRET
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded; // แนบข้อมูลผู้ใช้ { id, name, email } ไว้ใน request
    next(); // ผ่านไปยัง route handler ถัดไป
  } catch (err) {
    // ถ้า token ไม่ถูกต้องหรือหมดอายุ
    return res.status(401).json({ message: 'Invalid or expired token.' });
  }
};

module.exports = auth;
