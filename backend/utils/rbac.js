const Role = require("../models/Role");
const User = require("../models/User");

// Những quyền trong danh sách mà người gọi KHÔNG có
// (dùng để chống leo thang đặc quyền – BR-02)
const missingPermissions = (codes, myPermissions) =>
  [...new Set(codes || [])].filter((c) => !myPermissions.has(c));

const roleIdsOf = (user) =>
  (user.roles || []).map((r) => String(r && r._id ? r._id : r));

// Người dùng có phải super-admin active cuối cùng không? (BR-04)
async function isLastSuperAdmin(user) {
  const superAdminRole = await Role.findOne({ code: "super-admin" });
  if (!superAdminRole) return false;

  const owns = roleIdsOf(user).includes(String(superAdminRole._id));
  if (!owns) return false;

  const others = await User.countDocuments({
    _id: { $ne: user._id },
    status: "active",
    roles: superAdminRole._id,
  });
  return others === 0;
}

// Người dùng có đang mang vai trò này không?
const hasRole = (user, roleId) =>
  roleIdsOf(user).includes(String(roleId));

module.exports = { missingPermissions, isLastSuperAdmin, hasRole };
