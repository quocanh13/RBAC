const express = require("express");
const Permission = require("../models/Permission");
const { authenticate, requirePermission } = require("../middleware/auth");
const { fail, detail, permissionView } = require("../utils/http");

const router = express.Router();
router.use(authenticate);

// GET /permissions – danh mục quyền (chỉ đọc)
router.get(
  "/",
  requirePermission("permissions:read"),
  async (req, res) => {
    const q = req.query || {};
    const filter = {};

    if (q.resource !== undefined) {
      if (typeof q.resource !== "string" || !q.resource.trim()) {
        return fail(
          res,
          400,
          "INVALID_QUERY_PARAMETER",
          "Tham số truy vấn không hợp lệ.",
          [
            detail(
              "resource",
              "INVALID_VALUE",
              "resource phải là chuỗi không rỗng."
            ),
          ]
        );
      }
      filter.resource = q.resource.trim();
    }

    const items = await Permission.find(filter).sort({
      resource: 1,
      code: 1,
    });

    res.json({
      data: items.map(permissionView),
      meta: { totalItems: items.length },
    });
  }
);

module.exports = router;
