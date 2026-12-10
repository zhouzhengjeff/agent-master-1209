globalThis.__VITE_ENV__={VITE_USE_MOCK:"true",VITE_API_BASE:"http://x/api/v1"};
var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res) => function __init() {
  return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// src/services/permissions-catalog.ts
var permissions_catalog_exports = {};
__export(permissions_catalog_exports, {
  ALL_PERMISSION_CODES: () => ALL_PERMISSION_CODES,
  OPERATOR_PERMISSION_CODES: () => OPERATOR_PERMISSION_CODES,
  PERMISSION_CATALOG: () => PERMISSION_CATALOG,
  ROLE_PERMISSION_SETS: () => ROLE_PERMISSION_SETS,
  VIEWER_PERMISSION_CODES: () => VIEWER_PERMISSION_CODES
});
var BUSINESS_MODULES, PERMISSION_CATALOG, ALL_PERMISSION_CODES, OPERATOR_PERMISSION_CODES, VIEWER_PERMISSION_CODES, ROLE_PERMISSION_SETS;
var init_permissions_catalog = __esm({
  "src/services/permissions-catalog.ts"() {
    BUSINESS_MODULES = ["agent", "provider", "model", "prompt", "knowledge", "tool"];
    PERMISSION_CATALOG = [
      // ---- 业务模块（28 条）----
      { code: "agent:read", name: "Agent\u67E5\u770B", description: "Agent \u5217\u8868/\u8BE6\u60C5/\u7248\u672C\u67E5\u770B" },
      { code: "agent:create", name: "Agent\u521B\u5EFA", description: "\u65B0\u5EFA Agent" },
      { code: "agent:update", name: "Agent\u7F16\u8F91", description: "\u7F16\u8F91 Agent \u914D\u7F6E" },
      { code: "agent:delete", name: "Agent\u5220\u9664", description: "\u5220\u9664 Agent" },
      { code: "agent:publish", name: "Agent\u53D1\u5E03/\u56DE\u6EDA", description: "\u53D1\u5E03\u3001\u4E0B\u7EBF\u3001\u7248\u672C\u56DE\u6EDA" },
      { code: "provider:read", name: "\u4F9B\u5E94\u5546\u67E5\u770B", description: "\u6A21\u578B\u4F9B\u5E94\u5546\u5217\u8868/\u8BE6\u60C5" },
      { code: "provider:create", name: "\u4F9B\u5E94\u5546\u521B\u5EFA", description: "\u65B0\u589E\u4F9B\u5E94\u5546" },
      { code: "provider:update", name: "\u4F9B\u5E94\u5546\u7F16\u8F91", description: "\u7F16\u8F91\u4F9B\u5E94\u5546\u3001\u8FDE\u63A5\u6D4B\u8BD5" },
      { code: "provider:delete", name: "\u4F9B\u5E94\u5546\u5220\u9664", description: "\u5220\u9664\u4F9B\u5E94\u5546" },
      { code: "model:read", name: "\u6A21\u578B\u67E5\u770B", description: "\u6A21\u578B\u5217\u8868/\u8BE6\u60C5" },
      { code: "model:create", name: "\u6A21\u578B\u521B\u5EFA", description: "\u6DFB\u52A0\u6A21\u578B" },
      { code: "model:update", name: "\u6A21\u578B\u7F16\u8F91", description: "\u7F16\u8F91\u6A21\u578B\u914D\u7F6E\u3001\u8BBE\u4E3A\u9ED8\u8BA4" },
      { code: "model:delete", name: "\u6A21\u578B\u5220\u9664", description: "\u5220\u9664\u6A21\u578B" },
      { code: "prompt:read", name: "Prompt\u67E5\u770B", description: "Prompt \u5217\u8868/\u8BE6\u60C5/\u7248\u672C" },
      { code: "prompt:create", name: "Prompt\u521B\u5EFA", description: "\u65B0\u5EFA Prompt" },
      { code: "prompt:update", name: "Prompt\u7F16\u8F91", description: "\u7F16\u8F91 Prompt" },
      { code: "prompt:delete", name: "Prompt\u5220\u9664", description: "\u5220\u9664 Prompt" },
      { code: "prompt:publish", name: "Prompt\u53D1\u5E03/\u56DE\u6EDA", description: "\u53D1\u5E03\u3001\u7248\u672C\u56DE\u6EDA" },
      { code: "knowledge:read", name: "\u77E5\u8BC6\u5E93\u67E5\u770B", description: "\u77E5\u8BC6\u5E93/\u6587\u6863/\u5206\u6BB5\u67E5\u770B\u3001\u68C0\u7D22\u6D4B\u8BD5" },
      { code: "knowledge:create", name: "\u77E5\u8BC6\u5E93\u521B\u5EFA", description: "\u65B0\u5EFA\u77E5\u8BC6\u5E93" },
      { code: "knowledge:update", name: "\u77E5\u8BC6\u5E93\u7F16\u8F91", description: "\u7F16\u8F91\u914D\u7F6E\u3001\u6587\u6863\u4E0A\u4F20/\u91CD\u8BD5/\u91CD\u65B0\u7D22\u5F15" },
      { code: "knowledge:delete", name: "\u77E5\u8BC6\u5E93\u5220\u9664", description: "\u5220\u9664\u77E5\u8BC6\u5E93/\u6587\u6863" },
      { code: "tool:read", name: "\u5DE5\u5177\u67E5\u770B", description: "\u5DE5\u5177\u5217\u8868/\u8BE6\u60C5\u3001\u5DE5\u5177\u6D4B\u8BD5" },
      { code: "tool:create", name: "\u5DE5\u5177\u521B\u5EFA", description: "\u6CE8\u518C\u5DE5\u5177" },
      { code: "tool:update", name: "\u5DE5\u5177\u7F16\u8F91", description: "\u7F16\u8F91\u5DE5\u5177\u3001\u542F\u7528/\u7981\u7528" },
      { code: "tool:delete", name: "\u5DE5\u5177\u5220\u9664", description: "\u5220\u9664\u5DE5\u5177" },
      { code: "conversation:read", name: "\u5BF9\u8BDD\u65E5\u5FD7\u67E5\u770B", description: "\u5BF9\u8BDD\u5217\u8868/\u8BE6\u60C5/\u6807\u6CE8\u67E5\u770B" },
      { code: "analytics:read", name: "\u6570\u636E\u7EDF\u8BA1\u67E5\u770B", description: "\u7528\u91CF/\u8D39\u7528/\u8BC4\u4F30\u62A5\u8868" },
      // ---- 系统模块（23 条）----
      { code: "user:read", name: "\u7528\u6237\u67E5\u770B", description: "\u7528\u6237\u5217\u8868/\u8BE6\u60C5" },
      { code: "user:create", name: "\u7528\u6237\u521B\u5EFA", description: "\u65B0\u5EFA\u7528\u6237" },
      { code: "user:update", name: "\u7528\u6237\u7F16\u8F91", description: '\u7F16\u8F91\u7528\u6237\uFF08\u73B0\u72B6\u65E0"\u91CD\u7F6E\u5BC6\u7801"\u63A5\u53E3\u4E0E\u6309\u94AE\uFF0C\u672C\u671F\u4E0D\u65B0\u589E\uFF09' },
      { code: "user:delete", name: "\u7528\u6237\u5220\u9664", description: "\u5220\u9664\u7528\u6237" },
      { code: "user:assign_roles", name: "\u5206\u914D\u89D2\u8272", description: "\u7ED9\u7528\u6237\u5206\u914D\u89D2\u8272" },
      { code: "role:read", name: "\u89D2\u8272\u67E5\u770B", description: "\u89D2\u8272\u5217\u8868/\u8BE6\u60C5" },
      { code: "role:create", name: "\u89D2\u8272\u521B\u5EFA", description: "\u65B0\u5EFA\u89D2\u8272" },
      { code: "role:update", name: "\u89D2\u8272\u7F16\u8F91", description: "\u7F16\u8F91\u89D2\u8272" },
      { code: "role:delete", name: "\u89D2\u8272\u5220\u9664", description: "\u5220\u9664\u89D2\u8272" },
      { code: "role:assign_permissions", name: "\u5206\u914D\u6743\u9650", description: "\u7ED9\u89D2\u8272\u5206\u914D\u6743\u9650" },
      { code: "permission:read", name: "\u6743\u9650\u67E5\u770B", description: "\u6743\u9650\u5217\u8868" },
      { code: "permission:create", name: "\u6743\u9650\u521B\u5EFA", description: "\u65B0\u5EFA\u6743\u9650" },
      { code: "permission:update", name: "\u6743\u9650\u7F16\u8F91", description: "\u7F16\u8F91\u6743\u9650\uFF08\u7F16\u7801\u4E0D\u53EF\u6539\uFF09" },
      { code: "permission:delete", name: "\u6743\u9650\u5220\u9664", description: "\u5220\u9664\u6743\u9650" },
      { code: "api_key:read", name: "API\u5BC6\u94A5\u67E5\u770B", description: "\u5BC6\u94A5\u5217\u8868\uFF08\u540E\u7AEF\u672A\u5B9E\u73B0\uFF0C\u7F16\u7801\u9884\u7559\uFF09" },
      { code: "api_key:create", name: "API\u5BC6\u94A5\u521B\u5EFA", description: "\u540C\u4E0A" },
      { code: "api_key:update", name: "API\u5BC6\u94A5\u7F16\u8F91", description: "\u540C\u4E0A" },
      { code: "api_key:delete", name: "API\u5BC6\u94A5\u5220\u9664", description: "\u540C\u4E0A" },
      { code: "audit:read", name: "\u5BA1\u8BA1\u65E5\u5FD7\u67E5\u770B", description: "\u5BA1\u8BA1\u65E5\u5FD7\uFF08\u540E\u7AEF\u672A\u5B9E\u73B0\uFF0C\u7F16\u7801\u9884\u7559\uFF09" },
      { code: "alert:read", name: "\u544A\u8B66\u67E5\u770B", description: "\u544A\u8B66\u89C4\u5219\u5217\u8868\uFF08\u540E\u7AEF\u672A\u5B9E\u73B0\uFF0C\u7F16\u7801\u9884\u7559\uFF09" },
      { code: "alert:manage", name: "\u544A\u8B66\u7BA1\u7406", description: "\u65B0\u5EFA/\u7F16\u8F91/\u5220\u9664\u544A\u8B66\u89C4\u5219\uFF08\u7F16\u7801\u9884\u7559\uFF09" },
      { code: "settings:read", name: "\u7CFB\u7EDF\u914D\u7F6E\u67E5\u770B", description: "\u7CFB\u7EDF\u914D\u7F6E\uFF08\u7F16\u7801\u9884\u7559\uFF09" },
      { code: "settings:update", name: "\u7CFB\u7EDF\u914D\u7F6E\u7F16\u8F91", description: "\u7CFB\u7EDF\u914D\u7F6E\uFF08\u7F16\u7801\u9884\u7559\uFF09" }
    ];
    ALL_PERMISSION_CODES = PERMISSION_CATALOG.map((d) => d.code);
    OPERATOR_PERMISSION_CODES = [
      ...BUSINESS_MODULES.flatMap((m) => [`${m}:read`, `${m}:create`, `${m}:update`]),
      "conversation:read",
      "analytics:read"
    ];
    VIEWER_PERMISSION_CODES = [
      ...BUSINESS_MODULES.map((m) => `${m}:read`),
      "conversation:read",
      "analytics:read"
    ];
    ROLE_PERMISSION_SETS = {
      admin: ALL_PERMISSION_CODES,
      operator: OPERATOR_PERMISSION_CODES,
      viewer: VIEWER_PERMISSION_CODES
    };
  }
});

// tests/rbac/cases/smoke.test.tsx
import { renderToString } from "react-dom/server";

// src/config/routePermissions.ts
var ROUTE_PERMISSIONS = [
  { pattern: "/agents/create", code: "agent:create" },
  { pattern: "/agents/*/edit", code: "agent:update" },
  { pattern: "/agents/*/test", code: "agent:read" },
  { pattern: "/agents/*/versions", code: "agent:read" },
  { pattern: "/agents/*/monitor", code: "agent:read" },
  { pattern: "/agents", code: "agent:read" },
  { pattern: "/agents/*", code: "agent:read" },
  // 详情
  { pattern: "/models/create", code: "model:create" },
  { pattern: "/models/*/edit", code: "model:update" },
  { pattern: "/models/*/test", code: "model:read" },
  { pattern: "/models/providers", code: "provider:read" },
  { pattern: "/models", code: "model:read" },
  { pattern: "/models/*", code: "model:read" },
  { pattern: "/prompts/create", code: "prompt:create" },
  { pattern: "/prompts/*/edit", code: "prompt:update" },
  // PRD 编辑复用页实际路径
  { pattern: "/prompts/*/versions", code: "prompt:read" },
  { pattern: "/prompts", code: "prompt:read" },
  { pattern: "/knowledge/create", code: "knowledge:create" },
  { pattern: "/knowledge/*/documents", code: "knowledge:read" },
  { pattern: "/knowledge/*/segments", code: "knowledge:read" },
  { pattern: "/knowledge/*/test", code: "knowledge:read" },
  { pattern: "/knowledge", code: "knowledge:read" },
  { pattern: "/knowledge/*", code: "knowledge:read" },
  // 详情
  { pattern: "/tools/create", code: "tool:create" },
  { pattern: "/tools", code: "tool:read" },
  { pattern: "/tools/*", code: "tool:read" },
  { pattern: "/conversations", code: "conversation:read" },
  { pattern: "/conversations/*", code: "conversation:read" },
  { pattern: "/analytics", code: "analytics:read" },
  { pattern: "/analytics/*", code: "analytics:read" },
  { pattern: "/system/users", code: "user:read" },
  { pattern: "/system/roles", code: "role:read" },
  { pattern: "/system/permissions", code: "permission:read" },
  { pattern: "/system/api-keys", code: "api_key:read" },
  { pattern: "/system/audit", code: "audit:read" },
  { pattern: "/system/alerts", code: "alert:read" },
  { pattern: "/system/settings", code: "settings:read" }
];
function matchSegments(patternSegments, pathSegments) {
  if (patternSegments.length !== pathSegments.length) return false;
  return patternSegments.every((seg, i) => seg === "*" || seg === pathSegments[i]);
}
function requiredPermissionFor(pathname) {
  const clean = pathname.split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  const pathSegments = clean.split("/").filter(Boolean);
  for (const rule of ROUTE_PERMISSIONS) {
    const patternSegments = rule.pattern.split("/").filter(Boolean);
    if (matchSegments(patternSegments, pathSegments)) {
      return rule.code;
    }
  }
  return null;
}

// tests/rbac/cases/smoke.test.tsx
import { jsx } from "react/jsx-runtime";
async function run() {
  const cases = [];
  const check = (name, passed, detail) => cases.push({ name, passed, detail });
  check("routePermissions \u89C4\u5219\u6570\u4E3A 37", ROUTE_PERMISSIONS.length === 37, `\u5B9E\u9645 ${ROUTE_PERMISSIONS.length}`);
  check("/agents/create \u2192 agent:create\uFF08\u5148\u4E8E /agents/*\uFF09", requiredPermissionFor("/agents/create") === "agent:create");
  check("/agents/7/edit \u2192 agent:update\uFF08\u5148\u4E8E /agents/*\uFF09", requiredPermissionFor("/agents/7/edit") === "agent:update");
  check("/agents/7 \u2192 agent:read\uFF08\u8BE6\u60C5\uFF09", requiredPermissionFor("/agents/7") === "agent:read");
  check("/system/users \u2192 user:read", requiredPermissionFor("/system/users") === "user:read");
  check("/unknown \u2192 null\uFF08\u4EC5\u9700\u767B\u5F55\uFF09", requiredPermissionFor("/unknown") === null);
  check("/?q=1 \u2192 null\uFF08\u5265\u79BB query\uFF09", requiredPermissionFor("/?q=1") === null);
  const operator = /* @__PURE__ */ new Set([
    "agent:read",
    "agent:create",
    "agent:update",
    "provider:read",
    "provider:create",
    "provider:update",
    "model:read",
    "model:create",
    "model:update",
    "prompt:read",
    "prompt:create",
    "prompt:update",
    "knowledge:read",
    "knowledge:create",
    "knowledge:update",
    "tool:read",
    "tool:create",
    "tool:update",
    "conversation:read",
    "analytics:read"
  ]);
  const menuPaths = [
    "/",
    "/agents",
    "/models",
    "/prompts",
    "/knowledge",
    "/tools",
    "/conversations",
    "/analytics",
    "/system/users",
    "/system/roles",
    "/system/permissions",
    "/system/api-keys",
    "/system/audit",
    "/system/alerts",
    "/system/settings"
  ];
  const visible = menuPaths.filter((p) => {
    const c = requiredPermissionFor(p);
    return !c || operator.has(c);
  });
  check(
    "operator \u53EF\u89C1\u83DC\u5355 = 8 \u9879\uFF08\u542B\u5DE5\u4F5C\u53F0\uFF0C\u65E0\u7CFB\u7EDF\u7BA1\u7406\uFF09",
    visible.length === 8 && !visible.some((p) => p.startsWith("/system")),
    `\u5B9E\u9645 ${visible.length}: ${visible.join(" ")}`
  );
  const { ALL_PERMISSION_CODES: ALL_PERMISSION_CODES2 } = await Promise.resolve().then(() => (init_permissions_catalog(), permissions_catalog_exports));
  const html = renderToString(/* @__PURE__ */ jsx("div", { id: "catalog", "data-count": String(ALL_PERMISSION_CODES2.length), children: ALL_PERMISSION_CODES2[0] }));
  check("SSR JSX \u7BA1\u9053\u53EF\u7528", html.includes("catalog") && html.includes("agent:read"), html.slice(0, 120));
  return cases;
}
export {
  run
};
