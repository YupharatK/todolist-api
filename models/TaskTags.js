const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const TaskTags = sequelize.define('TaskTags', {
  taskId: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  tagId: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
}, {
  timestamps: false,
});

module.exports = TaskTags;
