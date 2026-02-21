// ════════════════════════════════════════════════════════════════
// TASK ROUTES - จัดการงาน (Task Management)
// ════════════════════════════════════════════════════════════════

const express = require('express');
const router = express.Router();
const { Op } = require('sequelize'); 
const { Task, User, Category, Tag, TaskTags, TaskTaggedUsers } = require('../models'); // ดึง models 
const auth = require('../middleware/auth'); // middleware ตรวจสอบ token

// ═══ Helper ═════════════════════════════════════════════════════

// กำหนด relations ที่จะดึงมาพร้อมกับ Task (eager loading)
const taskIncludes = [
  { model: Category, attributes: ['id', 'name', 'color'] }, // หมวดหมู่ของงาน
  { model: Tag, as: 'tags', through: { attributes: [] }, attributes: ['id', 'name'] }, // แท็กที่ติดกับงาน
  { model: User, as: 'taggedUsers', through: { attributes: [] }, attributes: ['id', 'name', 'email'] }, // ผู้ใช้ที่ถูก tag
  { model: User, as: 'owner', attributes: ['id', 'name', 'email'] }, // เจ้าของงาน
];

// ตรวจสอบว่าผู้ใช้มีสิทธิ์เข้าถึงงาน
// เจ้าของและผู้ที่ถูก tag ในงานสามารถเข้าถึงได้
async function canAccess(task, userId) {
  if (task.userId === userId) return true; // เป็นเจ้าของงาน
  const tagged = task.taggedUsers || [];
  return tagged.some((u) => u.id === userId); // อยู่ในรายชื่อผู้ถูก tag
}

// ─── GET /api/tasks/dashboard ────────────────────────────────
// ดึงสถิติงานและงานที่ใกล้ครบกำหนดใน 7 วัน
// หมายเหตุ: ต้องอยู่ก่อน /:id เพื่อไม่ให้ express ตีความว่า "dashboard" คือ id
router.get('/dashboard', auth, async (req, res) => {
  try {
    const userId = req.user.id;

    // ดึงงานทั้งหมดของผู้ใช้ เพื่อนับสถิติ
    const allTasks = await Task.findAll({ where: { userId } });

    // สรุปจำนวนงานแต่ละสถานะ
    const stats = {
      total: allTasks.length,
      todo: allTasks.filter((t) => t.status === 'todo').length,
      in_progress: allTasks.filter((t) => t.status === 'in_progress').length,
      done: allTasks.filter((t) => t.status === 'done').length,
    };

    // กำหนดช่วงวันที่: วันนี้ ถึง 7 วันข้างหน้า
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const in7Days = new Date(today);
    in7Days.setDate(today.getDate() + 7);

    // ดึงงานที่ยังไม่เสร็จและใกล้ครบกำหนดใน 7 วัน
    const upcoming = await Task.findAll({
      where: {
        userId,
        status: { [Op.ne]: 'done' }, // ไม่รวมงานที่เสร็จแล้ว
        dueDate: { [Op.between]: [today, in7Days] }, // อยู่ในช่วง 7 วัน
      },
      include: taskIncludes,
      order: [['dueDate', 'ASC']], // เรียงจากใกล้ครบกำหนดก่อน
    });

    return res.json({ stats, upcoming });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Server error.' });
  }
});

// ─── GET /api/tasks/tagged-me ────────────────────────────────
// ดึงงานที่ผู้ใช้คนนี้ถูก tag อยู่ (ไม่ใช่เจ้าของ แต่ถูกระบุชื่อ)
router.get('/tagged-me', auth, async (req, res) => {
  try {
    const userId = req.user.id;

    // ค้นหางานที่มีผู้ใช้นี้อยู่ใน taggedUsers
    const tasks = await Task.findAll({
      include: [
        ...taskIncludes,
        {
          model: User,
          as: 'taggedUsers',
          through: { attributes: [] },
          attributes: ['id', 'name', 'email'],
          where: { id: userId }, // กรองเฉพาะงานที่มีผู้ใช้นี้ถูก tag
          required: true,
        },
      ],
      order: [['createdAt', 'DESC']],
    });

    // ดึงข้อมูลใหม่โดยไม่มี filter บน taggedUsers เพื่อให้ได้รายชื่อ tag ครบทุกคน
    const taskIds = tasks.map((t) => t.id);
    const fullTasks = await Task.findAll({
      where: { id: { [Op.in]: taskIds } },
      include: taskIncludes,
      order: [['createdAt', 'DESC']],
    });

    return res.json(fullTasks);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Server error.' });
  }
});

// ─── GET /api/tasks ──────────────────────────────────────────
// ดึงงานทั้งหมดของผู้ใช้ พร้อม filter ตาม query params
router.get('/', auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const { search, status, categoryId, priority } = req.query; // รับ filter จาก query string

    const where = { userId }; // กรองเฉพาะงานของผู้ใช้คนนี้

    // เพิ่มเงื่อนไข filter ถ้ามีการส่งมา
    if (status) where.status = status;
    if (priority) where.priority = priority;
    if (categoryId) where.categoryId = categoryId;
    if (search) {
      // ค้นหาจาก title หรือ description ที่มีคำค้นนั้น
      where[Op.or] = [
        { title: { [Op.like]: `%${search}%` } },
        { description: { [Op.like]: `%${search}%` } },
      ];
    }

    const tasks = await Task.findAll({
      where,
      include: taskIncludes,
      order: [['createdAt', 'DESC']], // เรียงจากใหม่ไปเก่า
    });

    return res.json(tasks);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Server error.' });
  }
});

