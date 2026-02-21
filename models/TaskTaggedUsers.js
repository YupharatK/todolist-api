const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const TaskTaggedUsers = sequelize.define('TaskTaggedUsers', {
  taskId: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  userId: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
}, {
  timestamps: false,
});

module.exports = TaskTaggedUsers;
