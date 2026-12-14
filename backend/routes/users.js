const express = require("express");
const bcrypt = require("bcryptjs");
const User = require("../models/User");
const Role = require("../models/Role");
const { authenticate, requirePermission } = require("../middleware/auth");
const {
  missingPermissions,
  isLastSuperAdmin,
  hasRole,
} = require("../utils/rbac");
const {
  fail,
  detail,
  isPlainObject,
  notAllowedFields,
  isObjectId,
  parsePaging,
  parseSort,
  escapeRegex,
  pageMeta,
  userView,
  roleSummary,
} = require("../utils/http");

const router = express.Router();
router.use(authenticate); // mọi endpoint dưới đây đều cần đăng nhập

const PASSWORD_RE = /^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
const USER_SORT_FIELDS = ["fullName", "email", "createdAt", "lastLoginAt"];
const sameId = (a, b) => String(a) === String(b);

// Middleware nạp user theo :userId (bỏ qua user đã xóa mềm)
async function loadUser(req, res, next) {
  const { userId } = req.params;
  const user = isObjectId(userId)
    ? await User.findOne({ _id: userId, status: { $ne: "deleted" } }).populate(
        "roles"
      )
    : null;
  if (!user) {
    return fail(res, 404, "USER_NOT_FOUND", "Không tìm thấy người dùng.");
  }
  req.target = user;
  next();
}

// Middleware nạp role theo :roleId
async function loadRole(req, res, next) {
  const { roleId } = req.params;
  const role = isObjectId(roleId) ? await Role.findById(roleId) : null;
  if (!role) {
    return fail(res, 404, "ROLE_NOT_FOUND", "Không tìm thấy vai trò.");
  }
  req.role = role;
  next();
}