// ─── GET /api/tasks/:id ──────────────────────────────────────
// ดึงงานชิ้นเดียวตาม id (เฉพาะเจ้าของหรือผู้ถูก tag เท่านั้น)
router.get('/:id', auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const task = await Task.findByPk(req.params.id, { include: taskIncludes });

    if (!task) return res.status(404).json({ message: 'Task not found.' });

    // ตรวจสอบสิทธิ์การเข้าถึง
    const access = await canAccess(task, userId);
    if (!access) return res.status(403).json({ message: 'Forbidden.' });

    return res.json(task);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Server error.' });
  }
});

// ─── POST /api/tasks ─────────────────────────────────────────
// สร้างงานใหม่
router.post('/', auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const { title, description, status, priority, dueDate, categoryId, tagIds, taggedUserIds } = req.body;

    // title และ status เป็น field บังคับ
    if (!title) {
      return res.status(400).json({ message: 'title is required.' });
    }

    if (!status || !['todo', 'in_progress', 'done'].includes(status)) {
      return res.status(400).json({ message: 'status is required and must be one of: todo, in_progress, done.' });
    }

    // สร้างงานในฐานข้อมูล
    const task = await Task.create({
      title,
      description,
      status,
      priority: priority || 'medium', // ถ้าไม่ระบุ priority ใช้ medium เป็นค่าเริ่มต้น
      dueDate: dueDate || null,
      categoryId: categoryId || null,
      userId, // ผูกงานกับผู้ใช้ที่สร้าง
    });

    // ผูกแท็กกับงาน (ถ้ามี)
    if (Array.isArray(tagIds) && tagIds.length > 0) {
      await task.setTags(tagIds);
    }

    // ผูกผู้ใช้ที่ถูก tag กับงาน (ถ้ามี)
    if (Array.isArray(taggedUserIds) && taggedUserIds.length > 0) {
      await task.setTaggedUsers(taggedUserIds);
    }

    // ดึงข้อมูลงานพร้อม relations กลับไป
    const full = await Task.findByPk(task.id, { include: taskIncludes });
    return res.status(201).json(full);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Server error.' });
  }
});

// ─── PUT /api/tasks/:id ──────────────────────────────────────
// แก้ไขงาน (เจ้าของและผู้ถูก tag สามารถแก้ได้ แต่เฉพาะเจ้าของที่เปลี่ยน tag ได้)
router.put('/:id', auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const task = await Task.findByPk(req.params.id, { include: taskIncludes });

    if (!task) return res.status(404).json({ message: 'Task not found.' });

    // ตรวจสอบสิทธิ์ก่อนแก้ไข
    const access = await canAccess(task, userId);
    if (!access) return res.status(403).json({ message: 'Forbidden.' });

    const { title, description, status, priority, dueDate, categoryId, tagIds, taggedUserIds } = req.body;

    // อัปเดตข้อมูลงาน (ถ้าไม่ส่งค่ามา ให้ใช้ค่าเดิม)
    await task.update({
      title: title !== undefined ? title : task.title,
      description: description !== undefined ? description : task.description,
      status: status !== undefined ? status : task.status,
      priority: priority !== undefined ? priority : task.priority,
      dueDate: dueDate !== undefined ? dueDate : task.dueDate,
      categoryId: categoryId !== undefined ? categoryId : task.categoryId,
    });

    // เฉพาะเจ้าของเท่านั้นที่เปลี่ยนแท็กและผู้ถูก tag ได้
    if (task.userId === userId) {
      if (Array.isArray(tagIds)) await task.setTags(tagIds);
      if (Array.isArray(taggedUserIds)) await task.setTaggedUsers(taggedUserIds);
    }

    // ดึงข้อมูลงานที่อัปเดตแล้วพร้อม relations กลับไป
    const updated = await Task.findByPk(task.id, { include: taskIncludes });
    return res.json(updated);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Server error.' });
  }
});

// ─── DELETE /api/tasks/:id ───────────────────────────────────
// ลบงาน (เฉพาะเจ้าของเท่านั้น ผู้ถูก tag ไม่สามารถลบได้)
router.delete('/:id', auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const task = await Task.findByPk(req.params.id);

    if (!task) return res.status(404).json({ message: 'Task not found.' });
    // ตรวจสอบว่าเป็นเจ้าของจริงๆ (ไม่ใช่แค่ผู้ถูก tag)
    if (task.userId !== userId) return res.status(403).json({ message: 'Only the owner can delete this task.' });

    await task.destroy(); // ลบออกจากฐานข้อมูล
    return res.json({ message: 'Task deleted.' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Server error.' });
  }
});

module.exports = router;
