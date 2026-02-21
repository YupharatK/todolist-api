const sequelize = require('../config/database');
const User = require('./User');
const Category = require('./Category');
const Task = require('./Task');
const Tag = require('./Tag');
const TaskTags = require('./TaskTags');
const TaskTaggedUsers = require('./TaskTaggedUsers');

// ── Associations ──────────────────────────────────────────────────────────────

// User owns Tasks and Categories and Tags
User.hasMany(Task, { foreignKey: 'userId', onDelete: 'CASCADE' });
Task.belongsTo(User, { foreignKey: 'userId', as: 'owner' });

User.hasMany(Category, { foreignKey: 'userId', onDelete: 'CASCADE' });
Category.belongsTo(User, { foreignKey: 'userId' });

User.hasMany(Tag, { foreignKey: 'userId', onDelete: 'CASCADE' });
Tag.belongsTo(User, { foreignKey: 'userId' });

// Category has many Tasks
Category.hasMany(Task, { foreignKey: 'categoryId', onDelete: 'SET NULL' });
Task.belongsTo(Category, { foreignKey: 'categoryId' });

// Task ↔ Tag (many-to-many)
Task.belongsToMany(Tag, { through: TaskTags, foreignKey: 'taskId', as: 'tags' });
Tag.belongsToMany(Task, { through: TaskTags, foreignKey: 'tagId', as: 'tasks' });

// Task ↔ User tagged (many-to-many)
Task.belongsToMany(User, { through: TaskTaggedUsers, foreignKey: 'taskId', as: 'taggedUsers' });
User.belongsToMany(Task, { through: TaskTaggedUsers, foreignKey: 'userId', as: 'taggedTasks' });

module.exports = {
  sequelize,
  User,
  Category,
  Task,
  Tag,
  TaskTags,
  TaskTaggedUsers,
};