// GET /users – danh sách (tìm kiếm, lọc, phân trang)
router.get("/", requirePermission("users:read"), async (req, res) => {
  const q = req.query || {};
  const details = [];
  const { page, limit } = parsePaging(q, details);
  const sort = parseSort(
    q.sort === undefined ? "-createdAt" : q.sort,
    USER_SORT_FIELDS,
    details
  );

  if (q.status !== undefined && !["active", "locked"].includes(q.status)) {
    details.push(
      detail("status", "INVALID_VALUE", "status phải là active hoặc locked.")
    );
  }
  if (q.roleId !== undefined && !isObjectId(q.roleId)) {
    details.push(
      detail("roleId", "INVALID_VALUE", "roleId phải là ObjectId hợp lệ.")
    );
  }
  let keyword;
  if (q.q !== undefined) {
    keyword = String(q.q).trim();
    if (keyword.length < 2) {
      details.push(
        detail("q", "OUT_OF_RANGE", "q phải có tối thiểu 2 ký tự.")
      );
    }
  }

  if (details.length) {
    return fail(
      res,
      400,
      "INVALID_QUERY_PARAMETER",
      "Tham số truy vấn không hợp lệ.",
      details
    );
  }

  const filter = { status: q.status || { $ne: "deleted" } };
  if (q.roleId) filter.roles = q.roleId; // với trường mảng, khớp khi mảng chứa giá trị
  if (keyword) {
    const re = { $regex: escapeRegex(keyword), $options: "i" };
    filter.$or = [{ fullName: re }, { email: re }];
  }

  const [items, totalItems] = await Promise.all([
    User.find(filter)
      .sort({ ...sort, _id: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate("roles"),
    User.countDocuments(filter),
  ]);

  res.json({ data: items.map(userView), meta: pageMeta(page, limit, totalItems) });
});

// POST /users – tạo người dùng
router.post("/", requirePermission("users:create"), async (req, res) => {
  const body = req.body;

  if (!isPlainObject(body)) {
    return fail(res, 400, "VALIDATION_ERROR", "Dữ liệu đầu vào không hợp lệ.", [
      detail("body", "INVALID_TYPE", "Body phải là một JSON object."),
    ]);
  }

  // 1. Allow-list: chỉ nhận các trường này (chống mass assignment)
  const details = notAllowedFields(body, [
    "email",
    "fullName",
    "phone",
    "password",
    "roleIds",
  ]);

  if (typeof body.password !== "string" || !body.password) {
    details.push(detail("password", "REQUIRED", "Mật khẩu không được để trống."));
  } else if (!PASSWORD_RE.test(body.password)) {
    details.push(
      detail(
        "password",
        "WEAK_PASSWORD",
        "Mật khẩu tối thiểu 8 ký tự, có chữ hoa, chữ số và ký tự đặc biệt."
      )
    );
  }

  // roleIds (nếu có) phải là mảng ObjectId hợp lệ
  let roleIds = [];
  if (body.roleIds !== undefined) {
    if (
      !Array.isArray(body.roleIds) ||
      !body.roleIds.every((id) => isObjectId(id))
    ) {
      details.push(
        detail(
          "roleIds",
          "INVALID_VALUE",
          "roleIds phải là mảng ObjectId hợp lệ."
        )
      );
    } else {
      roleIds = [...new Set(body.roleIds.map(String))];
    }
  }

  if (details.length) {
    return fail(
      res,
      400,
      "VALIDATION_ERROR",
      "Dữ liệu đầu vào không hợp lệ.",
      details
    );
  }

  // 2. Vai trò: có roleIds -> cần roles:assign, mọi role phải tồn tại, không vượt quyền
  let roles;
  if (roleIds.length) {
    if (!req.permissions.has("roles:assign")) {
      return fail(
        res,
        403,
        "FORBIDDEN",
        "Gán role khi tạo người dùng cần quyền roles:assign."
      );
    }

    roles = await Role.find({ _id: { $in: roleIds } });
    if (roles.length !== roleIds.length) {
      return fail(
        res,
        400,
        "ROLE_NOT_FOUND",
        "Có role không tồn tại trong roleIds."
      );
    }

    const missing = missingPermissions(
      roles.flatMap((r) => r.permissions),
      req.permissions
    );
    if (missing.length) {
      return fail(
        res,
        403,
        "PRIVILEGE_ESCALATION",
        `Không thể gán role có quyền bạn không có: ${missing.join(", ")}.`
      );
    }
  } else {
    // Người dùng mới không được chỉ định vai trò sẽ mặc định nhận vai trò member
    roles = await Role.find({ code: "member" });
  }

  // 3. Email trùng -> 409 (unique index vẫn là lưới an toàn)
  const email = String(body.email ?? "").trim().toLowerCase();
  if (email && (await User.exists({ email }))) {
    return fail(res, 409, "EMAIL_ALREADY_EXISTS", "Email đã được sử dụng.");
  }

  // 4. Tạo – lỗi validation của schema được error handler chuyển thành 400
  const user = await User.create({
    email: body.email,
    fullName: body.fullName,
    phone: body.phone ?? null,
    passwordHash: await bcrypt.hash(body.password, 10),
    roles: roles.map((r) => r._id),
  });
  await user.populate("roles");

  res.status(201).location(`${req.baseUrl}/${user._id}`).json(userView(user));
});

// GET /users/:userId – chi tiết
router.get("/:userId", requirePermission("users:read"), loadUser, (req, res) => {
  res.json(userView(req.target));
});

// PATCH /users/:userId – cập nhật một phần, khóa/mở khóa
router.patch(
  "/:userId",
  requirePermission("users:update"),
  loadUser,
  async (req, res) => {
    const body = req.body;

    if (!isPlainObject(body)) {
      return fail(
        res,
        400,
        "VALIDATION_ERROR",
        "Dữ liệu đầu vào không hợp lệ.",
        [detail("body", "INVALID_TYPE", "Body phải là một JSON object.")]
      );
    }

    const details = notAllowedFields(body, [
      "fullName",
      "phone",
      "email",
      "status",
    ]);
    if (body.status !== undefined && !["active", "locked"].includes(body.status)) {
      details.push(
        detail("status", "INVALID_VALUE", "status chỉ nhận active hoặc locked.")
      );
    }
    if (details.length) {
      return fail(
        res,
        400,
        "VALIDATION_ERROR",
        "Dữ liệu đầu vào không hợp lệ.",
        details
      );
    }

    // BR-03: không tự khóa chính mình
    if (body.status === "locked" && sameId(req.user._id, req.target._id)) {
      return fail(
        res,
        403,
        "SELF_ACTION_FORBIDDEN",
        "Bạn không thể tự khóa tài khoản của mình."
      );
    }

    // BR-04: không khóa super-admin active cuối cùng
    if (
      body.status === "locked" &&
      req.target.status !== "locked" &&
      (await isLastSuperAdmin(req.target))
    ) {
      return fail(
        res,
        409,
        "LAST_SUPER_ADMIN",
        "Không thể khóa quản trị viên tối cao cuối cùng."
      );
    }

    // BR-01: email duy nhất (kể cả tài khoản đã xóa mềm)
    if (typeof body.email === "string") {
      const email = body.email.trim().toLowerCase();
      if (email !== req.target.email && (await User.exists({ email }))) {
        return fail(res, 409, "EMAIL_ALREADY_EXISTS", "Email đã được sử dụng.");
      }
    }

    // Chỉ gán những trường có trong body, rồi save() để validator luôn chạy
    for (const k of ["fullName", "phone", "email", "status"]) {
      if (k in body) req.target[k] = body[k];
    }
    await req.target.save();

    res.json(userView(req.target));
  }
);

// DELETE /users/:userId – xóa mềm
router.delete(
  "/:userId",
  requirePermission("users:delete"),
  loadUser,
  async (req, res) => {
    if (sameId(req.user._id, req.target._id)) {
      return fail(
        res,
        403,
        "SELF_ACTION_FORBIDDEN",
        "Bạn không thể tự xóa tài khoản của mình."
      );
    }
    if (await isLastSuperAdmin(req.target)) {
      return fail(
        res,
        409,
        "LAST_SUPER_ADMIN",
        "Không thể xóa quản trị viên tối cao cuối cùng."
      );
    }

    req.target.status = "deleted";
    await req.target.save();

    res.status(204).end();
  }
);

// GET /users/:userId/roles – vai trò của người dùng
router.get(
  "/:userId/roles",
  requirePermission("users:read"),
  loadUser,
  (req, res) => {
    const data = (req.target.roles || [])
      .filter((r) => r && r.code)
      .map(roleSummary);
    res.json({ data, meta: { totalItems: data.length } });
  }
);

// PUT /users/:userId/roles/:roleId – gán vai trò (idempotent)
router.put(
  "/:userId/roles/:roleId",
  requirePermission("roles:assign"),
  loadUser,
  loadRole,
  async (req, res) => {
    const missing = missingPermissions(req.role.permissions, req.permissions);
    if (missing.length) {
      return fail(
        res,
        403,
        "PRIVILEGE_ESCALATION",
        `Không thể gán role '${req.role.code}' vì bạn không có quyền: ${missing.join(
          ", "
        )}.`
      );
    }

    await User.updateOne(
      { _id: req.target._id },
      { $addToSet: { roles: req.role._id } } // không tạo bản trùng
    );

    res.status(204).end();
  }
);

// DELETE /users/:userId/roles/:roleId – gỡ vai trò (idempotent)
router.delete(
  "/:userId/roles/:roleId",
  requirePermission("roles:assign"),
  loadUser,
  loadRole,
  async (req, res) => {
    const isSelf = sameId(req.user._id, req.target._id);

    // BR-03: không tự gỡ vai trò đang có của chính mình
    if (isSelf && hasRole(req.target, req.role._id)) {
      return fail(
        res,
        403,
        "SELF_ACTION_FORBIDDEN",
        "Bạn không thể tự gỡ vai trò của chính mình."
      );
    }

    // BR-02: chống leo thang đặc quyền
    const missing = missingPermissions(req.role.permissions, req.permissions);
    if (missing.length) {
      return fail(
        res,
        403,
        "PRIVILEGE_ESCALATION",
        `Không thể gỡ role '${req.role.code}' vì bạn không có quyền: ${missing.join(
          ", "
        )}.`
      );
    }

    // BR-04: không gỡ super-admin khỏi super-admin active cuối cùng
    if (
      req.role.code === "super-admin" &&
      hasRole(req.target, req.role._id) &&
      (await isLastSuperAdmin(req.target))
    ) {
      return fail(
        res,
        409,
        "LAST_SUPER_ADMIN",
        "Không thể gỡ vai trò quản trị viên tối cao cuối cùng."
      );
    }

    await User.updateOne(
      { _id: req.target._id },
      { $pull: { roles: req.role._id } }
    );

    res.status(204).end();
  }
);

module.exports = router;
